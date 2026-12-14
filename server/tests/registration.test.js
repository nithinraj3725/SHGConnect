import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import express from 'express';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';

const [
  { config },
  { default: authRoutes },
  { default: contributionRoutes },
  { default: dashboardRoutes },
  { default: groupRoutes },
  { default: ledgerRoutes },
  { default: loanRoutes },
  { default: memberRoutes },
  { default: repaymentRoutes },
  { csrfProtection },
  { errorHandler },
  { default: User },
  { default: Group },
  { default: Member },
  { default: Contribution },
  { default: Loan },
  { default: Repayment },
  { default: Correction },
] = await Promise.all([
  import('../config/env.js'),
  import('../routes/auth.routes.js'),
  import('../routes/contribution.routes.js'),
  import('../routes/dashboard.routes.js'),
  import('../routes/group.routes.js'),
  import('../routes/ledger.routes.js'),
  import('../routes/loan.routes.js'),
  import('../routes/member.routes.js'),
  import('../routes/repayment.routes.js'),
  import('../middleware/csrfProtection.js'),
  import('../middleware/errorHandler.js'),
  import('../models/User.js'),
  import('../models/Group.js'),
  import('../models/Member.js'),
  import('../models/Contribution.js'),
  import('../models/Loan.js'),
  import('../models/Repayment.js'),
  import('../models/Correction.js'),
]);

const models = [User, Group, Member, Contribution, Loan, Repayment, Correction];
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api', csrfProtection);
app.use('/api/auth', authRoutes);
app.use('/api/contributions', contributionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/ledger', ledgerRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/repayments', repaymentRoutes);
app.use(errorHandler);

let mongoReplSet;
let server;
let baseUrl;
let admin;
let adminPassword;
let group;
let existingMember;
let existingContribution;

async function request(path, { method = 'GET', body, cookie } = {}) {
  const headers = { origin: config.clientOrigins[0] };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function cookieFrom(response) {
  const cookie = response.headers.get('set-cookie');
  assert.ok(cookie, 'login should set an authentication cookie');
  return cookie.split(';', 1)[0];
}

async function login(email, password) {
  return request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

function registration(overrides = {}) {
  return {
    fullName: 'New Member',
    email: 'new-member@example.test',
    phone: '+91 98765 43211',
    groupCode: 'REGISTER-TEST',
    password: 'MemberPassword123',
    confirmPassword: 'MemberPassword123',
    ...overrides,
  };
}

before(async () => {
  mongoReplSet = await MongoMemoryReplSet.create({
    binary: { version: '7.0.14' },
    replSet: { count: 1 },
  });
  await mongoose.connect(mongoReplSet.getUri(), {
    dbName: 'shgconnect_registration_tests',
    autoIndex: false,
  });
  await Promise.all(models.map((Model) => Model.createIndexes()));

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await Promise.all(models.map((Model) => Model.createIndexes()));

  adminPassword = 'AdminPassword123';
  const passwordHash = await bcrypt.hash(adminPassword, 4);
  admin = await User.create({
    name: 'Registration Test Admin',
    email: 'registration-admin@example.test',
    passwordHash,
    role: 'admin',
    groupId: new mongoose.Types.ObjectId(),
    isActive: true,
  });
  group = await Group.create({
    name: 'Registration Test Group',
    groupCode: 'REGISTER-TEST',
    leaderId: admin._id,
    isActive: true,
  });
  admin.groupId = group._id;
  await admin.save();

  existingMember = await Member.create({
    memberCode: 'MEM-001',
    name: 'Existing Member',
    phone: '9876543210',
    email: 'existing-member@example.test',
    address: 'Existing member address',
    joiningDate: new Date('2025-01-01T00:00:00.000Z'),
    groupId: group._id,
    status: 'active',
  });
  existingContribution = await Contribution.create({
    contributionCode: 'CNT-REG-001',
    memberId: existingMember._id,
    groupId: group._id,
    amountPaise: 12345,
    contributionDate: new Date('2025-01-02T00:00:00.000Z'),
    paymentMethod: 'Cash',
    recordedBy: admin._id,
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await mongoose.disconnect();
  if (mongoReplSet) await mongoReplSet.stop();
});

test('public registration creates a linked member account without financial records', async () => {
  const beforeFinancials = {
    contributions: await Contribution.countDocuments({ groupId: group._id }),
    loans: await Loan.countDocuments({ groupId: group._id }),
    repayments: await Repayment.countDocuments({ groupId: group._id }),
    corrections: await Correction.countDocuments({ groupId: group._id }),
  };
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: registration(),
  });
  const body = await response.json();
  const member = await Member.findOne({ email: 'new-member@example.test' }).lean();
  const user = await User.findOne({ email: 'new-member@example.test' }).select('+passwordHash').lean();

  assert.equal(response.status, 201);
  assert.equal(body.status, 'success');
  assert.equal(body.member.id, 'MEM-002');
  assert.equal(body.member.registrationDate, new Date().toISOString().slice(0, 10));
  assert.equal(body.user.role, 'member');
  assert.equal(body.user.memberId, member._id.toString());
  assert.equal(body.user.groupId, group._id.toString());
  assert.equal(Object.hasOwn(body.user, 'passwordHash'), false);
  assert.equal(user.memberId.toString(), member._id.toString());
  assert.equal(user.groupId.toString(), member.groupId.toString());
  assert.equal(await bcrypt.compare('MemberPassword123', user.passwordHash), true);

  assert.deepEqual({
    contributions: await Contribution.countDocuments({ groupId: group._id }),
    loans: await Loan.countDocuments({ groupId: group._id }),
    repayments: await Repayment.countDocuments({ groupId: group._id }),
    corrections: await Correction.countDocuments({ groupId: group._id }),
  }, beforeFinancials);
  assert.equal((await Member.findById(existingMember._id)).memberCode, 'MEM-001');
  assert.equal((await Contribution.findById(existingContribution._id)).amountPaise, 12345);

  const adminCookie = cookieFrom(await login(admin.email, adminPassword));
  const memberList = await request('/api/members', { cookie: adminCookie });
  const listedBody = await memberList.json();
  const listedMember = listedBody.data.find((item) => item.email === 'new-member@example.test');
  assert.ok(listedMember);
  assert.equal(listedMember.phone, '+91 98765 43211');
  assert.equal(listedMember.registrationDate, new Date().toISOString().slice(0, 10));
  assert.equal(listedMember.status, 'Active');
  assert.equal(listedMember.loginAccountStatus, 'Active');
});

test('invalid group registration code does not create records', async () => {
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: registration({ groupCode: 'NOT-A-GROUP' }),
  });
  assert.equal(response.status, 400);
  assert.equal(await Member.countDocuments({ groupId: group._id }), 1);
  assert.equal(await User.countDocuments({ role: 'member' }), 0);
});

test('registration rejects duplicate email and duplicate phone numbers', async () => {
  const first = await request('/api/auth/register', {
    method: 'POST',
    body: registration(),
  });
  assert.equal(first.status, 201);

  const duplicateEmail = await request('/api/auth/register', {
    method: 'POST',
    body: registration({ phone: '+91 98765 43212' }),
  });
  const duplicatePhone = await request('/api/auth/register', {
    method: 'POST',
    body: registration({
      email: 'different-member@example.test',
      phone: '9876543211',
    }),
  });
  assert.equal(duplicateEmail.status, 409);
  assert.equal(duplicatePhone.status, 409);
});

test('registration validates input and rejects public group or role assignment', async () => {
  const invalid = await request('/api/auth/register', {
    method: 'POST',
    body: registration({ email: 'not-an-email' }),
  });
  const roleAssignment = await request('/api/auth/register', {
    method: 'POST',
    body: registration({ role: 'admin' }),
  });
  const mismatchedPassword = await request('/api/auth/register', {
    method: 'POST',
    body: registration({ confirmPassword: 'DifferentPassword123' }),
  });

  assert.equal(invalid.status, 400);
  assert.equal(roleAssignment.status, 400);
  assert.equal(mismatchedPassword.status, 400);
});

test('registered member can log in and access only member routes; admin login remains available', async () => {
  const registrationResponse = await request('/api/auth/register', {
    method: 'POST',
    body: registration(),
  });
  assert.equal(registrationResponse.status, 201);

  const memberLogin = await login('new-member@example.test', 'MemberPassword123');
  const memberBody = await memberLogin.json();
  const memberCookie = cookieFrom(memberLogin);
  assert.equal(memberLogin.status, 200);
  assert.equal(memberBody.user.role, 'member');
  assert.equal(memberBody.user.memberId, (await Member.findOne({ email: 'new-member@example.test' }))._id.toString());

  const memberDashboard = await request('/api/dashboard/member', { cookie: memberCookie });
  const adminOperations = await request('/api/members', { cookie: memberCookie });
  assert.equal(memberDashboard.status, 200);
  assert.equal(adminOperations.status, 403);

  const adminLogin = await login(admin.email, adminPassword);
  const adminBody = await adminLogin.json();
  assert.equal(adminLogin.status, 200);
  assert.equal(adminBody.user.role, 'admin');
  assert.equal(adminBody.user.groupId, group._id.toString());
});

test('member reads only their own profile and statements and cannot access write or admin APIs', async () => {
  const registrationResponse = await request('/api/auth/register', {
    method: 'POST',
    body: registration(),
  });
  assert.equal(registrationResponse.status, 201);

  const memberLogin = await login('new-member@example.test', 'MemberPassword123');
  const memberCookie = cookieFrom(memberLogin);
  const ownProfile = await request('/api/members/MEM-002', { cookie: memberCookie });
  const ownStatement = await request('/api/members/MEM-002/statement', { cookie: memberCookie });
  const ownLedger = await request('/api/members/MEM-002/ledger', { cookie: memberCookie });
  const ownLoans = await request('/api/members/MEM-002/loans', { cookie: memberCookie });
  const ownRepayments = await request('/api/repayments', { cookie: memberCookie });
  const otherProfile = await request('/api/members/MEM-001', { cookie: memberCookie });

  assert.equal(ownProfile.status, 200);
  assert.equal(ownStatement.status, 200);
  assert.equal(ownLedger.status, 200);
  assert.equal(ownLoans.status, 200);
  assert.equal(ownRepayments.status, 200);
  assert.equal(otherProfile.status, 404);
  assert.equal((await ownStatement.json()).data.member.memberCode, 'MEM-002');

  const deniedRequests = await Promise.all([
    request('/api/members/MEM-002', {
      method: 'PATCH',
      cookie: memberCookie,
      body: { name: 'Changed Name' },
    }),
    request('/api/contributions', {
      method: 'POST',
      cookie: memberCookie,
      body: {},
    }),
    request('/api/loans', {
      method: 'POST',
      cookie: memberCookie,
      body: {},
    }),
    request('/api/repayments', {
      method: 'POST',
      cookie: memberCookie,
      body: {},
    }),
    request('/api/dashboard/admin', { cookie: memberCookie }),
    request('/api/members', { cookie: memberCookie }),
    request('/api/ledger', { cookie: memberCookie }),
    request('/api/auth/register', {
      method: 'POST',
      cookie: memberCookie,
      body: registration({
        email: 'another-member@example.test',
        phone: '+91 90000 12346',
      }),
    }),
  ]);
  assert.deepEqual(deniedRequests.map((response) => response.status), [
    403, 403, 403, 403, 403, 403, 403, 403,
  ]);
  assert.equal(await Member.countDocuments({ name: 'Changed Name' }), 0);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 0);
  assert.equal(await Repayment.countDocuments({ groupId: group._id }), 0);
});

test('only an admin can configure the group registration code', async () => {
  const adminCookie = cookieFrom(await login(admin.email, adminPassword));
  const updated = await request('/api/groups/registration-code', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { registrationCode: 'new-code-2026' },
  });
  const body = await updated.json();
  assert.equal(updated.status, 200);
  assert.equal(body.data.groupCode, 'NEW-CODE-2026');

  const invalid = await request('/api/groups/registration-code', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { registrationCode: 'bad code' },
  });
  assert.equal(invalid.status, 400);
});

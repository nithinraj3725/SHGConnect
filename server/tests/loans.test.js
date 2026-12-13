import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';

const [
  { config },
  { default: loanRoutes },
  { default: memberRoutes },
  { csrfProtection },
  { errorHandler },
  { notFound },
  { default: User },
  { default: Group },
  { default: Member },
  { default: Contribution },
  { default: Loan },
  { default: Repayment },
  { default: Correction },
] = await Promise.all([
  import('../config/env.js'),
  import('../routes/loan.routes.js'),
  import('../routes/member.routes.js'),
  import('../middleware/csrfProtection.js'),
  import('../middleware/errorHandler.js'),
  import('../middleware/notFound.js'),
  import('../models/User.js'),
  import('../models/Group.js'),
  import('../models/Member.js'),
  import('../models/Contribution.js'),
  import('../models/Loan.js'),
  import('../models/Repayment.js'),
  import('../models/Correction.js'),
]);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api', csrfProtection);
app.use('/api/members', memberRoutes);
app.use('/api/loans', loanRoutes);
app.use(notFound);
app.use(errorHandler);

const models = [User, Group, Member, Contribution, Loan, Repayment, Correction];
let mongoReplSet;
let server;
let baseUrl;
let passwordHash;
let admin;
let secondAdmin;
let member;
let secondMember;
let inactiveMember;
let memberUser;
let group;
let otherAdmin;
let otherGroup;
let otherMember;

function signedCookieFor(user) {
  const token = jwt.sign(
    { sub: user._id.toString() },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: config.jwtExpirySeconds }
  );
  return `${config.authCookieName}=${token}`;
}

async function request(path, {
  method = 'GET',
  body,
  user = admin,
  authenticated = true,
  idempotencyKey,
} = {}) {
  const headers = { origin: config.clientOrigins[0] };
  if (authenticated) headers.cookie = signedCookieFor(user);
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (method === 'POST' && idempotencyKey !== null) {
    headers['Idempotency-Key'] = idempotencyKey || randomUUID();
  }
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function loanBody(overrides = {}) {
  return {
    memberId: 'MEM-001',
    amount: 40,
    issueDate: '2026-12-13',
    interestRate: 12,
    durationMonths: 3,
    emiFrequency: 'Monthly',
    purpose: 'Small business working capital',
    ...overrides,
  };
}

async function postLoan(options = {}) {
  return request('/api/loans', {
    method: 'POST',
    idempotencyKey: randomUUID(),
    body: loanBody(),
    ...options,
  });
}

async function createGroup(groupId, leaderId, groupCode) {
  return Group.create({
    _id: groupId,
    name: `Isolated ${groupCode}`,
    groupCode,
    leaderId,
    isActive: true,
  });
}

async function createAdmin(groupId, suffix = randomUUID()) {
  return User.create({
    name: 'Isolated Test Admin',
    email: `admin-${suffix}@example.test`,
    passwordHash,
    role: 'admin',
    groupId,
    isActive: true,
  });
}

async function createMember(
  groupId,
  memberCode,
  status = 'active',
  weeklyContributionAmountPaise
) {
  return Member.create({
    memberCode,
    name: `Isolated ${memberCode}`,
    phone: '0000000000',
    address: 'Isolated test data',
    joiningDate: new Date('2026-01-01T00:00:00.000Z'),
    groupId,
    status,
    ...(weeklyContributionAmountPaise === undefined
      ? {}
      : { weeklyContributionAmountPaise }),
  });
}

async function createLoanFixture({
  groupId = group._id,
  memberId = secondMember._id,
  disbursedBy = admin._id,
  principalAmountPaise = 3000,
  loanCode = 'LN-2026-090',
  transactionCode = 'TXN-LN-090',
}) {
  return Loan.create({
    loanCode,
    transactionCode,
    memberId,
    groupId,
    principalAmountPaise,
    interestRate: 0,
    term: { durationMonths: 3, emiFrequency: 'Monthly' },
    issueDate: new Date('2026-12-01T00:00:00.000Z'),
    dueDate: new Date('2027-03-01T00:00:00.000Z'),
    status: 'active',
    purpose: 'Existing isolated loan',
    paymentMethod: 'Bank Transfer',
    disbursedBy,
  });
}

before(async () => {
  mongoReplSet = await MongoMemoryReplSet.create({
    binary: { version: '7.0.14' },
    replSet: { count: 1 },
  });
  await mongoose.connect(mongoReplSet.getUri(), {
    dbName: 'shgconnect_loan_tests',
    autoIndex: false,
  });
  passwordHash = await bcrypt.hash('isolated-test-password', 4);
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

  const groupId = new mongoose.Types.ObjectId();
  admin = await createAdmin(groupId, 'primary');
  secondAdmin = await createAdmin(groupId, 'secondary');
  group = await createGroup(groupId, admin._id, 'LOAN-PRIMARY');
  member = await createMember(group._id, 'MEM-001', 'active', 1000000);
  secondMember = await createMember(group._id, 'MEM-002');
  inactiveMember = await createMember(group._id, 'MEM-003', 'inactive');
  memberUser = await User.create({
    name: member.name,
    email: 'member-primary@example.test',
    passwordHash,
    role: 'member',
    groupId: group._id,
    memberId: member._id,
    isActive: true,
  });
  await Contribution.create({
    contributionCode: 'CNT-TEST-001',
    memberId: member._id,
    groupId: group._id,
    amountPaise: 10000,
    contributionDate: new Date('2026-12-01T00:00:00.000Z'),
    paymentMethod: 'Cash',
    recordedBy: admin._id,
  });

  const otherGroupId = new mongoose.Types.ObjectId();
  otherAdmin = await createAdmin(otherGroupId, 'other-group');
  otherGroup = await createGroup(otherGroupId, otherAdmin._id, 'LOAN-OTHER');
  otherMember = await createMember(otherGroup._id, 'MEM-009');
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

test('admin disburses a valid loan and records paise, references, and audit fields', async () => {
  const response = await postLoan();
  const body = await response.json();
  const stored = await Loan.findById(body.data._id).lean();
  const savedGroup = await Group.findById(group._id).lean();

  assert.equal(response.status, 201);
  assert.equal(body.data.memberId, 'MEM-001');
  assert.equal(body.data.principalAmount, 40);
  assert.equal(body.data.interestRate, 12);
  assert.equal(body.data.dueDate, '2027-03-13');
  assert.equal(body.data.status, 'Active');
  assert.equal(stored.principalAmountPaise, 4000);
  assert.equal(stored.disbursedBy.toString(), admin._id.toString());
  assert.equal(stored.interestRate, 12);
  assert.equal(savedGroup.loanDisbursementLockVersion, 1);
});

test('loan amount above available savings is rejected and transaction rolls back', async () => {
  const response = await postLoan({ body: loanBody({ amount: 100.01 }) });
  const savedGroup = await Group.findById(group._id).lean();

  assert.equal(response.status, 409);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 0);
  assert.equal(savedGroup.loanDisbursementLockVersion, 0);
});

test('pool uses actual contributions and corrections, not a planned weekly pledge', async () => {
  const contribution = await Contribution.findOne({ groupId: group._id });
  await Correction.create({
    correctionCode: 'COR-TEST-001',
    groupId: group._id,
    memberId: member._id,
    transactionType: 'contribution',
    referenceModel: 'Contribution',
    referenceId: contribution._id,
    amountPaise: -1000,
    reason: 'Correct test contribution amount',
    correctionDate: new Date('2026-12-05T00:00:00.000Z'),
    createdBy: admin._id,
  });
  const response = await postLoan({ body: loanBody({ amount: 90.01 }) });

  assert.equal(member.weeklyContributionAmountPaise, 1000000);
  assert.equal(response.status, 409);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 0);
});

test('a member with any outstanding principal cannot receive another loan', async () => {
  await createLoanFixture({
    memberId: member._id,
    principalAmountPaise: 1000,
  });
  const response = await postLoan({ body: loanBody({ amount: 10 }) });

  assert.equal(response.status, 409);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 1);
});

test('repaid principal is included when recalculating the available pool', async () => {
  const priorLoan = await createLoanFixture({
    principalAmountPaise: 8000,
  });
  await Repayment.create({
    repaymentCode: 'REP-TEST-001',
    loanId: priorLoan._id,
    memberId: secondMember._id,
    groupId: group._id,
    amountPaise: 3000,
    repaymentDate: new Date('2026-12-10T00:00:00.000Z'),
    paymentMethod: 'Cash',
    recordedBy: admin._id,
  });

  const response = await postLoan({
    body: loanBody({ amount: 50 }),
  });

  assert.equal(response.status, 201);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 2);
});

test('inactive, nonexistent, and other-group members cannot receive loans', async () => {
  const inactive = await postLoan({
    body: loanBody({ memberId: 'MEM-003', amount: 10 }),
  });
  const missing = await postLoan({
    body: loanBody({ memberId: 'MEM-404', amount: 10 }),
  });
  const crossGroup = await postLoan({
    body: loanBody({ memberId: otherMember.memberCode, amount: 10 }),
  });

  assert.equal(inactive.status, 409);
  assert.equal(missing.status, 404);
  assert.equal(crossGroup.status, 404);
  assert.equal(await Loan.countDocuments({}), 0);
});

test('missing or malformed idempotency keys are rejected without writes', async () => {
  const missing = await request('/api/loans', {
    method: 'POST',
    body: loanBody(),
    idempotencyKey: null,
  });
  const malformed = await request('/api/loans', {
    method: 'POST',
    body: loanBody(),
    idempotencyKey: 'not-a-uuid',
  });

  assert.equal(missing.status, 400);
  assert.equal(malformed.status, 400);
  assert.equal(await Loan.countDocuments({}), 0);
});

test('zero, negative, and malformed loan amounts are rejected', async () => {
  for (const amount of [0, -1, 'not-an-amount']) {
    const response = await postLoan({ body: loanBody({ amount }) });
    assert.equal(response.status, 400);
  }
  assert.equal(await Loan.countDocuments({}), 0);
});

test('unauthenticated and member-role users cannot disburse loans', async () => {
  const unauthenticated = await request('/api/loans', {
    method: 'POST',
    body: loanBody(),
    authenticated: false,
  });
  const memberResponse = await postLoan({ user: memberUser });
  const memberList = await request('/api/loans', { user: memberUser });

  assert.equal(unauthenticated.status, 401);
  assert.equal(memberResponse.status, 403);
  assert.equal(memberList.status, 403);
  assert.equal(await Loan.countDocuments({}), 0);
});

test('same idempotency key and payload replay the original loan', async () => {
  const key = randomUUID();
  const first = await postLoan({ idempotencyKey: key });
  const firstBody = await first.json();
  const replay = await postLoan({ idempotencyKey: key });
  const replayBody = await replay.json();

  assert.equal(first.status, 201);
  assert.equal(replay.status, 201);
  assert.equal(replay.headers.get('idempotency-replayed'), 'true');
  assert.equal(replayBody.data._id, firstBody.data._id);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 1);
});

test('reusing a loan idempotency key with a different payload returns 409', async () => {
  const key = randomUUID();
  await postLoan({ idempotencyKey: key });
  const response = await postLoan({
    idempotencyKey: key,
    body: loanBody({ amount: 30 }),
  });

  assert.equal(response.status, 409);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 1);
});

test('the idempotency scope includes the authenticated admin', async () => {
  const key = randomUUID();
  const first = await postLoan({
    idempotencyKey: key,
    body: loanBody({ amount: 10 }),
  });
  const second = await postLoan({
    idempotencyKey: key,
    user: secondAdmin,
    body: loanBody({ memberId: 'MEM-002', amount: 10 }),
  });

  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 2);
});

test('concurrent disbursements cannot consume the same available group pool', async () => {
  const responses = await Promise.all([
    postLoan({
      body: loanBody({ memberId: 'MEM-001', amount: 80 }),
    }),
    postLoan({
      body: loanBody({ memberId: 'MEM-002', amount: 80 }),
    }),
  ]);
  const statuses = responses.map((response) => response.status).sort();
  const loans = await Loan.find({ groupId: group._id }).lean();
  const totalPrincipalPaise = loans.reduce(
    (sum, loan) => sum + loan.principalAmountPaise,
    0
  );

  assert.deepEqual(statuses, [201, 409]);
  assert.equal(loans.length, 1);
  assert.equal(totalPrincipalPaise, 8000);
});

test('concurrent disbursements cannot grant a member multiple outstanding loans', async () => {
  const responses = await Promise.all([
    postLoan({ body: loanBody({ amount: 10 }) }),
    postLoan({ body: loanBody({ amount: 10 }) }),
  ]);

  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [201, 409]
  );
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 1);
});

test('simultaneous duplicate submissions create only one loan', async () => {
  const key = randomUUID();
  const responses = await Promise.all([
    postLoan({ idempotencyKey: key }),
    postLoan({ idempotencyKey: key }),
  ]);
  const bodies = await Promise.all(responses.map((response) => response.json()));

  assert.deepEqual(responses.map((response) => response.status), [201, 201]);
  assert.equal(bodies[0].data._id, bodies[1].data._id);
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 1);
});

test('loan listing and details stay scoped to the authenticated admin group', async () => {
  const response = await postLoan();
  const created = await response.json();
  await createLoanFixture({
    groupId: otherGroup._id,
    memberId: otherMember._id,
    disbursedBy: otherAdmin._id,
    loanCode: 'LN-2026-999',
    transactionCode: 'TXN-LN-999',
  });

  const list = await request('/api/loans');
  const listBody = await list.json();
  const detail = await request(`/api/loans/${created.data.loanCode}`);
  const detailBody = await detail.json();
  const foreignDetail = await request('/api/loans/LN-2026-999');
  const foreignObjectId = await request(
    `/api/loans/${(await Loan.findOne({ groupId: otherGroup._id }))._id}`
  );

  assert.equal(list.status, 200);
  assert.equal(listBody.data.length, 1);
  assert.equal(listBody.data[0].loanCode, created.data.loanCode);
  assert.equal(detail.status, 200);
  assert.equal(detailBody.data._id, created.data._id);
  assert.equal(foreignDetail.status, 404);
  assert.equal(foreignObjectId.status, 404);
});

test('member loan listing allows admins and only the member’s own account', async () => {
  await postLoan();
  const adminResponse = await request('/api/members/MEM-001/loans');
  const memberResponse = await request('/api/members/MEM-001/loans', {
    user: memberUser,
  });
  const otherMemberResponse = await request('/api/members/MEM-002/loans', {
    user: memberUser,
  });

  assert.equal(adminResponse.status, 200);
  assert.equal((await adminResponse.json()).data.length, 1);
  assert.equal(memberResponse.status, 200);
  assert.equal((await memberResponse.json()).data.length, 1);
  assert.equal(otherMemberResponse.status, 404);
});

test('loans are append-only and the idempotency index is unique', async () => {
  const response = await postLoan();
  const created = await response.json();
  const update = await request(`/api/loans/${created.data._id}`, {
    method: 'PATCH',
    body: {},
  });
  const remove = await request(`/api/loans/${created.data._id}`, {
    method: 'DELETE',
  });
  const indexes = await Loan.collection.indexes();
  const idempotencyIndex = indexes.find(
    ({ name }) => name === 'loan_idempotency_group_user_unique'
  );
  const record = await Loan.findById(created.data._id);

  assert.equal(update.status, 404);
  assert.equal(remove.status, 404);
  await assert.rejects(
    () => record.deleteOne(),
    /Financial records cannot be deleted/
  );
  assert.equal(await Loan.countDocuments({ groupId: group._id }), 1);
  assert.deepEqual(idempotencyIndex?.key, {
    groupId: 1,
    disbursedBy: 1,
    idempotencyKey: 1,
  });
  assert.equal(idempotencyIndex?.unique, true);
  assert.deepEqual(idempotencyIndex?.partialFilterExpression, {
    idempotencyKey: { $type: 'string' },
  });
});

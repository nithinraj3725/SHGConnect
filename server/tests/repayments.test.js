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
  { default: repaymentRoutes },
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
  import('../routes/repayment.routes.js'),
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
app.use('/api/loans', loanRoutes);
app.use('/api/repayments', repaymentRoutes);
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
let memberUser;
let group;
let otherAdmin;
let otherGroup;
let otherMember;
let primaryLoan;
let secondLoan;
let otherLoan;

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

function repaymentBody(overrides = {}) {
  return {
    loanId: 'LN-2026-001',
    amount: 25,
    date: '2026-12-13',
    paymentMethod: 'UPI',
    remarks: 'Test repayment',
    ...overrides,
  };
}

async function postRepayment(options = {}) {
  return request('/api/repayments', {
    method: 'POST',
    idempotencyKey: randomUUID(),
    body: repaymentBody(),
    ...options,
  });
}

async function createAdmin(groupId, suffix) {
  return User.create({
    name: `Isolated Admin ${suffix}`,
    email: `admin-${suffix}@example.test`,
    passwordHash,
    role: 'admin',
    groupId,
    isActive: true,
  });
}

async function createMember(groupId, memberCode) {
  return Member.create({
    memberCode,
    name: `Isolated ${memberCode}`,
    phone: '0000000000',
    address: 'Isolated test data',
    joiningDate: new Date('2026-01-01T00:00:00.000Z'),
    groupId,
    status: 'active',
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

async function createLoan({
  groupId,
  memberId,
  disbursedBy,
  loanCode,
  transactionCode,
  principalAmountPaise = 10000,
}) {
  return Loan.create({
    loanCode,
    transactionCode,
    memberId,
    groupId,
    principalAmountPaise,
    interestRate: 12,
    term: { durationMonths: 3, emiFrequency: 'Monthly' },
    issueDate: new Date('2026-12-01T00:00:00.000Z'),
    dueDate: new Date('2027-03-01T00:00:00.000Z'),
    status: 'active',
    purpose: 'Isolated loan fixture',
    paymentMethod: 'Bank Transfer',
    disbursedBy,
  });
}

async function createRepaymentFixture({
  loan,
  amountPaise,
  repaymentCode,
  recordedBy = admin._id,
}) {
  return Repayment.create({
    repaymentCode,
    loanId: loan._id,
    memberId: loan.memberId,
    groupId: loan.groupId,
    amountPaise,
    repaymentDate: new Date('2026-12-10T00:00:00.000Z'),
    paymentMethod: 'Cash',
    recordedBy,
  });
}

before(async () => {
  mongoReplSet = await MongoMemoryReplSet.create({
    binary: { version: '7.0.14' },
    replSet: { count: 1 },
  });
  await mongoose.connect(mongoReplSet.getUri(), {
    dbName: 'shgconnect_repayment_tests',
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
  group = await createGroup(groupId, admin._id, 'REPAYMENT-PRIMARY');
  member = await createMember(group._id, 'MEM-001');
  secondMember = await createMember(group._id, 'MEM-002');
  memberUser = await User.create({
    name: member.name,
    email: 'member-repayment@example.test',
    passwordHash,
    role: 'member',
    groupId: group._id,
    memberId: member._id,
    isActive: true,
  });
  primaryLoan = await createLoan({
    groupId: group._id,
    memberId: member._id,
    disbursedBy: admin._id,
    loanCode: 'LN-2026-001',
    transactionCode: 'TXN-LN-001',
  });
  secondLoan = await createLoan({
    groupId: group._id,
    memberId: secondMember._id,
    disbursedBy: admin._id,
    loanCode: 'LN-2026-002',
    transactionCode: 'TXN-LN-002',
    principalAmountPaise: 5000,
  });

  const otherGroupId = new mongoose.Types.ObjectId();
  otherAdmin = await createAdmin(otherGroupId, 'other');
  otherGroup = await createGroup(
    otherGroupId,
    otherAdmin._id,
    'REPAYMENT-OTHER'
  );
  otherMember = await createMember(otherGroup._id, 'MEM-009');
  otherLoan = await createLoan({
    groupId: otherGroup._id,
    memberId: otherMember._id,
    disbursedBy: otherAdmin._id,
    loanCode: 'LN-2026-999',
    transactionCode: 'TXN-LN-999',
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

test('records a partial repayment in paise and keeps the loan active', async () => {
  const response = await postRepayment();
  const body = await response.json();
  const stored = await Repayment.findById(body.data._id).lean();
  const savedLoan = await Loan.findById(primaryLoan._id).lean();

  assert.equal(response.status, 201);
  assert.equal(body.data.loanId, 'LN-2026-001');
  assert.equal(body.data.memberId, 'MEM-001');
  assert.equal(body.data.amount, 25);
  assert.equal(stored.amountPaise, 2500);
  assert.equal(stored.recordedBy.toString(), admin._id.toString());
  assert.equal(savedLoan.status, 'active');
});

test('full repayment closes the loan and prevents any further repayment', async () => {
  const response = await postRepayment({
    body: repaymentBody({ amount: 100 }),
  });
  const body = await response.json();
  const closedLoan = await Loan.findById(primaryLoan._id).lean();
  const secondResponse = await postRepayment({
    body: repaymentBody({ amount: 1 }),
  });

  assert.equal(response.status, 201);
  assert.equal(closedLoan.status, 'closed');
  assert.equal(secondResponse.status, 409);
  assert.equal(await Repayment.countDocuments({ loanId: primaryLoan._id }), 1);
});

test('outstanding principal includes applicable repayment corrections', async () => {
  const priorRepayment = await createRepaymentFixture({
    loan: primaryLoan,
    amountPaise: 6000,
    repaymentCode: 'REP-2026-090',
  });
  await Correction.create({
    correctionCode: 'COR-2026-001',
    groupId: group._id,
    memberId: member._id,
    transactionType: 'repayment',
    referenceModel: 'Repayment',
    referenceId: priorRepayment._id,
    amountPaise: -1000,
    reason: 'Reverse excess repayment credit',
    correctionDate: new Date('2026-12-11T00:00:00.000Z'),
    createdBy: admin._id,
  });
  const response = await postRepayment({
    body: repaymentBody({ amount: 51 }),
  });

  assert.equal(response.status, 409);
  assert.equal(await Repayment.countDocuments({ loanId: primaryLoan._id }), 1);
});

test('repayment cannot exceed current outstanding principal after earlier payments', async () => {
  await createRepaymentFixture({
    loan: primaryLoan,
    amountPaise: 6000,
    repaymentCode: 'REP-2026-090',
  });
  const response = await postRepayment({
    body: repaymentBody({ amount: 41 }),
  });

  assert.equal(response.status, 409);
  assert.equal(await Repayment.countDocuments({ loanId: primaryLoan._id }), 1);
});

test('zero, negative, over-precision, and malformed amounts are rejected', async () => {
  for (const amount of [0, -1, 0.001, 'not-an-amount']) {
    const response = await postRepayment({
      body: repaymentBody({ amount }),
    });
    assert.equal(response.status, 400);
  }
  assert.equal(await Repayment.countDocuments({}), 0);
});

test('invalid repayment dates and payment methods are rejected', async () => {
  const invalidDate = await postRepayment({
    body: repaymentBody({ date: '2026-02-30' }),
  });
  const invalidMethod = await postRepayment({
    body: repaymentBody({ paymentMethod: 'Cheque' }),
  });

  assert.equal(invalidDate.status, 400);
  assert.equal(invalidMethod.status, 400);
  assert.equal(await Repayment.countDocuments({}), 0);
});

test('missing, closed, and cross-group loans are rejected', async () => {
  const missing = await postRepayment({
    body: repaymentBody({ loanId: 'LN-2026-404' }),
  });
  const foreign = await postRepayment({
    body: repaymentBody({ loanId: 'LN-2026-999' }),
  });
  await Loan.updateOne({ _id: primaryLoan._id }, { $set: { status: 'closed' } });
  const closed = await postRepayment();

  assert.equal(missing.status, 404);
  assert.equal(foreign.status, 404);
  assert.equal(closed.status, 409);
  assert.equal(await Repayment.countDocuments({}), 0);
});

test('authenticated members cannot record repayments', async () => {
  const unauthenticated = await request('/api/repayments', {
    method: 'POST',
    body: repaymentBody(),
    authenticated: false,
  });
  const memberResponse = await postRepayment({ user: memberUser });

  assert.equal(unauthenticated.status, 401);
  assert.equal(memberResponse.status, 403);
  assert.equal(await Repayment.countDocuments({}), 0);
});

test('same idempotency key and payload return the original repayment', async () => {
  const key = randomUUID();
  const first = await postRepayment({ idempotencyKey: key });
  const firstBody = await first.json();
  const replay = await postRepayment({ idempotencyKey: key });
  const replayBody = await replay.json();

  assert.equal(first.status, 201);
  assert.equal(replay.status, 201);
  assert.equal(replay.headers.get('idempotency-replayed'), 'true');
  assert.equal(replayBody.data._id, firstBody.data._id);
  assert.equal(await Repayment.countDocuments({ loanId: primaryLoan._id }), 1);
});

test('same idempotency key with a different payload returns 409', async () => {
  const key = randomUUID();
  await postRepayment({ idempotencyKey: key });
  const conflict = await postRepayment({
    idempotencyKey: key,
    body: repaymentBody({ amount: 26 }),
  });

  assert.equal(conflict.status, 409);
  assert.equal(await Repayment.countDocuments({ loanId: primaryLoan._id }), 1);
});

test('idempotency keys are scoped to the authenticated admin', async () => {
  const key = randomUUID();
  const first = await postRepayment({
    idempotencyKey: key,
    body: repaymentBody({ amount: 10 }),
  });
  const second = await postRepayment({
    idempotencyKey: key,
    user: secondAdmin,
    body: repaymentBody({ loanId: 'LN-2026-002', amount: 10 }),
  });

  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(await Repayment.countDocuments({ groupId: group._id }), 2);
});

test('missing or malformed idempotency keys are rejected without writes', async () => {
  const missing = await request('/api/repayments', {
    method: 'POST',
    body: repaymentBody(),
    idempotencyKey: null,
  });
  const malformed = await request('/api/repayments', {
    method: 'POST',
    body: repaymentBody(),
    idempotencyKey: 'not-a-uuid',
  });

  assert.equal(missing.status, 400);
  assert.equal(malformed.status, 400);
  assert.equal(await Repayment.countDocuments({}), 0);
});

test('simultaneous duplicate repayment requests create one record', async () => {
  const key = randomUUID();
  const responses = await Promise.all([
    postRepayment({ idempotencyKey: key }),
    postRepayment({ idempotencyKey: key }),
  ]);
  const bodies = await Promise.all(responses.map((response) => response.json()));

  assert.deepEqual(responses.map((response) => response.status), [201, 201]);
  assert.equal(bodies[0].data._id, bodies[1].data._id);
  assert.equal(await Repayment.countDocuments({ loanId: primaryLoan._id }), 1);
});

test('concurrent repayments cannot collectively exceed outstanding principal', async () => {
  const responses = await Promise.all([
    postRepayment({ body: repaymentBody({ amount: 60 }) }),
    postRepayment({ body: repaymentBody({ amount: 60 }) }),
  ]);
  const repayments = await Repayment.find({ loanId: primaryLoan._id }).lean();
  const totalPaidPaise = repayments.reduce(
    (sum, repayment) => sum + repayment.amountPaise,
    0
  );
  const updatedLoan = await Loan.findById(primaryLoan._id).lean();

  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [201, 409]
  );
  assert.equal(repayments.length, 1);
  assert.equal(totalPaidPaise, 6000);
  assert.equal(updatedLoan.status, 'active');
});

test('loan history route is group-scoped and supports member self-access', async () => {
  const ownRepayment = await postRepayment();
  const ownBody = await ownRepayment.json();
  await createRepaymentFixture({
    loan: otherLoan,
    amountPaise: 1000,
    repaymentCode: 'REP-2026-999',
    recordedBy: otherAdmin._id,
  });

  const adminHistory = await request('/api/loans/LN-2026-001/repayments');
  const memberHistory = await request('/api/loans/LN-2026-001/repayments', {
    user: memberUser,
  });
  const memberOtherHistory = await request('/api/loans/LN-2026-002/repayments', {
    user: memberUser,
  });
  const foreignLoanHistory = await request('/api/loans/LN-2026-999/repayments');

  assert.equal(adminHistory.status, 200);
  assert.equal((await adminHistory.json()).data.length, 1);
  assert.equal(memberHistory.status, 200);
  assert.equal((await memberHistory.json()).data[0]._id, ownBody.data._id);
  assert.equal(memberOtherHistory.status, 404);
  assert.equal(foreignLoanHistory.status, 404);
});

test('repayment list and individual retrieval enforce group and member isolation', async () => {
  const ownResponse = await postRepayment();
  const ownBody = await ownResponse.json();
  await createRepaymentFixture({
    loan: otherLoan,
    amountPaise: 1000,
    repaymentCode: 'REP-2026-999',
    recordedBy: otherAdmin._id,
  });

  const adminList = await request('/api/repayments');
  const memberList = await request('/api/repayments', { user: memberUser });
  const adminOwn = await request(`/api/repayments/${ownBody.data.repaymentCode}`);
  const memberOwn = await request(`/api/repayments/${ownBody.data.repaymentCode}`, {
    user: memberUser,
  });
  const memberOther = await request('/api/repayments/REP-2026-999', {
    user: memberUser,
  });
  const adminForeign = await request('/api/repayments/REP-2026-999');

  assert.equal(adminList.status, 200);
  assert.equal((await adminList.json()).data.length, 1);
  assert.equal(memberList.status, 200);
  assert.equal((await memberList.json()).data.length, 1);
  assert.equal(adminOwn.status, 200);
  assert.equal(memberOwn.status, 200);
  assert.equal(memberOther.status, 404);
  assert.equal(adminForeign.status, 404);
});

test('repayment listing applies member, method, date, and pagination filters', async () => {
  await createRepaymentFixture({
    loan: primaryLoan,
    amountPaise: 1000,
    repaymentCode: 'REP-2026-090',
  });
  await createRepaymentFixture({
    loan: secondLoan,
    amountPaise: 2000,
    repaymentCode: 'REP-2026-091',
  });
  const response = await request(
    '/api/repayments?memberId=MEM-002&paymentMethod=Cash&from=2026-12-10&to=2026-12-10&page=1&limit=1'
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].repaymentCode, 'REP-2026-091');
  assert.deepEqual(body.pagination, {
    page: 1,
    limit: 1,
    total: 1,
    totalPages: 1,
  });
});

test('repayments are append-only and the idempotency index is unique', async () => {
  const response = await postRepayment();
  const created = await response.json();
  const update = await request(`/api/repayments/${created.data._id}`, {
    method: 'PATCH',
    body: {},
  });
  const remove = await request(`/api/repayments/${created.data._id}`, {
    method: 'DELETE',
  });
  const indexes = await Repayment.collection.indexes();
  const idempotencyIndex = indexes.find(
    ({ name }) => name === 'repayment_idempotency_group_user_unique'
  );
  const record = await Repayment.findById(created.data._id);

  assert.equal(update.status, 404);
  assert.equal(remove.status, 404);
  await assert.rejects(
    () => record.deleteOne(),
    /Financial records cannot be deleted/
  );
  assert.equal(await Repayment.countDocuments({ loanId: primaryLoan._id }), 1);
  assert.deepEqual(idempotencyIndex?.key, {
    groupId: 1,
    recordedBy: 1,
    idempotencyKey: 1,
  });
  assert.equal(idempotencyIndex?.unique, true);
  assert.deepEqual(idempotencyIndex?.partialFilterExpression, {
    idempotencyKey: { $type: 'string' },
  });
});

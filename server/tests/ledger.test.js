import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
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
  { default: ledgerRoutes },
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
  import('../routes/ledger.routes.js'),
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
app.use('/api/ledger', ledgerRoutes);
app.use('/api/members', memberRoutes);
app.use(notFound);
app.use(errorHandler);

const models = [User, Group, Member, Contribution, Loan, Repayment, Correction];
let mongoReplSet;
let server;
let baseUrl;
let passwordHash;
let admin;
let memberUser;
let group;
let member;
let secondMember;
let emptyMember;
let otherAdmin;
let otherGroup;

function signedCookieFor(user) {
  const token = jwt.sign(
    { sub: user._id.toString() },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: config.jwtExpirySeconds }
  );
  return `${config.authCookieName}=${token}`;
}

async function request(path, { user = admin, authenticated = true } = {}) {
  const headers = { origin: config.clientOrigins[0] };
  if (authenticated) headers.cookie = signedCookieFor(user);
  return fetch(`${baseUrl}${path}`, { headers });
}

async function createAdmin(groupId, suffix) {
  return User.create({
    name: `Ledger Admin ${suffix}`,
    email: `ledger-admin-${suffix}@example.test`,
    passwordHash,
    role: 'admin',
    groupId,
    isActive: true,
  });
}

async function createMember(groupId, memberCode, name) {
  return Member.create({
    memberCode,
    name,
    phone: '0000000000',
    address: 'Isolated ledger test',
    joiningDate: new Date('2026-01-01T00:00:00.000Z'),
    weeklyContributionAmountPaise: 250000,
    groupId,
    status: 'active',
  });
}

async function createContribution({
  groupId,
  memberId,
  recordedBy,
  contributionCode,
  amountPaise,
  date,
}) {
  return Contribution.create({
    contributionCode,
    memberId,
    groupId,
    amountPaise,
    contributionDate: new Date(`${date}T00:00:00.000Z`),
    paymentMethod: 'Cash',
    recordedBy,
  });
}

async function createLoan({
  groupId,
  memberId,
  disbursedBy,
  loanCode,
  transactionCode,
  principalAmountPaise,
  issueDate,
}) {
  return Loan.create({
    loanCode,
    transactionCode,
    memberId,
    groupId,
    principalAmountPaise,
    interestRate: 0,
    term: { durationMonths: 3, emiFrequency: 'Monthly' },
    issueDate: new Date(`${issueDate}T00:00:00.000Z`),
    dueDate: new Date('2027-03-01T00:00:00.000Z'),
    status: 'active',
    purpose: 'Ledger test loan',
    paymentMethod: 'Bank Transfer',
    disbursedBy,
  });
}

async function createCorrection({
  groupId,
  referenceModel,
  transactionType,
  referenceId,
  amountPaise,
  correctionCode,
  date,
  createdBy,
  memberId,
}) {
  return Correction.create({
    correctionCode,
    groupId,
    ...(memberId ? { memberId } : {}),
    transactionType,
    referenceModel,
    referenceId,
    amountPaise,
    reason: `Ledger ${transactionType} adjustment`,
    correctionDate: new Date(`${date}T00:00:00.000Z`),
    createdBy,
  });
}

before(async () => {
  mongoReplSet = await MongoMemoryReplSet.create({
    binary: { version: '7.0.14' },
    replSet: { count: 1 },
  });
  await mongoose.connect(mongoReplSet.getUri(), {
    dbName: 'shgconnect_ledger_tests',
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
  group = await Group.create({
    _id: groupId,
    name: 'Ledger Test Group',
    groupCode: 'LEDGER-PRIMARY',
    leaderId: admin._id,
    isActive: true,
  });
  member = await createMember(group._id, 'MEM-001', 'Primary Member');
  secondMember = await createMember(group._id, 'MEM-002', 'Second Member');
  emptyMember = await createMember(group._id, 'MEM-003', 'Empty Member');
  memberUser = await User.create({
    name: member.name,
    email: 'ledger-member@example.test',
    passwordHash,
    role: 'member',
    groupId: group._id,
    memberId: member._id,
    isActive: true,
  });
  const otherGroupId = new mongoose.Types.ObjectId();
  otherAdmin = await createAdmin(otherGroupId, 'other');
  otherGroup = await Group.create({
    _id: otherGroupId,
    name: 'Other Ledger Group',
    groupCode: 'LEDGER-OTHER',
    leaderId: otherAdmin._id,
    isActive: true,
  });
  const otherMember = await createMember(
    otherGroup._id,
    'MEM-009',
    'Other Group Member'
  );

  const contribution = await createContribution({
    groupId: group._id,
    memberId: member._id,
    recordedBy: admin._id,
    contributionCode: 'CNT-2026-001',
    amountPaise: 10000,
    date: '2026-12-10',
  });
  await createContribution({
    groupId: group._id,
    memberId: secondMember._id,
    recordedBy: admin._id,
    contributionCode: 'CNT-2026-002',
    amountPaise: 3000,
    date: '2026-12-09',
  });
  const loan = await createLoan({
    groupId: group._id,
    memberId: member._id,
    disbursedBy: admin._id,
    loanCode: 'LN-2026-001',
    transactionCode: 'TXN-LN-001',
    principalAmountPaise: 6000,
    issueDate: '2026-12-11',
  });
  const repayment = await Repayment.create({
    repaymentCode: 'REP-2026-001',
    loanId: loan._id,
    memberId: member._id,
    groupId: group._id,
    amountPaise: 2000,
    repaymentDate: new Date('2026-12-12T00:00:00.000Z'),
    paymentMethod: 'UPI',
    recordedBy: admin._id,
  });
  await createCorrection({
    groupId: group._id,
    referenceModel: 'Contribution',
    transactionType: 'contribution',
    referenceId: contribution._id,
    amountPaise: -1000,
    correctionCode: 'COR-2026-001',
    date: '2026-12-13',
    createdBy: admin._id,
  });
  await createCorrection({
    groupId: group._id,
    referenceModel: 'Loan',
    transactionType: 'loan',
    referenceId: loan._id,
    amountPaise: 500,
    correctionCode: 'COR-2026-002',
    date: '2026-12-13',
    createdBy: admin._id,
  });
  await createCorrection({
    groupId: group._id,
    referenceModel: 'Repayment',
    transactionType: 'repayment',
    referenceId: repayment._id,
    amountPaise: -500,
    correctionCode: 'COR-2026-003',
    date: '2026-12-13',
    createdBy: admin._id,
  });
  await createContribution({
    groupId: otherGroup._id,
    memberId: otherMember._id,
    recordedBy: otherAdmin._id,
    contributionCode: 'CNT-2026-999',
    amountPaise: 50000,
    date: '2026-12-13',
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

test('combines all transaction types and calculates group financial totals', async () => {
  const response = await request('/api/ledger');
  const body = await response.json();
  const types = body.data.map((entry) => entry.transactionType);
  const dates = body.data.map((entry) => entry.date);

  assert.equal(response.status, 200);
  assert.equal(body.data.length, 7);
  assert.deepEqual(new Set(types), new Set([
    'Contribution',
    'Loan Disbursement',
    'Repayment',
    'Correction',
  ]));
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.deepEqual(body.summary, {
    totalSavings: 120,
    totalOutstandingLoan: 50,
    availablePool: 70,
  });
  assert.ok(body.data.every((entry) =>
    entry.transactionId &&
    entry.transactionCode &&
    entry.type &&
    entry.transactionType &&
    entry.memberCode &&
    entry.memberName &&
    entry.date &&
    entry.transactionDate &&
    typeof entry.amount === 'number' &&
    Object.hasOwn(entry, 'paymentMethod') &&
    Object.hasOwn(entry, 'description') &&
    Object.hasOwn(entry, 'referenceId')
  ));
});

test('supports ascending transaction-date ordering and pagination', async () => {
  const ascending = await request('/api/ledger?sort=asc&limit=2&page=1');
  const ascendingBody = await ascending.json();
  const secondPage = await request('/api/ledger?limit=2&page=2');
  const secondPageBody = await secondPage.json();

  assert.equal(ascending.status, 200);
  assert.deepEqual(
    ascendingBody.data.map((entry) => entry.date),
    ['2026-12-09', '2026-12-10']
  );
  assert.equal(secondPage.status, 200);
  assert.equal(secondPageBody.data.length, 2);
  assert.equal(secondPageBody.pagination.total, 7);
  assert.equal(secondPageBody.pagination.totalPages, 4);
});

test('filters by member, transaction type, date range, and member search', async () => {
  const memberFilter = await request('/api/ledger?memberId=MEM-002');
  const typeFilter = await request('/api/ledger?type=loan');
  const correctionFilter = await request('/api/ledger?type=correction');
  const dateFilter = await request(
    '/api/ledger?from=2026-12-11&to=2026-12-11'
  );
  const codeSearch = await request('/api/ledger?search=MEM-001');
  const nameSearch = await request('/api/ledger?search=Second%20Member');

  assert.equal((await memberFilter.json()).data.length, 1);
  assert.equal((await typeFilter.json()).data[0].transactionType, 'Loan Disbursement');
  assert.equal((await correctionFilter.json()).data.length, 3);
  assert.equal((await dateFilter.json()).data.length, 1);
  assert.equal((await codeSearch.json()).data.length, 6);
  assert.equal((await nameSearch.json()).data.length, 1);
});

test('enforces admin-only group ledger access and group isolation', async () => {
  const memberForbidden = await request('/api/ledger', { user: memberUser });
  const unauthenticated = await request('/api/ledger', { authenticated: false });
  const otherGroup = await request('/api/ledger', { user: otherAdmin });
  const crossGroupMember = await request('/api/ledger?memberId=MEM-009');

  assert.equal(memberForbidden.status, 403);
  assert.equal(unauthenticated.status, 401);
  assert.equal((await otherGroup.json()).data.length, 1);
  assert.equal((await crossGroupMember.json()).data.length, 0);
});

test('returns an empty group ledger and zero financial totals', async () => {
  const emptyGroupId = new mongoose.Types.ObjectId();
  const emptyAdmin = await createAdmin(emptyGroupId, 'empty');
  await Group.create({
    _id: emptyGroupId,
    name: 'Empty Ledger Group',
    groupCode: 'LEDGER-EMPTY',
    leaderId: emptyAdmin._id,
    isActive: true,
  });
  const response = await request('/api/ledger', { user: emptyAdmin });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.data, []);
  assert.equal(body.pagination.total, 0);
  assert.deepEqual(body.summary, {
    totalSavings: 0,
    totalOutstandingLoan: 0,
    availablePool: 0,
  });
});

test('member ledger reuses statement rows and denies other or cross-group members', async () => {
  const ownLedger = await request('/api/members/MEM-001/ledger', {
    user: memberUser,
  });
  const adminMemberLedger = await request('/api/members/MEM-002/ledger');
  const otherMemberLedger = await request('/api/members/MEM-002/ledger', {
    user: memberUser,
  });
  const crossGroupAdminLedger = await request('/api/members/MEM-009/ledger');
  const emptyLedger = await request('/api/members/MEM-003/ledger');

  const ownBody = await ownLedger.json();
  const emptyBody = await emptyLedger.json();
  assert.equal(ownLedger.status, 200);
  assert.equal(ownBody.data.entries.length, 6);
  assert.ok(ownBody.data.entries.every((entry) =>
    entry.transactionId &&
    entry.transactionCode &&
    entry.transactionType &&
    entry.memberCode &&
    entry.transactionDate
  ));
  assert.equal(ownBody.data.summary.totalSavings, 90);
  assert.equal(ownBody.data.summary.totalOutstandingLoan, 50);
  assert.equal(adminMemberLedger.status, 200);
  assert.equal((await adminMemberLedger.json()).data.entries.length, 1);
  assert.equal(otherMemberLedger.status, 404);
  assert.equal(crossGroupAdminLedger.status, 404);
  assert.equal(emptyLedger.status, 200);
  assert.deepEqual(emptyBody.data.entries, []);
});

test('rejects invalid ledger filters and unknown query parameters', async () => {
  const unknown = await request('/api/ledger?unexpected=value');
  const invalidType = await request('/api/ledger?type=interest');
  const invalidDate = await request('/api/ledger?from=2026-02-30');
  const reversedRange = await request(
    '/api/ledger?from=2026-12-13&to=2026-12-12'
  );
  const invalidSort = await request('/api/ledger?sort=random');
  const memberUnknown = await request(
    '/api/members/MEM-001/ledger?unexpected=value'
  );

  assert.equal(unknown.status, 400);
  assert.equal(invalidType.status, 400);
  assert.equal(invalidDate.status, 400);
  assert.equal(reversedRange.status, 400);
  assert.equal(invalidSort.status, 400);
  assert.equal(memberUnknown.status, 400);
});

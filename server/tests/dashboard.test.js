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
  { default: dashboardRoutes },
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
  import('../routes/dashboard.routes.js'),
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
app.use('/api/dashboard', dashboardRoutes);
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
let inactiveMember;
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
    name: `Dashboard Admin ${suffix}`,
    email: `dashboard-admin-${suffix}@example.test`,
    passwordHash,
    role: 'admin',
    groupId,
    isActive: true,
  });
}

async function createMember(groupId, memberCode, name, status = 'active') {
  return Member.create({
    memberCode,
    name,
    phone: '0000000000',
    address: 'Isolated dashboard test',
    joiningDate: new Date('2026-12-01T00:00:00.000Z'),
    weeklyContributionAmountPaise: 250000,
    groupId,
    status,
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

async function createCorrection({
  groupId,
  memberId,
  referenceModel,
  transactionType,
  referenceId,
  amountPaise,
  correctionCode,
  createdBy,
}) {
  return Correction.create({
    correctionCode,
    groupId,
    memberId,
    transactionType,
    referenceModel,
    referenceId,
    amountPaise,
    reason: `Dashboard ${transactionType} adjustment`,
    correctionDate: new Date('2026-12-13T00:00:00.000Z'),
    createdBy,
  });
}

before(async () => {
  mongoReplSet = await MongoMemoryReplSet.create({
    binary: { version: '7.0.14' },
    replSet: { count: 1 },
  });
  await mongoose.connect(mongoReplSet.getUri(), {
    dbName: 'shgconnect_dashboard_tests',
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
    name: 'Dashboard Primary Group',
    groupCode: 'DASH-PRIMARY',
    leaderId: admin._id,
    isActive: true,
  });
  member = await createMember(group._id, 'MEM-001', 'Primary Member');
  inactiveMember = await createMember(
    group._id,
    'MEM-002',
    'Inactive Member',
    'inactive'
  );
  memberUser = await User.create({
    name: member.name,
    email: 'dashboard-member@example.test',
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
    name: 'Dashboard Other Group',
    groupCode: 'DASH-OTHER',
    leaderId: otherAdmin._id,
    isActive: true,
  });
  const otherMember = await createMember(otherGroup._id, 'MEM-009', 'Other Member');

  const contribution = await createContribution({
    groupId: group._id,
    memberId: member._id,
    recordedBy: admin._id,
    contributionCode: 'CNT-DASH-001',
    amountPaise: 10000,
    date: '2026-12-10',
  });
  await createContribution({
    groupId: group._id,
    memberId: inactiveMember._id,
    recordedBy: admin._id,
    contributionCode: 'CNT-DASH-002',
    amountPaise: 3000,
    date: '2026-12-09',
  });
  const loan = await Loan.create({
    loanCode: 'LN-DASH-001',
    transactionCode: 'TXN-DASH-001',
    memberId: member._id,
    groupId: group._id,
    principalAmountPaise: 6000,
    interestRate: 0,
    term: { durationMonths: 3, emiFrequency: 'Monthly' },
    issueDate: new Date('2026-12-11T00:00:00.000Z'),
    dueDate: new Date('2027-03-01T00:00:00.000Z'),
    status: 'active',
    purpose: 'Dashboard test loan',
    paymentMethod: 'Bank Transfer',
    disbursedBy: admin._id,
  });
  const repayment = await Repayment.create({
    repaymentCode: 'REP-DASH-001',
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
    memberId: member._id,
    referenceModel: 'Contribution',
    transactionType: 'contribution',
    referenceId: contribution._id,
    amountPaise: -1000,
    correctionCode: 'COR-DASH-001',
    createdBy: admin._id,
  });
  await createCorrection({
    groupId: group._id,
    memberId: member._id,
    referenceModel: 'Loan',
    transactionType: 'loan',
    referenceId: loan._id,
    amountPaise: 500,
    correctionCode: 'COR-DASH-002',
    createdBy: admin._id,
  });
  await createCorrection({
    groupId: group._id,
    memberId: member._id,
    referenceModel: 'Repayment',
    transactionType: 'repayment',
    referenceId: repayment._id,
    amountPaise: -500,
    correctionCode: 'COR-DASH-003',
    createdBy: admin._id,
  });
  await createContribution({
    groupId: otherGroup._id,
    memberId: otherMember._id,
    recordedBy: otherAdmin._id,
    contributionCode: 'CNT-DASH-OTHER',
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

test('admin dashboard totals and analytics agree with the ledger', async () => {
  const response = await request(
    '/api/dashboard/admin?from=2026-12-01&to=2026-12-31'
  );
  const body = await response.json();
  const ledgerResponse = await request('/api/ledger');
  const ledgerBody = await ledgerResponse.json();
  const month = body.data.analytics.find((row) => row.monthKey === '2026-12');

  assert.equal(response.status, 200);
  assert.equal(body.data.group.groupCode, 'DASH-PRIMARY');
  assert.deepEqual(body.data.summary, {
    totalMembers: 2,
    activeMembers: 1,
    totalSavings: 120,
    totalOutstandingLoans: 50,
    availableLoanPool: 70,
    totalLoansIssued: 1,
    totalLoanDisbursed: 60,
    totalRepaymentsReceived: 15,
    activeLoansCount: 1,
    activeBorrowersCount: 1,
    averageWeeklyContribution: 2500,
    currentMonthContributions: 120,
    currentMonthRepayments: 15,
  });
  assert.equal(body.data.recentTransactions.length, 7);
  assert.equal(month.savings, 120);
  assert.equal(month.disbursed, 60);
  assert.equal(month.repayments, 15);
  assert.equal(month.loanCorrections, 5);
  assert.equal(month.cumulativeSavings, 120);
  assert.deepEqual(body.data.summary.availableLoanPool, ledgerBody.summary.availablePool);
  assert.equal(body.data.summary.totalSavings, ledgerBody.summary.totalSavings);
  assert.equal(body.data.summary.totalOutstandingLoans, ledgerBody.summary.totalOutstandingLoan);
});

test('member dashboard is private and agrees with the member statement', async () => {
  const response = await request('/api/dashboard/member', { user: memberUser });
  const body = await response.json();
  const statementResponse = await request('/api/members/MEM-001/statement', {
    user: memberUser,
  });
  const statementBody = await statementResponse.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.member.memberCode, 'MEM-001');
  assert.equal(body.data.summary.totalSavings, 90);
  assert.equal(body.data.summary.totalOutstandingLoan, 50);
  assert.equal(body.data.summary.totalRepayments, 15);
  assert.ok(body.data.transactions.every((entry) => entry.memberCode === 'MEM-001'));
  assert.deepEqual(body.data.summary, statementBody.data.summary);
  assert.equal(body.data.savingsHistory[0].savings, 90);
  assert.equal(body.data.repaymentHistory[0].repayments, 15);
});

test('enforces authentication, role authorization, group isolation, and date validation', async () => {
  const unauthenticated = await request('/api/dashboard/admin', {
    authenticated: false,
  });
  const memberAdminDashboard = await request('/api/dashboard/admin', {
    user: memberUser,
  });
  const adminMemberDashboard = await request('/api/dashboard/member');
  const otherGroupResponse = await request('/api/dashboard/admin', {
    user: otherAdmin,
  });
  const invalidDate = await request('/api/dashboard/admin?from=2026-02-30');
  const unknownFilter = await request('/api/dashboard/admin?limit=5');

  assert.equal(unauthenticated.status, 401);
  assert.equal(memberAdminDashboard.status, 403);
  assert.equal(adminMemberDashboard.status, 403);
  const otherBody = await otherGroupResponse.json();
  assert.equal(otherBody.data.summary.totalSavings, 500);
  assert.equal(otherBody.data.recentTransactions[0].memberCode, 'MEM-009');
  assert.equal(invalidDate.status, 400);
  assert.equal(unknownFilter.status, 400);
});

test('returns zero-safe dashboards for groups and members without financial activity', async () => {
  const emptyGroupId = new mongoose.Types.ObjectId();
  const emptyAdmin = await createAdmin(emptyGroupId, 'empty');
  const emptyGroup = await Group.create({
    _id: emptyGroupId,
    name: 'Empty Dashboard Group',
    groupCode: 'DASH-EMPTY',
    leaderId: emptyAdmin._id,
    isActive: true,
  });
  const emptyMember = await createMember(emptyGroup._id, 'MEM-003', 'Empty Member');
  const emptyMemberUser = await User.create({
    name: emptyMember.name,
    email: 'dashboard-empty-member@example.test',
    passwordHash,
    role: 'member',
    groupId: emptyGroup._id,
    memberId: emptyMember._id,
    isActive: true,
  });

  const adminResponse = await request('/api/dashboard/admin', { user: emptyAdmin });
  const memberResponse = await request('/api/dashboard/member', {
    user: emptyMemberUser,
  });
  const adminBody = await adminResponse.json();
  const memberBody = await memberResponse.json();

  assert.equal(adminResponse.status, 200);
  assert.equal(adminBody.data.summary.totalSavings, 0);
  assert.equal(adminBody.data.summary.totalOutstandingLoans, 0);
  assert.equal(adminBody.data.summary.availableLoanPool, 0);
  assert.deepEqual(adminBody.data.recentTransactions, []);
  assert.equal(memberResponse.status, 200);
  assert.equal(memberBody.data.summary.totalSavings, 0);
  assert.equal(memberBody.data.summary.totalOutstandingLoan, 0);
  assert.deepEqual(memberBody.data.transactions, []);
  assert.deepEqual(memberBody.data.savingsHistory, []);
});

test('member date filters constrain monthly history without changing lifetime totals', async () => {
  const response = await request(
    '/api/dashboard/member?from=2026-12-01&to=2026-12-31',
    { user: memberUser }
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.summary.totalSavings, 90);
  assert.deepEqual(body.data.savingsHistory.map((row) => row.monthKey), ['2026-12']);
});

import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
process.env.CLIENT_ORIGIN ||= 'http://localhost:5173';
process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/shgconnect_ai_tests';
process.env.GEMINI_API_KEY = '';
process.env.NODE_ENV = 'test';

const [
  { config },
  { createAiRouter },
  { createAiService },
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
  import('../routes/ai.routes.js'),
  import('../services/aiService.js'),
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
let mongoReplSet;
let server;
let baseUrl;
let passwordHash;
let admin;
let memberUser;
let member;
let otherMember;
let otherAdmin;
let lastPrompt;
let providerError;
let app;

const reportOutput = JSON.stringify({
  monthlySummary: 'Activity was recorded during the selected period.',
  savingsPerformance: 'Recorded savings show the contribution pattern for this period.',
  loanRepaymentSummary: 'Loan and repayment activity is available for review.',
  contributionTrends: 'Compare recorded activity with the previous period.',
  keyObservations: ['Savings activity was recorded.'],
  suggestedImprovements: ['Continue recording contributions consistently.'],
});

function signedCookieFor(user) {
  const token = jwt.sign(
    { sub: user._id.toString() },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: config.jwtExpirySeconds }
  );
  return `${config.authCookieName}=${token}`;
}

async function request(path, { user, body, authenticated = true } = {}) {
  const headers = { origin: config.clientOrigins[0] };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (authenticated && user) headers.cookie = signedCookieFor(user);
  return fetch(`${baseUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createAdmin(groupId, suffix) {
  return User.create({
    name: `AI Admin ${suffix}`,
    email: `ai-admin-${suffix}@example.test`,
    passwordHash,
    role: 'admin',
    groupId,
    isActive: true,
  });
}

async function createMemberRecord(groupId, code, name) {
  return Member.create({
    memberCode: code,
    name,
    phone: `9876543${code.endsWith('1') ? '001' : '002'}`,
    address: 'Isolated AI test',
    joiningDate: new Date('2026-01-01T00:00:00.000Z'),
    groupId,
    status: 'active',
    weeklyContributionAmountPaise: 25000,
  });
}

async function createContribution({ groupId, memberId, recordedBy, amountPaise }) {
  return Contribution.create({
    memberId,
    groupId,
    amountPaise,
    contributionDate: new Date(),
    paymentMethod: 'Cash',
    recordedBy,
  });
}

async function createLoan({ groupId, memberId, disbursedBy, code }) {
  return Loan.create({
    loanCode: code,
    memberId,
    groupId,
    principalAmountPaise: 100000,
    interestRate: 0,
    term: { durationMonths: 12, emiFrequency: 'Monthly' },
    issueDate: new Date(),
    dueDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    purpose: 'Isolated AI test loan',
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
    dbName: 'shgconnect_ai_tests',
    autoIndex: false,
  });
  passwordHash = await bcrypt.hash('isolated-ai-password', 4);
  await Promise.all(models.map((Model) => Model.createIndexes()));

  const service = createAiService({
    generateText: async (prompt) => {
      lastPrompt = prompt;
      if (providerError) throw providerError;
      return prompt.includes('Return only a JSON object')
        ? reportOutput
        : 'I can explain the activity shown in your verified financial figures.';
    },
  });
  const invalidNarrativeService = createAiService({
    generateText: async () => 'Your savings are 500.',
  });
  app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api', csrfProtection);
  app.use('/api/ai', createAiRouter({ service }));
  app.use('/api/ai-unconfigured', createAiRouter({
    service: createAiService(),
  }));
  app.use('/api/ai-invalid-response', createAiRouter({
    service: invalidNarrativeService,
  }));
  app.use((error, _request, response, _next) => errorHandler(error, _request, response, _next));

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
  lastPrompt = '';
  providerError = null;

  const groupId = new mongoose.Types.ObjectId();
  admin = await createAdmin(groupId, 'primary');
  const group = await Group.create({
    _id: groupId,
    name: 'AI Primary Group',
    groupCode: 'AI-PRIMARY',
    leaderId: admin._id,
    isActive: true,
  });
  member = await createMemberRecord(group._id, 'MEM-001', 'Asha Primary');
  otherMember = await createMemberRecord(group._id, 'MEM-002', 'Other Primary');
  memberUser = await User.create({
    name: member.name,
    email: 'ai-member-primary@example.test',
    passwordHash,
    role: 'member',
    groupId: group._id,
    memberId: member._id,
    isActive: true,
  });
  await User.create({
    name: otherMember.name,
    email: 'ai-member-other@example.test',
    passwordHash,
    role: 'member',
    groupId: group._id,
    memberId: otherMember._id,
    isActive: true,
  });

  const otherGroupId = new mongoose.Types.ObjectId();
  otherAdmin = await createAdmin(otherGroupId, 'other');
  const otherGroup = await Group.create({
    _id: otherGroupId,
    name: 'AI Other Group',
    groupCode: 'AI-OTHER',
    leaderId: otherAdmin._id,
    isActive: true,
  });
  const otherGroupMember = await createMemberRecord(otherGroup._id, 'MEM-001', 'Other Group Member');

  await Promise.all([
    createContribution({
      groupId: group._id,
      memberId: member._id,
      recordedBy: admin._id,
      amountPaise: 50000,
    }),
    createContribution({
      groupId: group._id,
      memberId: otherMember._id,
      recordedBy: admin._id,
      amountPaise: 20000,
    }),
    createContribution({
      groupId: otherGroup._id,
      memberId: otherGroupMember._id,
      recordedBy: otherAdmin._id,
      amountPaise: 90000,
    }),
  ]);
  const personalLoan = await createLoan({
    groupId: group._id,
    memberId: member._id,
    disbursedBy: admin._id,
    code: 'AI-LOAN-001',
  });
  await Repayment.create({
    loanId: personalLoan._id,
    memberId: member._id,
    groupId: group._id,
    amountPaise: 2500,
    repaymentDate: new Date(),
    paymentMethod: 'Cash',
    recordedBy: admin._id,
  });
  await createLoan({
    groupId: group._id,
    memberId: otherMember._id,
    disbursedBy: admin._id,
    code: 'AI-LOAN-002',
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  await mongoReplSet?.stop();
});

test('requires authentication and validates chat/report input', async () => {
  const unauthenticated = await request('/api/ai/chat', {
    body: { message: 'What are my savings?' },
    authenticated: false,
  });
  const emptyMessage = await request('/api/ai/chat', {
    user: memberUser,
    body: { message: ' ' },
  });
  const identityOverride = await request('/api/ai/chat', {
    user: memberUser,
    body: { message: 'Show my savings', memberId: otherMember._id.toString() },
  });
  const invalidMonth = await request('/api/ai/report', {
    user: admin,
    body: { month: '2026-13' },
  });

  assert.equal(unauthenticated.status, 401);
  assert.equal(emptyMessage.status, 400);
  assert.equal(identityOverride.status, 400);
  assert.equal(invalidMonth.status, 400);
});

test('admin chat uses only its group facts and returns requested borrower details separately', async () => {
  const response = await request('/api/ai/chat', {
    user: admin,
    body: { message: 'Which members have outstanding loans?' },
  });
  const body = await response.json();
  const totalSavings = body.data.metrics.find((metric) => metric.key === 'totalSavings');

  assert.equal(response.status, 200);
  assert.equal(body.data.scope, 'group');
  assert.equal(totalSavings.value, 700);
  const factsJson = lastPrompt
    .split('Authorized financial facts: ')[1]
    ?.split('\n\nUser question: ')[0];
  assert.equal(JSON.parse(factsJson).recentMonths.length, 6);
  assert.equal(body.data.borrowers.length, 2);
  assert.ok(body.data.borrowers.some((borrower) => borrower.memberName === 'Other Primary'));
  assert.ok(!body.data.borrowers.some((borrower) => borrower.memberName === 'Other Group Member'));
  assert.ok(!lastPrompt.includes('Other Primary'));
  assert.ok(!lastPrompt.includes('Other Group Member'));
});

test('member chat and reports contain only the authenticated member financial data', async () => {
  const chatResponse = await request('/api/ai/chat', {
    user: memberUser,
    body: { message: 'Summarize my savings and repayments.' },
  });
  const chatBody = await chatResponse.json();
  const personalSavings = chatBody.data.metrics.find((metric) => metric.key === 'totalSavings');
  const personalRepayments = chatBody.data.metrics.find((metric) => metric.key === 'totalRepayments');
  const reportResponse = await request('/api/ai/report', {
    user: memberUser,
    body: { month: new Date().toISOString().slice(0, 7) },
  });
  const reportBody = await reportResponse.json();

  assert.equal(chatResponse.status, 200);
  assert.equal(chatBody.data.scope, 'personal');
  assert.equal(personalSavings.value, 500);
  assert.equal(personalRepayments.value, 25);
  assert.ok(!JSON.stringify(chatBody).includes('Other Primary'));
  assert.ok(!JSON.stringify(chatBody).includes('900'));
  assert.equal(reportResponse.status, 200);
  assert.equal(reportBody.data.scope, 'personal');
  assert.equal(
    reportBody.data.metrics.find((metric) => metric.key === 'monthlySavings').value,
    500
  );
  assert.ok(!JSON.stringify(reportBody).includes('Other Primary'));
});

test('admin report includes the selected group month and structured AI analysis', async () => {
  const response = await request('/api/ai/report', {
    user: admin,
    body: { month: new Date().toISOString().slice(0, 7) },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.scope, 'group');
  assert.equal(body.data.metrics.find((metric) => metric.key === 'monthlySavings').value, 700);
  assert.equal(body.data.analysis.monthlySummary, 'Activity was recorded during the selected period.');
  assert.deepEqual(body.data.analysis.keyObservations, ['Savings activity was recorded.']);
});

test('returns a clear configuration response when Gemini is not configured', async () => {
  const response = await request('/api/ai-unconfigured/chat', {
    user: admin,
    body: { message: 'Summarize group activity.' },
  });
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.match(body.message, /GEMINI_API_KEY/);
});

test('maps Gemini provider failures without exposing provider details', async () => {
  providerError = { status: 429, message: 'private upstream detail' };
  const throttled = await request('/api/ai/chat', {
    user: admin,
    body: { message: 'Summarize group activity.' },
  });
  const throttledBody = await throttled.json();
  providerError = { status: 500, message: 'private upstream detail' };
  const failed = await request('/api/ai/report', {
    user: admin,
    body: { month: new Date().toISOString().slice(0, 7) },
  });
  const failedBody = await failed.json();

  assert.equal(throttled.status, 503);
  assert.equal(failed.status, 502);
  assert.ok(!JSON.stringify([throttledBody, failedBody]).includes('private upstream detail'));
});

test('rejects AI narrative containing unverified numeric claims', async () => {
  const response = await request('/api/ai-invalid-response/chat', {
    user: admin,
    body: { message: 'Summarize group activity.' },
  });
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.match(body.message, /unverified answer/);
});

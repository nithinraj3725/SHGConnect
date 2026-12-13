import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';

const [
  { config },
  { default: contributionRoutes },
  { csrfProtection },
  { errorHandler },
  { notFound },
  { default: User },
  { default: Group },
  { default: Member },
  { default: Contribution },
  { parseCreateContributionInput, parseContributionListQuery },
  { getGroupSavingsTotalPaise },
] = await Promise.all([
  import('../config/env.js'),
  import('../routes/contribution.routes.js'),
  import('../middleware/csrfProtection.js'),
  import('../middleware/errorHandler.js'),
  import('../middleware/notFound.js'),
  import('../models/User.js'),
  import('../models/Group.js'),
  import('../models/Member.js'),
  import('../models/Contribution.js'),
  import('../validators/contributionValidators.js'),
  import('../services/contributionService.js'),
]);

const groupId = new mongoose.Types.ObjectId();
const otherGroupId = new mongoose.Types.ObjectId();
const adminId = new mongoose.Types.ObjectId();
const memberUserId = new mongoose.Types.ObjectId();
const memberId = new mongoose.Types.ObjectId();
const admin = { _id: adminId, name: 'Group Leader', role: 'admin', groupId, isActive: true };
const memberUser = {
  _id: memberUserId,
  name: 'Member User',
  role: 'member',
  groupId,
  memberId,
  isActive: true,
};
const activeMember = {
  _id: memberId,
  memberCode: 'MEM-001',
  name: 'API_TEST - Member One',
  groupId,
  status: 'active',
  weeklyContributionAmountPaise: 10000,
};
const inactiveMember = { ...activeMember, status: 'inactive' };

const originalMethods = {
  UserFindById: User.findById,
  GroupFindById: Group.findById,
  MemberFindOne: Member.findOne,
  ContributionDistinct: Contribution.distinct,
  ContributionCreate: Contribution.create,
  ContributionFind: Contribution.find,
  ContributionCountDocuments: Contribution.countDocuments,
  ContributionFindOne: Contribution.findOne,
  ContributionAggregate: Contribution.aggregate,
};

function fakeQuery(value) {
  const query = {
    select() {
      return query;
    },
    sort() {
      return query;
    },
    skip() {
      return query;
    },
    limit() {
      return query;
    },
    populate() {
      return query;
    },
    lean() {
      return Promise.resolve(value);
    },
  };
  return query;
}

function signedCookieFor(user) {
  const token = jwt.sign(
    { sub: user._id.toString() },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: config.jwtExpirySeconds }
  );
  return `${config.authCookieName}=${token}`;
}

async function request(
  path,
  {
    method = 'GET',
    body,
    user = admin,
    authenticated = true,
    idempotencyKey,
  } = {}
) {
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

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api', csrfProtection);
app.use('/api/contributions', contributionRoutes);
app.use(notFound);
app.use(errorHandler);

let server;
let baseUrl;

before(async () => {
  Contribution.findOne = () => fakeQuery(null);

  User.findById = async (id) => {
    if (id.toString() === adminId.toString()) return admin;
    if (id.toString() === memberUserId.toString()) return memberUser;
    return null;
  };

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  User.findById = originalMethods.UserFindById;
  Group.findById = originalMethods.GroupFindById;
  Member.findOne = originalMethods.MemberFindOne;
  Contribution.distinct = originalMethods.ContributionDistinct;
  Contribution.create = originalMethods.ContributionCreate;
  Contribution.find = originalMethods.ContributionFind;
  Contribution.countDocuments = originalMethods.ContributionCountDocuments;
  Contribution.findOne = originalMethods.ContributionFindOne;
  Contribution.aggregate = originalMethods.ContributionAggregate;

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('contribution input converts INR to paise and accepts frontend field names', () => {
  const input = parseCreateContributionInput({
    memberId: 'MEM-001',
    amount: '125.50',
    date: '2026-12-13',
    paymentMethod: 'upi',
    remarks: 'Test contribution',
  });

  assert.equal(input.memberIdentifier, 'MEM-001');
  assert.equal(input.amountPaise, 12550);
  assert.equal(input.contributionDate.toISOString(), '2026-12-13T00:00:00.000Z');
  assert.equal(input.paymentMethod, 'UPI');
  assert.equal(input.notes, 'Test contribution');
  assert.equal(parseCreateContributionInput({
    memberId: 'MEM-001',
    amount: 1,
    date: '2026-12-13',
  }).paymentMethod, 'Cash');
});

test('contribution validation rejects invalid amount, date, and client-controlled scope', () => {
  const valid = {
    memberId: 'MEM-001',
    amount: 1,
    date: '2026-12-13',
  };

  assert.throws(
    () => parseCreateContributionInput({ ...valid, amount: 0 }),
    /positive INR/
  );
  assert.throws(
    () => parseCreateContributionInput({ ...valid, date: '2026-02-30' }),
    /Contribution date is invalid/
  );
  assert.throws(
    () => parseCreateContributionInput({ ...valid, groupId: groupId.toString() }),
    /unsupported contribution fields/
  );
  assert.throws(
    () => parseCreateContributionInput({ ...valid, amount: '1.001' }),
    /at most two decimals/
  );
});

test('POST records an active group member contribution with a generated code', async () => {
  let created;
  let actualMemberFilter;
  Group.findById = () => fakeQuery({ _id: groupId, isActive: true });
  Member.findOne = (filter) => {
    actualMemberFilter = filter;
    return fakeQuery(activeMember);
  };
  Contribution.distinct = async () => [`CNT-${new Date().getUTCFullYear()}-004`];
  Contribution.create = async (record) => {
    created = record;
    return { ...record, _id: new mongoose.Types.ObjectId() };
  };

  const response = await request('/api/contributions', {
    method: 'POST',
    body: {
      memberId: 'MEM-001',
      amount: 125.5,
      date: '2026-12-13',
      paymentMethod: 'UPI',
      remarks: 'Test contribution',
    },
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.data.contributionCode, `CNT-${new Date().getUTCFullYear()}-005`);
  assert.equal(body.data.memberId, 'MEM-001');
  assert.equal(body.data.amount, 125.5);
  assert.equal(created.amountPaise, 12550);
  assert.equal(created.memberId.toString(), memberId.toString());
  assert.equal(created.groupId.toString(), groupId.toString());
  assert.equal(created.recordedBy.toString(), adminId.toString());
  assert.equal(actualMemberFilter.groupId.toString(), groupId.toString());
});

test('POST rejects missing, cross-group, or inactive members without recording', async () => {
  Group.findById = () => fakeQuery({ _id: groupId, isActive: true });
  let createCalled = false;
  Contribution.create = async () => {
    createCalled = true;
    throw new Error('Contribution must not be created.');
  };

  Member.findOne = () => fakeQuery(null);
  const missingResponse = await request('/api/contributions', {
    method: 'POST',
    body: { memberId: 'MEM-999', amount: 100, date: '2026-12-13' },
  });
  assert.equal(missingResponse.status, 404);

  Member.findOne = () => fakeQuery(inactiveMember);
  const inactiveResponse = await request('/api/contributions', {
    method: 'POST',
    body: { memberId: 'MEM-001', amount: 100, date: '2026-12-13' },
  });
  assert.equal(inactiveResponse.status, 409);
  assert.equal(createCalled, false);
});

test('POST returns 400 for invalid request data', async () => {
  const response = await request('/api/contributions', {
    method: 'POST',
    body: { memberId: 'MEM-001', amount: 0, date: '2026-12-13' },
  });

  assert.equal(response.status, 400);
});

test('GET lists group-scoped contributions with pagination and filters', async () => {
  let actualFilter;
  Member.findOne = () => fakeQuery(activeMember);
  Contribution.find = (filter) => {
    actualFilter = filter;
    return fakeQuery([{
      _id: new mongoose.Types.ObjectId(),
      contributionCode: 'CNT-2026-005',
      memberId: activeMember,
      groupId,
      amountPaise: 12550,
      contributionDate: new Date('2026-12-13T00:00:00.000Z'),
      paymentMethod: 'UPI',
      notes: 'Test contribution',
      recordedBy: { name: 'Group Leader' },
    }]);
  };
  Contribution.countDocuments = async () => 1;

  const response = await request(
    '/api/contributions?page=2&limit=5&memberId=MEM-001&paymentMethod=UPI&from=2026-12-01&to=2026-12-31'
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data[0].id, 'CNT-2026-005');
  assert.equal(body.data[0].memberId, 'MEM-001');
  assert.equal(body.data[0].amount, 125.5);
  assert.equal(body.pagination.page, 2);
  assert.equal(actualFilter.groupId.toString(), groupId.toString());
  assert.equal(actualFilter.memberId.toString(), memberId.toString());
  assert.equal(actualFilter.paymentMethod, 'UPI');
  assert.equal(actualFilter.contributionDate.$gte.toISOString(), '2026-12-01T00:00:00.000Z');
  assert.equal(actualFilter.contributionDate.$lt.toISOString(), '2027-01-01T00:00:00.000Z');
});

test('GET by identifier is group-scoped and supports contribution codes', async () => {
  let actualFilter;
  Contribution.findOne = (filter) => {
    actualFilter = filter;
    return fakeQuery({
      _id: new mongoose.Types.ObjectId(),
      contributionCode: 'CNT-2026-005',
      memberId: activeMember,
      groupId,
      amountPaise: 10000,
      contributionDate: new Date('2026-12-13T00:00:00.000Z'),
      paymentMethod: 'Cash',
      recordedBy: { name: 'Group Leader' },
    });
  };

  const response = await request('/api/contributions/CNT-2026-005');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.id, 'CNT-2026-005');
  assert.equal(actualFilter.groupId.toString(), groupId.toString());
  assert.equal(actualFilter.contributionCode, 'CNT-2026-005');
  assert.equal(actualFilter._id, undefined);
});

test('GET by identifier does not expose a contribution from another group', async () => {
  let actualFilter;
  Contribution.findOne = (filter) => {
    actualFilter = filter;
    return fakeQuery(null);
  };

  const response = await request('/api/contributions/CNT-2026-OUTSIDE');
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.match(body.message, /Contribution not found/);
  assert.equal(actualFilter.groupId.toString(), groupId.toString());
  assert.notEqual(actualFilter.groupId.toString(), otherGroupId.toString());
});

test('all endpoints require authentication and admin role', async () => {
  const unauthenticated = await request('/api/contributions', { authenticated: false });
  assert.equal(unauthenticated.status, 401);

  const memberRequest = await request('/api/contributions', { user: memberUser });
  assert.equal(memberRequest.status, 403);
});

test('contributions expose no update or delete endpoints', async () => {
  const update = await request('/api/contributions/CNT-2026-005', { method: 'PATCH', body: {} });
  const remove = await request('/api/contributions/CNT-2026-005', { method: 'DELETE' });

  assert.equal(update.status, 404);
  assert.equal(remove.status, 404);
});

test('group savings total sums actual contribution paise only', async () => {
  let pipeline;
  Contribution.aggregate = async (value) => {
    pipeline = value;
    return [{ totalPaise: 12550 }];
  };

  const totalPaise = await getGroupSavingsTotalPaise(groupId);

  assert.equal(totalPaise, 12550);
  assert.equal(pipeline[0].$match.groupId.toString(), groupId.toString());
  assert.deepEqual(pipeline[1].$group.totalPaise, { $sum: '$amountPaise' });
  assert.equal(activeMember.weeklyContributionAmountPaise, 10000);
});

test('list filters validate pagination and date ranges', () => {
  assert.throws(
    () => parseContributionListQuery({ page: '0' }),
    /Pagination value must be between/
  );
  assert.throws(
    () => parseContributionListQuery({ from: '2026-12-31', to: '2026-12-01' }),
    /From date must not be after to date/
  );
  assert.throws(
    () => parseContributionListQuery({ groupId: groupId.toString() }),
    /Unsupported contribution list filter/
  );
});

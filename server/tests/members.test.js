import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';

const [
  { config },
  { default: memberRoutes },
  { csrfProtection },
  { errorHandler },
  { default: User },
  { default: Group },
  { default: Member },
  { default: Contribution },
  { default: Loan },
  { default: Repayment },
  { default: Correction },
  {
    parseCreateMemberInput,
    parseMemberAccountInput,
    parseMemberAccountPasswordInput,
    parseMemberListQuery,
    parseUpdateMemberInput,
  },
] = await Promise.all([
  import('../config/env.js'),
  import('../routes/member.routes.js'),
  import('../middleware/csrfProtection.js'),
  import('../middleware/errorHandler.js'),
  import('../models/User.js'),
  import('../models/Group.js'),
  import('../models/Member.js'),
  import('../models/Contribution.js'),
  import('../models/Loan.js'),
  import('../models/Repayment.js'),
  import('../models/Correction.js'),
  import('../validators/memberValidators.js'),
]);

const groupId = new mongoose.Types.ObjectId();
const otherGroupId = new mongoose.Types.ObjectId();
const adminId = new mongoose.Types.ObjectId();
const memberUserId = new mongoose.Types.ObjectId();
const ownMemberId = new mongoose.Types.ObjectId();
const otherMemberId = new mongoose.Types.ObjectId();

const admin = {
  _id: adminId,
  role: 'admin',
  groupId,
  isActive: true,
};
const memberUser = {
  _id: memberUserId,
  role: 'member',
  groupId,
  memberId: ownMemberId,
  isActive: true,
};
const ownMember = {
  _id: ownMemberId,
  memberCode: 'MEM-001',
  name: 'Asha Rao',
  phone: '+91 98765 43210',
  email: 'asha@example.test',
  address: '12 Main Street',
  joiningDate: new Date('2025-01-02T00:00:00.000Z'),
  groupId,
  status: 'active',
  groupRole: 'Member',
  weeklyContributionAmountPaise: 50000,
};
const otherMember = {
  ...ownMember,
  _id: otherMemberId,
  memberCode: 'MEM-002',
  groupId: otherGroupId,
};

const originalMethods = {
  UserFindById: User.findById,
  UserUpdateOne: User.updateOne,
  GroupFindById: Group.findById,
  MemberDistinct: Member.distinct,
  MemberCreate: Member.create,
  MemberFind: Member.find,
  MemberFindOne: Member.findOne,
  MemberFindOneAndUpdate: Member.findOneAndUpdate,
  MemberCountDocuments: Member.countDocuments,
  ContributionFind: Contribution.find,
  LoanFind: Loan.find,
  RepaymentFind: Repayment.find,
  CorrectionFind: Correction.find,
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
    {
      algorithm: 'HS256',
      expiresIn: config.jwtExpirySeconds,
    }
  );
  return `${config.authCookieName}=${token}`;
}

async function request(path, { method = 'GET', body, user = admin } = {}) {
  const headers = {
    origin: config.clientOrigins[0],
    cookie: signedCookieFor(user),
  };
  if (body !== undefined) headers['content-type'] = 'application/json';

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
app.use('/api/members', memberRoutes);
app.use(errorHandler);

let server;
let baseUrl;

before(async () => {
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
  User.updateOne = originalMethods.UserUpdateOne;
  Group.findById = originalMethods.GroupFindById;
  Member.distinct = originalMethods.MemberDistinct;
  Member.create = originalMethods.MemberCreate;
  Member.find = originalMethods.MemberFind;
  Member.findOne = originalMethods.MemberFindOne;
  Member.findOneAndUpdate = originalMethods.MemberFindOneAndUpdate;
  Member.countDocuments = originalMethods.MemberCountDocuments;
  Contribution.find = originalMethods.ContributionFind;
  Loan.find = originalMethods.LoanFind;
  Repayment.find = originalMethods.RepaymentFind;
  Correction.find = originalMethods.CorrectionFind;

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('member account input requires a secure password and valid identifiers', () => {
  assert.deepEqual(
    parseMemberAccountInput({
      email: 'Member@Example.test',
      phone: '+91 98765 43210',
      password: 'SecureInitial123',
    }),
    {
      email: 'member@example.test',
      phone: '+91 98765 43210',
      password: 'SecureInitial123',
    }
  );
  assert.throws(
    () => parseMemberAccountInput({ password: 'short' }),
    /Password must be between 12 and 72 bytes/
  );
  assert.throws(
    () => parseMemberAccountInput({
      email: 'invalid',
      password: 'SecureInitial123',
    }),
    /Email address is invalid/
  );
  assert.deepEqual(
    parseMemberAccountPasswordInput({ password: 'SecureReset123' }),
    { password: 'SecureReset123' }
  );
  assert.throws(
    () => parseMemberAccountPasswordInput({ password: 'short', role: 'admin' }),
    /unsupported member fields/
  );
});

test('admin can reset only the password of the linked member account', async () => {
  const linkedUserId = new mongoose.Types.ObjectId();
  let actualFilter;
  let actualUpdate;
  let actualOptions;
  Group.findById = () => fakeQuery({ _id: groupId, isActive: true });
  Member.findOne = (filter) => {
    assert.equal(filter.groupId.toString(), groupId.toString());
    return fakeQuery({ ...ownMember, _id: ownMemberId, userId: linkedUserId });
  };
  User.updateOne = async (filter, update, options) => {
    actualFilter = filter;
    actualUpdate = update;
    actualOptions = options;
    return { matchedCount: 1 };
  };

  const response = await request('/api/members/MEM-001/account/password', {
    method: 'PATCH',
    body: { password: 'NewSecureMemberPass123' },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    status: 'success',
    message: 'Member account password reset successfully.',
  });
  assert.deepEqual(actualFilter, {
    _id: linkedUserId,
    groupId,
    memberId: ownMemberId,
    role: 'member',
    isActive: true,
  });
  assert.equal(actualOptions.runValidators, true);
  assert.match(actualUpdate.$set.passwordHash, /^\$2[aby]\$12\$/);
  assert.equal(
    await bcrypt.compare('NewSecureMemberPass123', actualUpdate.$set.passwordHash),
    true
  );
  assert.equal(JSON.stringify(body).includes(actualUpdate.$set.passwordHash), false);
  assert.equal(JSON.stringify(body).includes('NewSecureMemberPass123'), false);
});

test('member password reset requires an admin and an existing linked user', async () => {
  let updateAttempted = false;
  const memberResponse = await request('/api/members/MEM-001/account/password', {
    method: 'PATCH',
    user: memberUser,
    body: { password: 'NewSecureMemberPass123' },
  });
  assert.equal(memberResponse.status, 403);

  Group.findById = () => fakeQuery({ _id: groupId, isActive: true });
  Member.findOne = () => fakeQuery({ ...ownMember, _id: ownMemberId });
  User.updateOne = async () => {
    updateAttempted = true;
    return { matchedCount: 1 };
  };
  const unlinkedResponse = await request('/api/members/MEM-001/account/password', {
    method: 'PATCH',
    body: { password: 'NewSecureMemberPass123' },
  });

  assert.equal(unlinkedResponse.status, 404);
  assert.equal(updateAttempted, false);
});

test('member input validation maps frontend fields and INR to integer paise', () => {
  const input = parseCreateMemberInput({
    fullName: '  Asha Rao ',
    phone: '+91 98765 43210',
    address: '12 Main Street',
    joiningDate: '2025-01-02',
    weeklyContributionAmount: '125.50',
    role: 'Treasurer',
  });

  assert.equal(input.name, 'Asha Rao');
  assert.equal(input.weeklyContributionAmountPaise, 12550);
  assert.equal(input.groupRole, 'Treasurer');
  assert.equal(input.status, 'active');
  assert.throws(
    () => parseCreateMemberInput({ ...input, groupId: groupId.toString() }),
    /unsupported member fields/
  );
  assert.throws(
    () => parseCreateMemberInput({
      fullName: 'Asha Rao',
      phone: '9876543210',
      address: '12 Main Street',
      joiningDate: '2025-02-30',
      weeklyContributionAmount: 100,
    }),
    /Joining date is invalid/
  );
});

test('list and update filters validate values and reject mass assignment', () => {
  assert.deepEqual(parseMemberListQuery({
    page: '2',
    limit: '25',
    status: 'Inactive',
    search: 'Asha',
  }), {
    page: 2,
    limit: 25,
    status: 'inactive',
    search: 'Asha',
  });
  assert.throws(
    () => parseMemberListQuery({ groupId: groupId.toString() }),
    /Unsupported member list filter/
  );

  const update = parseUpdateMemberInput({
    status: 'Inactive',
    weeklyContributionAmount: 75,
    email: '',
  });
  assert.deepEqual(update, {
    set: { status: 'inactive', weeklyContributionAmountPaise: 7500 },
    unset: { email: 1 },
  });
});

test('POST creates a group-scoped member with a generated code', async () => {
  let created;
  Group.findById = () => fakeQuery({ _id: groupId, isActive: true });
  Member.distinct = async () => [];
  Member.create = async (input) => {
    created = input;
    return { ...input, _id: new mongoose.Types.ObjectId() };
  };

  const response = await request('/api/members', {
    method: 'POST',
    body: {
      fullName: 'Asha Rao',
      phone: '+91 98765 43210',
      address: '12 Main Street',
      joiningDate: '2025-01-02',
      weeklyContributionAmount: 500,
    },
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.data.id, 'MEM-001');
  assert.equal(body.data.fullName, 'Asha Rao');
  assert.equal(body.data.weeklyContributionAmount, 500);
  assert.equal(created.weeklyContributionAmountPaise, 50000);
  assert.equal(created.groupId.toString(), groupId.toString());
});

test('POST retries a member-code collision instead of creating a duplicate', async () => {
  const attemptedCodes = [];
  let distinctCall = 0;
  Group.findById = () => fakeQuery({ _id: groupId, isActive: true });
  Member.distinct = async () => {
    distinctCall += 1;
    return distinctCall === 1 ? [] : ['MEM-001'];
  };
  Member.create = async (input) => {
    attemptedCodes.push(input.memberCode);
    if (attemptedCodes.length === 1) {
      const error = new Error('Duplicate member code');
      error.code = 11000;
      error.keyPattern = { groupId: 1, memberCode: 1 };
      throw error;
    }
    return { ...input, _id: new mongoose.Types.ObjectId() };
  };

  const response = await request('/api/members', {
    method: 'POST',
    body: {
      fullName: 'Asha Rao',
      phone: '+91 98765 43210',
      address: '12 Main Street',
      joiningDate: '2025-01-02',
      weeklyContributionAmount: 500,
    },
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.deepEqual(attemptedCodes, ['MEM-001', 'MEM-002']);
  assert.equal(body.data.id, 'MEM-002');
});

test('GET lists only the authenticated admin group with pagination', async () => {
  let actualFilter;
  Member.find = (filter) => {
    actualFilter = filter;
    return fakeQuery([ownMember]);
  };
  Member.countDocuments = async () => 1;

  const response = await request('/api/members?page=1&limit=10&search=Asha');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data[0].id, 'MEM-001');
  assert.deepEqual(body.pagination, {
    page: 1,
    limit: 10,
    total: 1,
    totalPages: 1,
  });
  assert.equal(actualFilter.groupId.toString(), groupId.toString());
});

test('member role cannot list the group and cross-group lookups return not found', async () => {
  const listResponse = await request('/api/members', { user: memberUser });
  assert.equal(listResponse.status, 403);

  let actualFilter;
  Member.findOne = (filter) => {
    actualFilter = filter;
    return fakeQuery(null);
  };
  const response = await request('/api/members/MEM-002');

  assert.equal(response.status, 404);
  assert.equal(actualFilter.groupId.toString(), groupId.toString());
});

test('member can read only their own member record', async () => {
  Member.findOne = () => fakeQuery(otherMember);

  const response = await request('/api/members/MEM-002', { user: memberUser });
  assert.equal(response.status, 404);
});

test('PATCH updates only allowed fields and keeps group scope', async () => {
  let actualFilter;
  let actualUpdate;
  Member.findOneAndUpdate = (filter, update) => {
    actualFilter = filter;
    actualUpdate = update;
    return fakeQuery({
      ...ownMember,
      status: 'inactive',
      weeklyContributionAmountPaise: 7500,
    });
  };

  const response = await request('/api/members/MEM-001', {
    method: 'PATCH',
    body: { status: 'Inactive', weeklyContributionAmount: 75 },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.status, 'Inactive');
  assert.equal(body.data.weeklyContributionAmount, 75);
  assert.equal(actualFilter.groupId.toString(), groupId.toString());
  assert.deepEqual(actualUpdate.$set, {
    status: 'inactive',
    weeklyContributionAmountPaise: 7500,
  });
});

test('member statement returns scoped contribution, loan, and repayment history', async () => {
  const loanId = new mongoose.Types.ObjectId();
  const repaymentId = new mongoose.Types.ObjectId();
  const filters = [];
  const contribution = {
    _id: new mongoose.Types.ObjectId(),
    contributionCode: 'CNT-2025-001',
    amountPaise: 10000,
    contributionDate: new Date('2025-02-01T00:00:00.000Z'),
    paymentMethod: 'Cash',
    notes: 'Weekly savings',
    recordedBy: { name: 'Group Leader' },
  };
  const loan = {
    _id: loanId,
    loanCode: 'LN-2025-001',
    transactionCode: 'TXN-LN-2025-001',
    principalAmountPaise: 20000,
    term: { durationMonths: 2, emiFrequency: 'Monthly' },
    issueDate: new Date('2025-02-02T00:00:00.000Z'),
    dueDate: new Date('2025-04-02T00:00:00.000Z'),
    purpose: 'School fees',
    disbursedBy: { name: 'Group Leader' },
  };
  const repayment = {
    _id: repaymentId,
    repaymentCode: 'REP-2025-001',
    loanId: { _id: loanId, loanCode: 'LN-2025-001' },
    amountPaise: 5000,
    repaymentDate: new Date('2025-03-02T00:00:00.000Z'),
    paymentMethod: 'UPI',
    notes: 'First installment',
    recordedBy: { name: 'Group Leader' },
  };

  Member.findOne = () => fakeQuery(ownMember);
  Contribution.find = (filter) => {
    filters.push(filter);
    return fakeQuery([contribution]);
  };
  Loan.find = (filter) => {
    filters.push(filter);
    return fakeQuery([loan]);
  };
  Repayment.find = (filter) => {
    filters.push(filter);
    return fakeQuery([repayment]);
  };
  Correction.find = (filter) => {
    filters.push(filter);
    return fakeQuery([]);
  };

  const response = await request('/api/members/MEM-001/statement', { user: memberUser });
  const body = await response.json();
  const statement = body.data;

  assert.equal(response.status, 200);
  assert.equal(statement.member.id, 'MEM-001');
  assert.equal(statement.contributions[0].amount, 100);
  assert.equal(statement.loans[0].outstanding, 150);
  assert.equal(statement.repayments[0].amount, 50);
  assert.equal(statement.summary.totalSavings, 100);
  assert.equal(statement.summary.totalOutstandingLoan, 150);
  assert.equal(statement.ledger.length, 3);
  assert.equal(filters.length, 4);
  assert.ok(filters.slice(0, 3).every((filter) =>
    filter.groupId.toString() === groupId.toString() &&
    filter.memberId.toString() === ownMemberId.toString()
  ));
  assert.equal(filters[3].groupId.toString(), groupId.toString());
  assert.equal(filters[3].$or.length, 3);
});

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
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
]);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api', csrfProtection);
app.use('/api/contributions', contributionRoutes);
app.use(notFound);
app.use(errorHandler);

let mongoServer;
let server;
let baseUrl;
let admin;
let group;
let member;
let passwordHash;

function signedCookieFor(user) {
  const token = jwt.sign(
    { sub: user._id.toString() },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: config.jwtExpirySeconds }
  );
  return `${config.authCookieName}=${token}`;
}

async function postContribution({
  idempotencyKey = randomUUID(),
  payload = {
    memberId: 'MEM-001',
    amount: 125.5,
    date: '2026-12-13',
    paymentMethod: 'UPI',
    notes: 'Isolated idempotency test',
  },
  user = admin,
} = {}) {
  const headers = {
    origin: config.clientOrigins[0],
    cookie: signedCookieFor(user),
    'content-type': 'application/json',
  };
  if (idempotencyKey !== null) headers['Idempotency-Key'] = idempotencyKey;
  return fetch(`${baseUrl}/api/contributions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

async function createAdmin({ groupId, email = `${randomUUID()}@example.test` }) {
  const adminUser = await User.create({
    name: 'Isolated Test Admin',
    email,
    passwordHash,
    role: 'admin',
    groupId,
    isActive: true,
  });
  return adminUser;
}

before(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
  });
  await mongoose.connect(mongoServer.getUri(), {
    dbName: 'shgconnect_contribution_idempotency_test',
    autoIndex: false,
  });
  await Promise.all([
    User.createIndexes(),
    Group.createIndexes(),
    Member.createIndexes(),
    Contribution.createIndexes(),
  ]);
  passwordHash = await bcrypt.hash('isolated-test-password', 4);

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await Promise.all([
    User.createIndexes(),
    Group.createIndexes(),
    Member.createIndexes(),
    Contribution.createIndexes(),
  ]);

  const groupId = new mongoose.Types.ObjectId();
  admin = await createAdmin({ groupId });
  group = await Group.create({
    _id: groupId,
    name: 'Isolated Idempotency Group',
    groupCode: `TEST-${randomUUID().slice(0, 8)}`,
    leaderId: admin._id,
    isActive: true,
  });
  member = await Member.create({
    memberCode: 'MEM-001',
    name: 'Isolated Test Member',
    phone: '0000000000',
    address: 'Isolated test data',
    joiningDate: new Date('2026-01-01T00:00:00.000Z'),
    groupId: group._id,
    status: 'active',
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

test('the first request creates one contribution and stores its canonical hash', async () => {
  const key = randomUUID();
  const response = await postContribution({ idempotencyKey: key });
  const body = await response.json();
  const stored = await Contribution.findOne({ groupId: group._id }).lean();

  assert.equal(response.status, 201);
  assert.equal(body.data.memberId, member.memberCode);
  assert.equal(body.data.amount, 125.5);
  assert.equal(stored.idempotencyKey, key);
  assert.match(stored.requestHash, /^[a-f\d]{64}$/);
  assert.equal(await Contribution.countDocuments({ groupId: group._id }), 1);
});

test('the same key and payload return the original contribution', async () => {
  const key = randomUUID();
  const first = await postContribution({ idempotencyKey: key });
  const firstBody = await first.json();
  const replay = await postContribution({ idempotencyKey: key });
  const replayBody = await replay.json();

  assert.equal(first.status, 201);
  assert.equal(replay.status, 201);
  assert.equal(replay.headers.get('idempotency-replayed'), 'true');
  assert.equal(replayBody.data._id, firstBody.data._id);
  assert.equal(await Contribution.countDocuments({ groupId: group._id }), 1);
});

test('reusing a key with a different payload returns 409 without a second record', async () => {
  const key = randomUUID();
  await postContribution({ idempotencyKey: key });
  const response = await postContribution({
    idempotencyKey: key,
    payload: {
      memberId: 'MEM-001',
      amount: 126,
      date: '2026-12-13',
      paymentMethod: 'UPI',
      notes: 'Different payload',
    },
  });

  assert.equal(response.status, 409);
  assert.equal(await Contribution.countDocuments({ groupId: group._id }), 1);
});

test('simultaneous requests with the same key create exactly one contribution', async () => {
  const key = randomUUID();
  const responses = await Promise.all([
    postContribution({ idempotencyKey: key }),
    postContribution({ idempotencyKey: key }),
  ]);
  const bodies = await Promise.all(responses.map((response) => response.json()));

  assert.deepEqual(responses.map((response) => response.status), [201, 201]);
  assert.equal(bodies[0].data._id, bodies[1].data._id);
  assert.equal(
    responses.filter(
      (response) => response.headers.get('idempotency-replayed') === 'true'
    ).length,
    1
  );
  assert.equal(await Contribution.countDocuments({ groupId: group._id }), 1);
});

test('different keys create separate contributions', async () => {
  const first = await postContribution({ idempotencyKey: randomUUID() });
  const second = await postContribution({ idempotencyKey: randomUUID() });
  const firstBody = await first.json();
  const secondBody = await second.json();

  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.notEqual(firstBody.data.contributionCode, secondBody.data.contributionCode);
  assert.equal(await Contribution.countDocuments({ groupId: group._id }), 2);
});

test('the same key is isolated by authenticated admin context', async () => {
  const otherAdmin = await createAdmin({ groupId: group._id });
  const key = randomUUID();
  const first = await postContribution({ idempotencyKey: key });
  const second = await postContribution({ idempotencyKey: key, user: otherAdmin });

  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(await Contribution.countDocuments({ groupId: group._id }), 2);
  assert.equal(
    await Contribution.countDocuments({
      groupId: group._id,
      recordedBy: admin._id,
      idempotencyKey: key,
    }),
    1
  );
  assert.equal(
    await Contribution.countDocuments({
      groupId: group._id,
      recordedBy: otherAdmin._id,
      idempotencyKey: key,
    }),
    1
  );
});

test('missing or malformed idempotency keys are rejected without writes', async () => {
  const missing = await postContribution({ idempotencyKey: null });
  const malformed = await postContribution({ idempotencyKey: 'not-a-uuid' });

  assert.equal(missing.status, 400);
  assert.equal(malformed.status, 400);
  assert.equal(await Contribution.countDocuments({ groupId: group._id }), 0);
});

test('MongoDB enforces the named unique partial compound index', async () => {
  const index = (await Contribution.collection.indexes()).find(
    ({ name }) => name === 'contribution_idempotency_group_user_unique'
  );

  assert.deepEqual(index?.key, {
    groupId: 1,
    recordedBy: 1,
    idempotencyKey: 1,
  });
  assert.equal(index?.unique, true);
  assert.deepEqual(index?.partialFilterExpression, {
    idempotencyKey: { $type: 'string' },
  });
});

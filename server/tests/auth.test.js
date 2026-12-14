import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
process.env.NODE_ENV = 'production';

const [{ config }, { default: authRoutes }, { authenticate }, { requireAdmin, requireMember }, { csrfProtection }, { errorHandler }, { default: User }] =
  await Promise.all([
    import('../config/env.js'),
    import('../routes/auth.routes.js'),
    import('../middleware/authenticate.js'),
    import('../middleware/authorize.js'),
    import('../middleware/csrfProtection.js'),
    import('../middleware/errorHandler.js'),
    import('../models/User.js'),
  ]);

const adminPassword = randomBytes(32).toString('base64url');
const memberPassword = randomBytes(32).toString('base64url');
const admin = {
  _id: new mongoose.Types.ObjectId(),
  name: 'Test Admin',
  email: 'admin-auth-test@example.test',
  phone: '+91 90000 10001',
  role: 'admin',
  groupId: new mongoose.Types.ObjectId(),
  memberId: null,
  isActive: true,
  passwordHash: await bcrypt.hash(adminPassword, 4),
};
const member = {
  _id: new mongoose.Types.ObjectId(),
  name: 'Test Member',
  email: 'member-auth-test@example.test',
  phone: '+91 90000 10002',
  role: 'member',
  groupId: admin.groupId,
  memberId: new mongoose.Types.ObjectId(),
  isActive: true,
  passwordHash: await bcrypt.hash(memberPassword, 4),
};
const users = [admin, member];
const originalFindOne = User.findOne;
const originalFindById = User.findById;

User.findOne = (filter) => ({
  select: async (projection) => {
    assert.equal(projection, '+passwordHash');
    const [field, value] = Object.entries(filter)[0];
    return users.find((user) => {
      if (field === 'email') return user.email === value;
      if (field === 'phoneNormalized') {
        return user.phone.replace(/\D/g, '').slice(-10) === value;
      }
      return false;
    }) || null;
  },
});
User.findById = async (id) =>
  users.find((user) => user._id.toString() === id.toString()) || null;

const testApp = express();
testApp.use(express.json());
testApp.use(cookieParser());
testApp.use('/api', csrfProtection);
testApp.use('/api/auth', authRoutes);
testApp.get('/test/admin-only', authenticate, requireAdmin, (_request, response) => {
  response.json({ access: 'admin' });
});
testApp.get('/test/member-only', authenticate, requireMember, (_request, response) => {
  response.json({ access: 'member' });
});
testApp.use(errorHandler);

let server;
let baseUrl;

before(async () => {
  server = testApp.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  User.findOne = originalFindOne;
  User.findById = originalFindById;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function request(path, { method = 'GET', body, cookie, origin } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  if (origin !== false) headers.origin = origin || config.clientOrigins[0];

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function login(identifier, password, role) {
  return request('/api/auth/login', {
    method: 'POST',
    body: { identifier, password, role },
  });
}

function cookieFrom(response) {
  const setCookie = response.headers.get('set-cookie');
  assert.ok(setCookie, 'login should set an authentication cookie');
  return setCookie.split(';', 1)[0];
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

test('admin login derives role from the database and omits password hash', async () => {
  const response = await request('/api/auth/login', {
    method: 'POST',
    body: { email: admin.email, password: adminPassword },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.user.role, 'admin');
  assert.equal(body.user.groupId, admin.groupId.toString());
  assert.equal(Object.hasOwn(body.user, 'passwordHash'), false);

  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=None/i);
  assert.match(cookie, /Path=\//i);
  assert.doesNotMatch(cookie, /passwordHash/i);
});

test('created member account can log in by phone despite a supplied admin role', async () => {
  const response = await request('/api/auth/login', {
    method: 'POST',
    body: { phone: '+91 90000 10002', password: memberPassword, role: 'admin' },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.user.role, 'member');
  assert.equal(body.user.memberId, member.memberId.toString());
});

test('production authentication cookies are Secure', async () => {
  const response = await login(admin.email, adminPassword);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /;\s*Secure(?:;|$)/i);
  assert.match(response.headers.get('set-cookie'), /SameSite=None/i);
});

test('invalid member password and unknown account return the same generic response', async () => {
  const wrongPassword = await login(member.email, randomBytes(24).toString('hex'));
  const unknownAccount = await login('missing-auth-test@example.test', randomBytes(24).toString('hex'));
  const wrongBody = await wrongPassword.json();
  const unknownBody = await unknownAccount.json();

  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownAccount.status, 401);
  assert.equal(wrongBody.message, unknownBody.message);
});

test('invalid email identifiers are rejected before credential lookup', async () => {
  const response = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'not-an-email', password: adminPassword },
  });
  assert.equal(response.status, 400);
});

test('missing login identifier is rejected', async () => {
  const missingIdentifier = await request('/api/auth/login', {
    method: 'POST',
    body: { password: adminPassword },
  });

  assert.equal(missingIdentifier.status, 400);
});

test('inactive account cannot log in', async () => {
  member.isActive = false;
  const response = await login(member.email, memberPassword);
  const body = await response.json();
  member.isActive = true;

  assert.equal(response.status, 401);
  assert.equal(body.message, 'Invalid email/phone or password.');
});

test('me rejects missing, invalid, and expired cookies', async () => {
  const missing = await request('/api/auth/me');
  const invalid = await request('/api/auth/me', {
    cookie: `${config.authCookieName}=not-a-jwt`,
  });
  const expiredToken = jwt.sign(
    { sub: admin._id.toString(), exp: Math.floor(Date.now() / 1000) - 1 },
    config.jwtSecret,
    { algorithm: 'HS256' }
  );
  const expired = await request('/api/auth/me', {
    cookie: `${config.authCookieName}=${expiredToken}`,
  });

  assert.equal(missing.status, 401);
  assert.equal(invalid.status, 401);
  assert.equal(expired.status, 401);
});

test('me returns the authenticated user without password hash', async () => {
  const loginResponse = await login(admin.email, adminPassword);
  const cookie = cookieFrom(loginResponse);
  const response = await request('/api/auth/me', { cookie });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.user.id, admin._id.toString());
  assert.equal(body.user.role, 'admin');
  assert.equal(Object.hasOwn(body.user, 'passwordHash'), false);
});

test('member session stays bound to its own account and is rechecked for active status', async () => {
  const cookie = cookieFrom(await login(member.email, memberPassword));
  const response = await request(
    `/api/auth/me?memberId=${admin._id.toString()}`,
    { cookie }
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.user.id, member._id.toString());
  assert.equal(body.user.memberId, member.memberId.toString());
  assert.equal(body.user.groupId, member.groupId.toString());

  member.isActive = false;
  const inactiveSession = await request('/api/auth/me', { cookie });
  member.isActive = true;
  assert.equal(inactiveSession.status, 401);
});

test('logout clears the authentication cookie', async () => {
  const response = await request('/api/auth/logout', { method: 'POST' });
  const body = await response.json();
  const setCookie = response.headers.get('set-cookie');

  assert.equal(response.status, 200);
  assert.equal(body.status, 'success');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=None/i);
  assert.match(setCookie, /Expires=Thu, 01 Jan 1970/i);
});

test('admin and member role middleware protects routes', async () => {
  const adminCookie = signedCookieFor(admin);
  const memberCookie = signedCookieFor(member);

  const adminAllowed = await request('/test/admin-only', { cookie: adminCookie });
  const adminDenied = await request('/test/admin-only', { cookie: memberCookie });
  const memberAllowed = await request('/test/member-only', { cookie: memberCookie });
  const memberDenied = await request('/test/member-only', { cookie: adminCookie });

  assert.equal(adminAllowed.status, 200);
  assert.equal(adminDenied.status, 403);
  assert.equal(memberAllowed.status, 200);
  assert.equal(memberDenied.status, 403);
});

test('state-changing auth requests reject missing or untrusted origins', async () => {
  const missingOrigin = await request('/api/auth/logout', {
    method: 'POST',
    origin: false,
  });
  const untrustedOrigin = await request('/api/auth/logout', {
    method: 'POST',
    origin: 'https://untrusted.example',
  });

  assert.equal(missingOrigin.status, 403);
  assert.equal(untrustedOrigin.status, 403);
});

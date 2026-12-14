import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/shgconnect_health_test';
process.env.CLIENT_ORIGIN = 'http://127.0.0.1:5173';
process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';

const { getHealth } = await import('../controllers/health.controller.js');
const { formatConnectionDiagnostic } = await import('../config/db.js');
const serverPath = fileURLToPath(new URL('../server.js', import.meta.url));
const serverDirectory = fileURLToPath(new URL('..', import.meta.url));

test('health reports unavailable while MongoDB is disconnected', () => {
  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  getHealth({}, response);

  assert.equal(response.statusCode, 503);
  assert.equal(response.body.status, 'unavailable');
  assert.equal(response.body.database.connected, false);
});

test('database diagnostics identify TLS failures without exposing error messages', () => {
  const cause = new Error('sensitive connection details');
  cause.code = 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR';
  const error = new Error('connection string must not appear in logs');
  error.name = 'MongooseServerSelectionError';
  error.reason = { servers: new Map([['atlas-node', { error: cause }]]) };

  const diagnostic = formatConnectionDiagnostic(error);

  assert.match(diagnostic, /TLS handshake/i);
  assert.match(diagnostic, /ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR/);
  assert.doesNotMatch(diagnostic, /sensitive connection details|connection string/i);
});

test('API startup exits without listening when initial MongoDB connection fails', () => {
  const result = spawnSync(process.execPath, [serverPath], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      MONGODB_URI: 'mongodb://127.0.0.1:1/shgconnect_startup_test',
      CLIENT_ORIGIN: 'http://127.0.0.1:5173',
      JWT_SECRET: randomBytes(48).toString('hex'),
      NODE_ENV: 'test',
      PORT: '54321',
    },
    encoding: 'utf8',
    timeout: 15000,
  });

  const output = `${result.stdout || ''}\n${result.stderr || ''}`;
  assert.ifError(result.error);
  assert.equal(result.status, 1, output);
  assert.match(output, /API startup aborted/i);
  assert.doesNotMatch(output, /API listening on port/i);
});

import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(serverDirectory, '../.env') });

const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const mongoUri = process.env.MONGODB_URI?.trim();
if (!mongoUri) {
  throw new Error('MONGODB_URI is required. Set it in server/.env.');
}

const configuredClientOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (configuredClientOrigins.length === 0) {
  throw new Error('CLIENT_ORIGIN is required. Set it in server/.env.');
}

const environment = process.env.NODE_ENV || 'development';
const clientOrigins = environment === 'development'
  ? Array.from(new Set([
      ...configuredClientOrigins,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]))
  : configuredClientOrigins;

const jwtSecret = process.env.JWT_SECRET?.trim();
if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in server/.env.');
}

const jwtExpirySeconds = Number(process.env.JWT_EXPIRES_IN_SECONDS || 86400);
if (!Number.isSafeInteger(jwtExpirySeconds) || jwtExpirySeconds < 1) {
  throw new Error('JWT_EXPIRES_IN_SECONDS must be a positive integer.');
}

const authCookieName = process.env.AUTH_COOKIE_NAME || 'shgconnect_token';
if (!/^[A-Za-z0-9_-]+$/.test(authCookieName)) {
  throw new Error('AUTH_COOKIE_NAME contains unsupported characters.');
}

export const config = {
  environment: process.env.NODE_ENV || 'development',
  port,
  mongoUri,
  clientOrigins,
  jwtSecret,
  jwtExpirySeconds,
  authCookieName,
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || null,
};

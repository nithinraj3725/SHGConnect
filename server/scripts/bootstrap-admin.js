import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { emitKeypressEvents } from 'node:readline';
import { stdin, stdout } from 'node:process';
import { connectDB } from '../config/db.js';
import { Group, User } from '../models/index.js';
import { normalizePhone } from '../utils/phone.js';

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function readPasswordFromTerminal() {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD is required when no interactive terminal is available.');
  }

  emitKeypressEvents(stdin);
  const wasRaw = stdin.isRaw;
  stdin.setRawMode(true);
  stdin.resume();
  stdout.write('Admin password (input hidden): ');

  return new Promise((resolve, reject) => {
    let password = '';

    function finish(error) {
      stdin.off('keypress', onKeypress);
      stdin.setRawMode(wasRaw);
      stdin.pause();
      stdout.write('\n');
      if (error) reject(error);
      else resolve(password);
    }

    function onKeypress(text, key = {}) {
      if (key.ctrl && key.name === 'c') {
        finish(new Error('Password input cancelled.'));
      } else if (key.name === 'return' || key.name === 'enter') {
        finish();
      } else if (key.name === 'backspace' || key.name === 'delete') {
        password = password.slice(0, -1);
      } else if (text && !key.ctrl && !key.meta) {
        password += text;
      }
    }

    stdin.on('keypress', onKeypress);
  });
}

async function bootstrapAdmin() {
  const name = requiredEnvironmentValue('BOOTSTRAP_ADMIN_NAME');
  const email = requiredEnvironmentValue('BOOTSTRAP_ADMIN_EMAIL').toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? await readPasswordFromTerminal();
  const groupName = requiredEnvironmentValue('BOOTSTRAP_GROUP_NAME');
  const groupCode = requiredEnvironmentValue('BOOTSTRAP_GROUP_CODE').toUpperCase();
  const phone = process.env.BOOTSTRAP_ADMIN_PHONE?.trim() || undefined;

  if (!password) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD cannot be empty.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL must be a valid email address.');
  }
  if (Buffer.byteLength(password, 'utf8') < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be between 12 and 72 bytes.');
  }
  if (phone && normalizePhone(phone).length !== 10) {
    throw new Error('BOOTSTRAP_ADMIN_PHONE must contain a valid 10-digit phone number.');
  }

  await connectDB();

  const existingAdmin = await User.exists({ role: 'admin' });
  const existingAccount = await User.exists({
    $or: [
      { email },
      ...(phone ? [{ phoneNormalized: normalizePhone(phone) }] : []),
    ],
  });
  const existingGroup = await Group.exists({ groupCode });

  if (existingAdmin || existingAccount || existingGroup) {
    throw new Error('An initial admin account or group already exists; bootstrap refused.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const userId = new mongoose.Types.ObjectId();
  const groupId = new mongoose.Types.ObjectId();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const group = new Group({
        _id: groupId,
        name: groupName,
        groupCode,
        leaderId: userId,
      });
      const admin = new User({
        _id: userId,
        name,
        email,
        phone,
        passwordHash,
        role: 'admin',
        groupId,
        isActive: true,
      });

      await group.save({ session });
      await admin.save({ session });
    });
  } finally {
    await session.endSession();
  }
}

function getSafeErrorMessage(error) {
  if (error?.code === 11000) {
    return 'A unique account or group value already exists.';
  }
  if (error?.name === 'ValidationError') {
    return 'Model validation failed; check the supplied bootstrap values.';
  }
  if (
    error instanceof Error &&
    (error.message.startsWith('Missing required environment variable: BOOTSTRAP_') ||
      error.message.startsWith('BOOTSTRAP_') ||
      error.message === 'An initial admin account or group already exists; bootstrap refused.')
  ) {
    return error.message;
  }
  return `Operation failed (${error?.name || 'unknown error'}).`;
}

try {
  await bootstrapAdmin();
  console.info('[bootstrap] Initial group and admin account created.');
} catch (error) {
  console.error(`[bootstrap] ${getSafeErrorMessage(error)} No credential values were logged.`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

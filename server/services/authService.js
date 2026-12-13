import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const dummyPasswordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);

export function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email || null,
    phone: user.phone || null,
    role: user.role,
    groupId: user.groupId.toString(),
    memberId: user.memberId ? user.memberId.toString() : null,
    isActive: user.isActive,
  };
}

export async function authenticateCredentials({ lookup, password }) {
  const user = await User.findOne(lookup).select('+passwordHash');
  const candidateHash = user?.passwordHash || dummyPasswordHash;
  const passwordMatches = await bcrypt.compare(password, candidateHash);

  if (!user || !user.isActive || !passwordMatches) {
    throw new AppError(401, 'Invalid email/phone or password.');
  }

  const token = jwt.sign(
    { sub: user._id.toString() },
    config.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: config.jwtExpirySeconds,
    }
  );

  return { token, user: toPublicUser(user) };
}

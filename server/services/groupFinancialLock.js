import { Group } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export async function acquireGroupFinancialLock(groupId, session) {
  const result = await Group.updateOne(
    { _id: groupId, isActive: true },
    { $inc: { loanDisbursementLockVersion: 1 } },
    { session }
  );
  if (result.matchedCount === 1) return;

  const group = await Group.findById(groupId).session(session).select('isActive').lean();
  if (!group) throw new AppError(404, 'Group not found.');
  throw new AppError(409, 'The group is inactive.');
}

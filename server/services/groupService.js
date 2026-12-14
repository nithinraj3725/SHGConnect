import { Group } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export async function updateGroupRegistrationCode({ groupId, registrationCode }) {
  try {
    const group = await Group.findOneAndUpdate(
      { _id: groupId },
      { $set: { groupCode: registrationCode } },
      { returnDocument: 'after', runValidators: true }
    ).select('_id name groupCode').lean();
    if (!group) {
      throw new AppError(404, 'Group not found.');
    }
    return {
      id: group._id.toString(),
      name: group.name,
      groupCode: group.groupCode,
    };
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(409, 'That registration code is already assigned to another group.');
    }
    throw error;
  }
}

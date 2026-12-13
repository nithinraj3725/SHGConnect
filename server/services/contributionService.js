import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { Contribution, Group, Member } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

const CONTRIBUTION_CODE_ATTEMPTS = 5;

function idString(value) {
  if (value && typeof value === 'object' && value._id) {
    return String(value._id);
  }
  return value == null ? null : String(value);
}

function dateOnly(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

function publicContribution(contribution) {
  const member =
    contribution.memberId && typeof contribution.memberId === 'object'
      ? contribution.memberId
      : null;
  const recorder =
    contribution.recordedBy && typeof contribution.recordedBy === 'object'
      ? contribution.recordedBy
      : null;
  const contributionCode = contribution.contributionCode || idString(contribution._id);
  const notes = contribution.notes || '';
  const date = dateOnly(contribution.contributionDate);

  return {
    id: contributionCode,
    _id: idString(contribution._id),
    contributionCode,
    memberId: member?.memberCode || idString(contribution.memberId),
    memberName: member?.name || null,
    amount: contribution.amountPaise / 100,
    date,
    contributionDate: date,
    paymentMethod: contribution.paymentMethod,
    recordedBy: recorder?.name || idString(contribution.recordedBy),
    status: 'Completed',
    remarks: notes,
    notes: notes || null,
    createdAt: contribution.createdAt || null,
  };
}

function memberFilter(groupId, identifier) {
  const filter = { groupId };
  if (/^[a-f\d]{24}$/i.test(identifier)) {
    filter._id = identifier;
  } else {
    filter.memberCode = identifier.toUpperCase();
  }
  return filter;
}

function contributionFilter(groupId, identifier) {
  const filter = { groupId };
  if (/^[a-f\d]{24}$/i.test(identifier)) {
    filter._id = identifier;
  } else {
    filter.contributionCode = identifier.toUpperCase();
  }
  return filter;
}

async function assertActiveGroup(groupId) {
  if (!groupId) {
    throw new AppError(403, 'Admin account is not associated with a group.');
  }

  const group = await Group.findById(groupId)
    .select('_id isActive')
    .lean();
  if (!group) {
    throw new AppError(404, 'Group not found.');
  }
  if (!group.isActive) {
    throw new AppError(409, 'The group is inactive.');
  }
}

async function findMember(groupId, identifier) {
  return Member.findOne(memberFilter(groupId, identifier))
    .select('_id memberCode name status')
    .lean();
}

async function nextContributionCode(groupId, year) {
  const existingCodes = await Contribution.distinct('contributionCode', { groupId });
  const prefix = `CNT-${year}-`;
  const highestSequence = existingCodes.reduce((highest, code) => {
    if (typeof code !== 'string' || !code.startsWith(prefix)) return highest;
    const sequence = Number(code.slice(prefix.length));
    return Number.isSafeInteger(sequence) ? Math.max(highest, sequence) : highest;
  }, 0);

  return `${prefix}${String(highestSequence + 1).padStart(3, '0')}`;
}

function isDuplicateContributionCode(error) {
  return error?.code === 11000 &&
    (Object.hasOwn(error.keyPattern || {}, 'contributionCode') ||
      String(error.message).includes('contribution_code_per_group_unique'));
}

function isDuplicateIdempotencyKey(error) {
  return error?.code === 11000 &&
    (Object.hasOwn(error.keyPattern || {}, 'idempotencyKey') ||
      String(error.message).includes('contribution_idempotency_group_user_unique'));
}

function hashContributionRequest({ groupId, recordedBy, contributionInput }) {
  const memberIdentifier = /^[a-f\d]{24}$/i.test(contributionInput.memberIdentifier)
    ? contributionInput.memberIdentifier.toLowerCase()
    : contributionInput.memberIdentifier.toUpperCase();
  const canonicalPayload = {
    groupId: idString(groupId),
    recordedBy: idString(recordedBy),
    memberIdentifier,
    amountPaise: contributionInput.amountPaise,
    contributionDate: contributionInput.contributionDate.toISOString(),
    paymentMethod: contributionInput.paymentMethod,
    notes: contributionInput.notes ?? null,
  };
  return createHash('sha256').update(JSON.stringify(canonicalPayload)).digest('hex');
}

async function findIdempotentContribution({ groupId, recordedBy, idempotencyKey }) {
  return Contribution.findOne({ groupId, recordedBy, idempotencyKey })
    .populate('memberId', 'memberCode name')
    .populate('recordedBy', 'name')
    .lean();
}

function replayExistingContribution(contribution, requestHash) {
  if (contribution.requestHash !== requestHash) {
    throw new AppError(
      409,
      'Idempotency-Key was already used with a different contribution payload.'
    );
  }
  return { contribution: publicContribution(contribution), replayed: true };
}

export async function createContribution({
  groupId,
  recordedBy,
  recordedByName,
  idempotencyKey,
  contributionInput,
}) {
  if (!groupId || !recordedBy) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }

  const requestHash = hashContributionRequest({
    groupId,
    recordedBy,
    contributionInput,
  });
  const priorContribution = await findIdempotentContribution({
    groupId,
    recordedBy,
    idempotencyKey,
  });
  if (priorContribution) {
    return replayExistingContribution(priorContribution, requestHash);
  }

  await assertActiveGroup(groupId);

  const member = await findMember(groupId, contributionInput.memberIdentifier);
  if (!member) {
    throw new AppError(404, 'Member not found in this group.');
  }
  if (member.status !== 'active') {
    throw new AppError(409, 'Contributions can only be recorded for active members.');
  }

  const year = contributionInput.contributionDate.getUTCFullYear();
  for (let attempt = 0; attempt < CONTRIBUTION_CODE_ATTEMPTS; attempt += 1) {
    const contributionCode = await nextContributionCode(groupId, year);
    try {
      const saved = await Contribution.create({
        contributionCode,
        memberId: member._id,
        groupId,
        amountPaise: contributionInput.amountPaise,
        contributionDate: contributionInput.contributionDate,
        paymentMethod: contributionInput.paymentMethod,
        ...(contributionInput.notes === undefined
          ? {}
          : { notes: contributionInput.notes }),
        idempotencyKey,
        requestHash,
        recordedBy,
      });
      const record = typeof saved.toObject === 'function' ? saved.toObject() : saved;
      return {
        contribution: publicContribution({
          ...record,
          memberId: member,
          recordedBy: { name: recordedByName },
        }),
        replayed: false,
      };
    } catch (error) {
      if (isDuplicateIdempotencyKey(error)) {
        const concurrentContribution = await findIdempotentContribution({
          groupId,
          recordedBy,
          idempotencyKey,
        });
        if (!concurrentContribution) throw error;
        return replayExistingContribution(concurrentContribution, requestHash);
      }
      if (!isDuplicateContributionCode(error)) throw error;
    }
  }

  throw new AppError(409, 'Could not generate a unique contribution code. Please retry.');
}

function emptyList(page, limit) {
  return {
    contributions: [],
    pagination: { page, limit, total: 0, totalPages: 0 },
  };
}

export async function listContributions({ groupId, filters }) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }

  const filter = { groupId };
  if (filters.memberIdentifier) {
    const member = await findMember(groupId, filters.memberIdentifier);
    if (!member) return emptyList(filters.page, filters.limit);
    filter.memberId = member._id;
  }
  if (filters.paymentMethod) filter.paymentMethod = filters.paymentMethod;
  if (filters.from || filters.to) {
    filter.contributionDate = {};
    if (filters.from) filter.contributionDate.$gte = filters.from;
    if (filters.to) {
      filter.contributionDate.$lt = new Date(filters.to.getTime() + 86400000);
    }
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Contribution.find(filter)
      .populate('memberId', 'memberCode name')
      .populate('recordedBy', 'name')
      .sort({ contributionDate: -1, _id: -1 })
      .skip(skip)
      .limit(filters.limit)
      .lean(),
    Contribution.countDocuments(filter),
  ]);

  return {
    contributions: records.map(publicContribution),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getContribution({ groupId, identifier }) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }

  const contribution = await Contribution.findOne(
    contributionFilter(groupId, identifier)
  )
    .populate('memberId', 'memberCode name')
    .populate('recordedBy', 'name')
    .lean();
  if (!contribution) {
    throw new AppError(404, 'Contribution not found.');
  }
  return publicContribution(contribution);
}

export async function getGroupSavingsTotalPaise(groupId) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }

  const normalizedGroupId =
    groupId instanceof mongoose.Types.ObjectId
      ? groupId
      : new mongoose.Types.ObjectId(String(groupId));
  const [result] = await Contribution.aggregate([
    { $match: { groupId: normalizedGroupId } },
    { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
  ]);
  return result?.totalPaise || 0;
}

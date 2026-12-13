import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import {
  Correction,
  Loan,
  Member,
  Repayment,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { acquireGroupFinancialLock } from './groupFinancialLock.js';
import { calculateLoanFinancials } from './financialCalculations.js';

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

function loanFilter(groupId, identifier) {
  return /^[a-f\d]{24}$/i.test(identifier)
    ? { groupId, _id: identifier }
    : { groupId, loanCode: identifier.toUpperCase() };
}

function repaymentFilter(groupId, identifier) {
  return /^[a-f\d]{24}$/i.test(identifier)
    ? { groupId, _id: identifier }
    : { groupId, repaymentCode: identifier.toUpperCase() };
}

function memberFilter(groupId, identifier) {
  return /^[a-f\d]{24}$/i.test(identifier)
    ? { groupId, _id: identifier }
    : { groupId, memberCode: identifier.toUpperCase() };
}

function publicRepayment(repayment) {
  const loan =
    repayment.loanId && typeof repayment.loanId === 'object'
      ? repayment.loanId
      : null;
  const member =
    repayment.memberId && typeof repayment.memberId === 'object'
      ? repayment.memberId
      : null;
  const recorder =
    repayment.recordedBy && typeof repayment.recordedBy === 'object'
      ? repayment.recordedBy
      : null;
  const repaymentCode = repayment.repaymentCode || idString(repayment._id);
  const date = dateOnly(repayment.repaymentDate);
  const notes = repayment.notes || '';

  return {
    id: repaymentCode,
    _id: idString(repayment._id),
    repaymentCode,
    loanId: loan?.loanCode || idString(repayment.loanId),
    memberId: member?.memberCode || idString(repayment.memberId),
    memberName: member?.name || null,
    amount: repayment.amountPaise / 100,
    date,
    repaymentDate: date,
    paymentMethod: repayment.paymentMethod,
    recordedBy: recorder?.name || idString(repayment.recordedBy),
    status: 'Completed',
    remarks: notes,
    notes: notes || null,
    createdAt: repayment.createdAt || null,
  };
}

function hashRepaymentRequest({ groupId, recordedBy, repaymentInput }) {
  const loanIdentifier = /^[a-f\d]{24}$/i.test(repaymentInput.loanIdentifier)
    ? repaymentInput.loanIdentifier.toLowerCase()
    : repaymentInput.loanIdentifier.toUpperCase();
  const canonicalPayload = {
    groupId: idString(groupId),
    recordedBy: idString(recordedBy),
    loanIdentifier,
    amountPaise: repaymentInput.amountPaise,
    repaymentDate: repaymentInput.repaymentDate.toISOString(),
    paymentMethod: repaymentInput.paymentMethod,
    notes: repaymentInput.notes ?? null,
  };
  return createHash('sha256')
    .update(JSON.stringify(canonicalPayload))
    .digest('hex');
}

function isDuplicateIdempotencyKey(error) {
  return error?.code === 11000 &&
    (Object.hasOwn(error.keyPattern || {}, 'idempotencyKey') ||
      String(error.message).includes('repayment_idempotency_group_user_unique'));
}

function withSession(query, session) {
  return session ? query.session(session) : query;
}

async function findIdempotentRepayment({
  groupId,
  recordedBy,
  idempotencyKey,
  session,
}) {
  let query = Repayment.findOne({ groupId, recordedBy, idempotencyKey })
    .populate('loanId', 'loanCode')
    .populate('memberId', 'memberCode name')
    .populate('recordedBy', 'name');
  query = withSession(query, session);
  return query.lean();
}

function replayExistingRepayment(repayment, hash) {
  if (repayment.requestHash !== hash) {
    throw new AppError(
      409,
      'Idempotency-Key was already used with a different repayment payload.'
    );
  }
  return { repayment: publicRepayment(repayment), replayed: true };
}

async function getLoanBalance({ loan, groupId, session }) {
  const repayments = await withSession(
    Repayment.find({ groupId, loanId: loan._id }),
    session
  ).lean();
  const repaymentIds = repayments.map((repayment) => repayment._id);
  const correctionConditions = [
    { transactionType: 'loan', referenceId: loan._id },
  ];
  if (repaymentIds.length > 0) {
    correctionConditions.push({
      transactionType: 'repayment',
      referenceId: { $in: repaymentIds },
    });
  }
  const corrections = await withSession(
    Correction.find({ groupId, $or: correctionConditions }),
    session
  ).lean();
  return {
    repayments,
    corrections,
    financials: calculateLoanFinancials(loan, repayments, corrections),
  };
}

async function nextRepaymentCode(groupId, year, session) {
  const repayments = await withSession(
    Repayment.find({ groupId }).select('repaymentCode'),
    session
  ).lean();
  const prefix = `REP-${year}-`;
  const highestSequence = repayments.reduce((highest, repayment) => {
    const code = repayment.repaymentCode;
    if (typeof code !== 'string' || !code.startsWith(prefix)) return highest;
    const sequence = Number(code.slice(prefix.length));
    return Number.isSafeInteger(sequence) ? Math.max(highest, sequence) : highest;
  }, 0);
  return `${prefix}${String(highestSequence + 1).padStart(3, '0')}`;
}

function resolveViewerScope(user) {
  if (!user?.groupId) {
    throw new AppError(403, 'Authenticated user is not associated with a group.');
  }
  if (user.role === 'admin') return { groupId: user.groupId };
  if (user.role === 'member' && user.memberId) {
    return { groupId: user.groupId, memberId: user.memberId };
  }
  throw new AppError(403, 'You do not have permission to access this resource.');
}

function emptyList(page, limit) {
  return {
    repayments: [],
    pagination: { page, limit, total: 0, totalPages: 0 },
  };
}

async function listRepaymentRecords({ filter, page, limit }) {
  const skip = (page - 1) * limit;
  const [records, total] = await Promise.all([
    Repayment.find(filter)
      .populate('loanId', 'loanCode')
      .populate('memberId', 'memberCode name')
      .populate('recordedBy', 'name')
      .sort({ repaymentDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Repayment.countDocuments(filter),
  ]);
  return {
    repayments: records.map(publicRepayment),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

function repaymentListFilter(scope, filters, memberId, loanId) {
  const filter = { groupId: scope.groupId };
  if (scope.memberId || memberId) filter.memberId = scope.memberId || memberId;
  if (loanId) filter.loanId = loanId;
  if (filters.paymentMethod) filter.paymentMethod = filters.paymentMethod;
  if (filters.from || filters.to) {
    filter.repaymentDate = {};
    if (filters.from) filter.repaymentDate.$gte = filters.from;
    if (filters.to) {
      filter.repaymentDate.$lt = new Date(filters.to.getTime() + 86400000);
    }
  }
  return filter;
}

async function findOptionalMember(groupId, identifier) {
  return Member.findOne(memberFilter(groupId, identifier)).select('_id').lean();
}

async function findOptionalLoan(groupId, identifier, memberId) {
  const filter = loanFilter(groupId, identifier);
  if (memberId) filter.memberId = memberId;
  return Loan.findOne(filter).select('_id').lean();
}

export async function createRepayment({
  groupId,
  recordedBy,
  recordedByName,
  idempotencyKey,
  repaymentInput,
}) {
  if (!groupId || !recordedBy) {
    throw new AppError(403, 'Admin account is not associated with a group.');
  }

  const hash = hashRepaymentRequest({ groupId, recordedBy, repaymentInput });
  const idempotencyScope = { groupId, recordedBy, idempotencyKey };
  const previous = await findIdempotentRepayment(idempotencyScope);
  if (previous) return replayExistingRepayment(previous, hash);

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(
      async () => {
        result = undefined;
        const existing = await findIdempotentRepayment({
          ...idempotencyScope,
          session,
        });
        if (existing) {
          result = replayExistingRepayment(existing, hash);
          return;
        }

        await acquireGroupFinancialLock(groupId, session);
        const loan = await Loan.findOne(
          loanFilter(groupId, repaymentInput.loanIdentifier)
        )
          .session(session)
          .lean();
        if (!loan) throw new AppError(404, 'Loan not found in this group.');
        if (loan.status === 'closed') {
          throw new AppError(409, 'Repayments cannot be recorded for a closed loan.');
        }

        const member = await Member.findOne({
          _id: loan.memberId,
          groupId,
        })
          .session(session)
          .select('_id memberCode name')
          .lean();
        if (!member) throw new AppError(404, 'Loan member not found in this group.');

        const { financials } = await getLoanBalance({
          loan,
          groupId,
          session,
        });
        if (financials.outstandingPaise <= 0) {
          throw new AppError(409, 'Loan has no outstanding principal.');
        }
        if (repaymentInput.amountPaise > financials.outstandingPaise) {
          throw new AppError(409, 'Repayment amount exceeds the outstanding principal.');
        }

        const repaymentCode = await nextRepaymentCode(
          groupId,
          repaymentInput.repaymentDate.getUTCFullYear(),
          session
        );
        const [created] = await Repayment.create(
          [
            {
              repaymentCode,
              loanId: loan._id,
              memberId: member._id,
              groupId,
              amountPaise: repaymentInput.amountPaise,
              repaymentDate: repaymentInput.repaymentDate,
              paymentMethod: repaymentInput.paymentMethod,
              ...(repaymentInput.notes === undefined
                ? {}
                : { notes: repaymentInput.notes }),
              idempotencyKey,
              requestHash: hash,
              recordedBy,
            },
          ],
          { session }
        );

        const remainingPaise =
          financials.outstandingPaise - repaymentInput.amountPaise;
        const updatedLoan = await Loan.updateOne(
          { _id: loan._id, groupId, status: loan.status },
          { $set: { status: remainingPaise === 0 ? 'closed' : 'active' } },
          { session }
        );
        if (updatedLoan.matchedCount !== 1) {
          throw new AppError(409, 'Loan status changed; retry the repayment.');
        }

        result = {
          repayment: publicRepayment({
            ...created.toObject(),
            loanId: { loanCode: loan.loanCode },
            memberId: member,
            recordedBy: { name: recordedByName },
          }),
          replayed: false,
        };
      },
      {
        readPreference: 'primary',
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
      }
    );
    return result;
  } catch (error) {
    if (isDuplicateIdempotencyKey(error)) {
      const concurrent = await findIdempotentRepayment(idempotencyScope);
      if (concurrent) return replayExistingRepayment(concurrent, hash);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function listRepayments({ user, filters }) {
  const scope = resolveViewerScope(user);
  let memberId;
  if (filters.memberIdentifier) {
    const member = await findOptionalMember(scope.groupId, filters.memberIdentifier);
    if (!member) return emptyList(filters.page, filters.limit);
    if (scope.memberId && idString(scope.memberId) !== idString(member._id)) {
      return emptyList(filters.page, filters.limit);
    }
    memberId = member._id;
  }

  let loanId;
  if (filters.loanIdentifier) {
    const loan = await findOptionalLoan(
      scope.groupId,
      filters.loanIdentifier,
      scope.memberId
    );
    if (!loan) return emptyList(filters.page, filters.limit);
    loanId = loan._id;
  }

  return listRepaymentRecords({
    filter: repaymentListFilter(scope, filters, memberId, loanId),
    page: filters.page,
    limit: filters.limit,
  });
}

export async function getRepayment({ user, identifier }) {
  const scope = resolveViewerScope(user);
  const filter = {
    ...repaymentFilter(scope.groupId, identifier),
    ...(scope.memberId ? { memberId: scope.memberId } : {}),
  };
  const repayment = await Repayment.findOne(filter)
    .populate('loanId', 'loanCode')
    .populate('memberId', 'memberCode name')
    .populate('recordedBy', 'name')
    .lean();
  if (!repayment) throw new AppError(404, 'Repayment not found.');
  return publicRepayment(repayment);
}

export async function listLoanRepayments({ user, identifier, filters }) {
  const scope = resolveViewerScope(user);
  const loan = await Loan.findOne(loanFilter(scope.groupId, identifier))
    .select('_id memberId')
    .lean();
  if (!loan || (scope.memberId && idString(loan.memberId) !== idString(scope.memberId))) {
    throw new AppError(404, 'Loan not found.');
  }

  return listRepaymentRecords({
    filter: { groupId: scope.groupId, loanId: loan._id },
    page: filters.page,
    limit: filters.limit,
  });
}

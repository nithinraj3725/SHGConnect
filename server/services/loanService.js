import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import {
  Contribution,
  Correction,
  Group,
  Loan,
  Member,
  Repayment,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { findMemberForUser } from './memberService.js';
import {
  calculateGroupFinancials,
  calculateLoanFinancials,
} from './financialCalculations.js';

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

function memberFilter(groupId, identifier) {
  return /^[a-f\d]{24}$/i.test(identifier)
    ? { groupId, _id: identifier }
    : { groupId, memberCode: identifier.toUpperCase() };
}

function loanFilter(groupId, identifier) {
  return /^[a-f\d]{24}$/i.test(identifier)
    ? { groupId, _id: identifier }
    : { groupId, loanCode: identifier.toUpperCase() };
}

function publicLoan(loan, financials) {
  const member =
    loan.memberId && typeof loan.memberId === 'object' ? loan.memberId : null;
  const disbursedBy =
    loan.disbursedBy && typeof loan.disbursedBy === 'object'
      ? loan.disbursedBy
      : null;
  const loanCode = loan.loanCode || idString(loan._id);
  const outstandingPaise =
    financials?.outstandingPaise ?? loan.principalAmountPaise;

  return {
    id: loanCode,
    _id: idString(loan._id),
    loanCode,
    txId: loan.transactionCode || idString(loan._id),
    transactionCode: loan.transactionCode || idString(loan._id),
    memberId: member?.memberCode || idString(loan.memberId),
    memberName: member?.name || null,
    principalAmount: loan.principalAmountPaise / 100,
    principalAdjusted:
      (financials?.principalPaise ?? loan.principalAmountPaise) / 100,
    repaid: (financials?.repaidPaise ?? 0) / 100,
    outstanding: outstandingPaise / 100,
    issueDate: dateOnly(loan.issueDate),
    dueDate: dateOnly(loan.dueDate),
    interestRate: loan.interestRate,
    durationMonths: loan.term.durationMonths,
    emiFrequency: loan.term.emiFrequency,
    purpose: loan.purpose,
    recordedBy: disbursedBy?.name || idString(loan.disbursedBy),
    paymentMethod: loan.paymentMethod || 'Bank Transfer',
    status: outstandingPaise > 0 ? 'Active' : 'Repaid',
    notes: loan.notes || null,
    createdAt: loan.createdAt || null,
  };
}

function requestHash({ groupId, disbursedBy, loanInput }) {
  const memberIdentifier = /^[a-f\d]{24}$/i.test(loanInput.memberIdentifier)
    ? loanInput.memberIdentifier.toLowerCase()
    : loanInput.memberIdentifier.toUpperCase();
  const canonicalPayload = {
    groupId: idString(groupId),
    disbursedBy: idString(disbursedBy),
    memberIdentifier,
    principalAmountPaise: loanInput.principalAmountPaise,
    issueDate: loanInput.issueDate.toISOString(),
    dueDate: loanInput.dueDate.toISOString(),
    interestRate: loanInput.interestRate,
    durationMonths: loanInput.durationMonths,
    emiFrequency: loanInput.emiFrequency,
    purpose: loanInput.purpose,
    paymentMethod: loanInput.paymentMethod,
    notes: loanInput.notes ?? null,
  };
  return createHash('sha256')
    .update(JSON.stringify(canonicalPayload))
    .digest('hex');
}

function isDuplicateIdempotencyKey(error) {
  return error?.code === 11000 &&
    (Object.hasOwn(error.keyPattern || {}, 'idempotencyKey') ||
      String(error.message).includes('loan_idempotency_group_user_unique'));
}

function withSession(query, session) {
  return session ? query.session(session) : query;
}

async function findIdempotentLoan({ groupId, disbursedBy, idempotencyKey, session }) {
  let query = Loan.findOne({ groupId, disbursedBy, idempotencyKey })
    .populate('memberId', 'memberCode name')
    .populate('disbursedBy', 'name');
  query = withSession(query, session);
  return query.lean();
}

async function loadGroupLedger(groupId, session) {
  const contributions = await withSession(
    Contribution.find({ groupId }),
    session
  ).lean();
  const loans = await withSession(Loan.find({ groupId }), session).lean();
  const repayments = await withSession(
    Repayment.find({ groupId }),
    session
  ).lean();
  const corrections = await withSession(
    Correction.find({ groupId }),
    session
  ).lean();
  return { contributions, loans, repayments, corrections };
}

async function loadLoanLedger({ groupId, loanIds, session }) {
  const repayments = await withSession(
    Repayment.find({ groupId, loanId: { $in: loanIds } }),
    session
  ).lean();
  const repaymentIds = repayments.map((repayment) => repayment._id);
  const correctionConditions = [
    { transactionType: 'loan', referenceId: { $in: loanIds } },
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
  return { repayments, corrections };
}

async function toPublicLoans(loans, session) {
  if (loans.length === 0) return [];
  const groupId = loans[0].groupId;
  const { repayments, corrections } = await loadLoanLedger({
    groupId,
    loanIds: loans.map((loan) => loan._id),
    session,
  });
  return loans.map((loan) =>
    publicLoan(
      loan,
      calculateLoanFinancials(loan, repayments, corrections)
    )
  );
}

async function publicIdempotentLoan(loan) {
  const [formatted] = await toPublicLoans([loan]);
  return formatted;
}

function nextCodeSequence(loans) {
  let highestSequence = 0;
  for (const loan of loans) {
    for (const code of [loan.loanCode, loan.transactionCode]) {
      const match =
        typeof code === 'string' &&
        (/^LN-\d{4}-(\d+)$/i.exec(code) || /^TXN-LN-(\d+)$/i.exec(code));
      if (match) {
        const sequence = Number(match[1]);
        if (Number.isSafeInteger(sequence)) {
          highestSequence = Math.max(highestSequence, sequence);
        }
      }
    }
  }
  return highestSequence + 1;
}

async function ensureGroupDisbursementLock(groupId, session) {
  // Conflicting same-group transactions retry after writing this shared field.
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

function formatReplay(existing, hash) {
  if (existing.requestHash !== hash) {
    throw new AppError(
      409,
      'Idempotency-Key was already used with a different loan payload.'
    );
  }
  return { loan: existing, replayed: true };
}

export async function createLoan({
  groupId,
  disbursedBy,
  disbursedByName,
  idempotencyKey,
  loanInput,
}) {
  if (!groupId || !disbursedBy) {
    throw new AppError(403, 'Admin account is not associated with a group.');
  }

  const hash = requestHash({ groupId, disbursedBy, loanInput });
  const idempotencyScope = { groupId, disbursedBy, idempotencyKey };
  const previous = await findIdempotentLoan(idempotencyScope);
  if (previous) {
    const replay = formatReplay(previous, hash);
    return {
      loan: await publicIdempotentLoan(replay.loan),
      replayed: true,
    };
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(
      async () => {
        result = undefined;
        const existing = await findIdempotentLoan({
          ...idempotencyScope,
          session,
        });
        if (existing) {
          const replay = formatReplay(existing, hash);
          result = {
            loan: await publicIdempotentLoanWithSession(replay.loan, session),
            replayed: true,
          };
          return;
        }

        await ensureGroupDisbursementLock(groupId, session);

        const member = await Member.findOne(
          memberFilter(groupId, loanInput.memberIdentifier)
        )
          .session(session)
          .select('_id memberCode name status')
          .lean();
        if (!member) {
          throw new AppError(404, 'Member not found in this group.');
        }
        if (member.status !== 'active') {
          throw new AppError(409, 'Loans can only be disbursed to active members.');
        }

        const ledger = await loadGroupLedger(groupId, session);
        const memberLoans = ledger.loans.filter(
          (loan) => idString(loan.memberId) === idString(member._id)
        );
        if (
          memberLoans.some(
            (loan) =>
              calculateLoanFinancials(
                loan,
                ledger.repayments,
                ledger.corrections
              ).outstandingPaise > 0
          )
        ) {
          throw new AppError(
            409,
            'Member has an outstanding loan and cannot receive another loan.'
          );
        }

        const groupFinancials = calculateGroupFinancials(ledger);
        if (loanInput.principalAmountPaise > groupFinancials.availablePoolPaise) {
          throw new AppError(409, 'Loan amount exceeds the available group fund.');
        }

        const sequence = nextCodeSequence(ledger.loans);
        const sequenceText = String(sequence).padStart(3, '0');
        const issueYear = loanInput.issueDate.getUTCFullYear();
        const [created] = await Loan.create(
          [
            {
              loanCode: `LN-${issueYear}-${sequenceText}`,
              transactionCode: `TXN-LN-${sequenceText}`,
              memberId: member._id,
              groupId,
              principalAmountPaise: loanInput.principalAmountPaise,
              interestRate: loanInput.interestRate,
              term: {
                durationMonths: loanInput.durationMonths,
                emiFrequency: loanInput.emiFrequency,
              },
              issueDate: loanInput.issueDate,
              dueDate: loanInput.dueDate,
              status: 'active',
              purpose: loanInput.purpose,
              ...(loanInput.notes === undefined
                ? {}
                : { notes: loanInput.notes }),
              paymentMethod: loanInput.paymentMethod,
              idempotencyKey,
              requestHash: hash,
              disbursedBy,
            },
          ],
          { session }
        );
        result = {
          loan: publicLoan(
            {
              ...created.toObject(),
              memberId: member,
              disbursedBy: { name: disbursedByName },
            },
            {
              principalPaise: loanInput.principalAmountPaise,
              repaidPaise: 0,
              outstandingPaise: loanInput.principalAmountPaise,
            }
          ),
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
      const concurrent = await findIdempotentLoan(idempotencyScope);
      if (concurrent) {
        const replay = formatReplay(concurrent, hash);
        return {
          loan: await publicIdempotentLoan(replay.loan),
          replayed: true,
        };
      }
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

async function publicIdempotentLoanWithSession(loan, session) {
  const [formatted] = await toPublicLoans([loan], session);
  return formatted;
}

function emptyList(page, limit) {
  return {
    loans: [],
    pagination: { page, limit, total: 0, totalPages: 0 },
  };
}

function loanListFilter(groupId, filters, memberId) {
  const filter = { groupId };
  if (memberId) filter.memberId = memberId;
  if (filters.status) filter.status = filters.status;
  if (filters.from || filters.to) {
    filter.issueDate = {};
    if (filters.from) filter.issueDate.$gte = filters.from;
    if (filters.to) {
      filter.issueDate.$lt = new Date(filters.to.getTime() + 86400000);
    }
  }
  return filter;
}

async function listLoanRecords({ filter, page, limit }) {
  const skip = (page - 1) * limit;
  const [loans, total] = await Promise.all([
    Loan.find(filter)
      .populate('memberId', 'memberCode name')
      .populate('disbursedBy', 'name')
      .sort({ issueDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Loan.countDocuments(filter),
  ]);
  return {
    loans: await toPublicLoans(loans),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function listLoans({ groupId, filters }) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }
  let memberId;
  if (filters.memberIdentifier) {
    const member = await Member.findOne(
      memberFilter(groupId, filters.memberIdentifier)
    )
      .select('_id')
      .lean();
    if (!member) return emptyList(filters.page, filters.limit);
    memberId = member._id;
  }
  return listLoanRecords({
    filter: loanListFilter(groupId, filters, memberId),
    page: filters.page,
    limit: filters.limit,
  });
}

export async function getLoan({ groupId, identifier }) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }
  const loan = await Loan.findOne(loanFilter(groupId, identifier))
    .populate('memberId', 'memberCode name')
    .populate('disbursedBy', 'name')
    .lean();
  if (!loan) throw new AppError(404, 'Loan not found.');
  const [formatted] = await toPublicLoans([loan]);
  return formatted;
}

export async function listMemberLoans({ identifier, user, filters }) {
  const member = await findMemberForUser(identifier, user);
  return listLoanRecords({
    filter: loanListFilter(user.groupId, filters, member._id),
    page: filters.page,
    limit: filters.limit,
  });
}

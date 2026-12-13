import { Correction, Contribution, Group, Loan, Member, Repayment } from '../models/index.js';
import {
  calculateLoanFinancials,
  calculateSavingsPaise,
} from './financialCalculations.js';
import { AppError } from '../utils/AppError.js';

const MEMBER_CODE_ATTEMPTS = 5;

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

function publicMember(member) {
  const weeklyContributionAmountPaise = member.weeklyContributionAmountPaise ?? null;
  const memberCode = member.memberCode;

  return {
    id: memberCode,
    _id: idString(member._id),
    memberCode,
    name: member.name,
    fullName: member.name,
    phone: member.phone,
    email: member.email || null,
    address: member.address,
    joiningDate: dateOnly(member.joiningDate),
    groupId: idString(member.groupId),
    status: member.status === 'inactive' ? 'Inactive' : 'Active',
    role: member.groupRole || 'Member',
    groupRole: member.groupRole || 'Member',
    weeklyContributionAmount:
      weeklyContributionAmountPaise === null
        ? null
        : weeklyContributionAmountPaise / 100,
    createdAt: member.createdAt || null,
    updatedAt: member.updatedAt || null,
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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function listFilter(groupId, { status, search }) {
  const filter = { groupId };
  if (status) filter.status = status;
  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { memberCode: searchPattern },
      { name: searchPattern },
      { phone: searchPattern },
    ];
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

async function nextMemberCode(groupId) {
  const existingCodes = await Member.distinct('memberCode', { groupId });
  const highestSequence = existingCodes.reduce((highest, code) => {
    const match = /^MEM-(\d+)$/i.exec(code);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);

  return `MEM-${String(highestSequence + 1).padStart(3, '0')}`;
}

function isDuplicateMemberCode(error) {
  return error?.code === 11000 &&
    (Object.hasOwn(error.keyPattern || {}, 'memberCode') ||
      String(error.message).includes('member_code_per_group_unique'));
}

function requireOwnMember(member, user) {
  if (user.role === 'member' && idString(user.memberId) !== idString(member._id)) {
    throw new AppError(404, 'Member not found.');
  }
  if (user.role !== 'member' && user.role !== 'admin') {
    throw new AppError(403, 'You do not have permission to access this resource.');
  }
}

export async function findMemberForUser(identifier, user) {
  if (!user.groupId) {
    throw new AppError(403, 'Authenticated user is not associated with a group.');
  }

  const member = await Member.findOne(memberFilter(user.groupId, identifier)).lean();
  if (!member) {
    throw new AppError(404, 'Member not found.');
  }
  requireOwnMember(member, user);
  return member;
}

export async function createMember({ groupId, memberInput }) {
  await assertActiveGroup(groupId);

  for (let attempt = 0; attempt < MEMBER_CODE_ATTEMPTS; attempt += 1) {
    const memberCode = await nextMemberCode(groupId);
    try {
      const member = await Member.create({
        ...memberInput,
        memberCode,
        groupId,
      });
      return publicMember(member);
    } catch (error) {
      if (!isDuplicateMemberCode(error)) throw error;
    }
  }

  throw new AppError(409, 'Could not generate a unique member code. Please retry.');
}

export async function listMembers({ groupId, filters }) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated user is not associated with a group.');
  }

  const filter = listFilter(groupId, filters);
  const skip = (filters.page - 1) * filters.limit;
  const [members, total] = await Promise.all([
    Member.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(filters.limit)
      .lean(),
    Member.countDocuments(filter),
  ]);

  return {
    members: members.map(publicMember),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getMember({ identifier, user }) {
  return publicMember(await findMemberForUser(identifier, user));
}

export async function updateMember({ identifier, groupId, update }) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated user is not associated with a group.');
  }

  const filter = memberFilter(groupId, identifier);
  const updateDocument = { $set: update.set };
  if (Object.keys(update.unset).length > 0) {
    updateDocument.$unset = update.unset;
  }

  const member = await Member.findOneAndUpdate(filter, updateDocument, {
    new: true,
    runValidators: true,
  }).lean();
  if (!member) {
    throw new AppError(404, 'Member not found.');
  }
  return publicMember(member);
}

function publicName(user) {
  return user && typeof user === 'object' ? user.name || null : null;
}

function financialCode(record, field) {
  return record[field] || idString(record._id);
}

function referenceCode(correction) {
  const reference = correction.referenceId;
  if (!reference || typeof reference !== 'object') {
    return idString(reference);
  }
  const fields = {
    contribution: 'contributionCode',
    loan: 'loanCode',
    repayment: 'repaymentCode',
  };
  return reference[fields[correction.transactionType]] || idString(reference._id);
}

function buildStatementRows({ member, contributions, loans, repayments, corrections }) {
  const memberCode = member.memberCode;
  const loanCodeById = new Map(
    loans.map((loan) => [idString(loan._id), financialCode(loan, 'loanCode')])
  );
  const loanFinancialsById = new Map(
    loans.map((loan) => [
      idString(loan._id),
      calculateLoanFinancials(loan, repayments, corrections),
    ])
  );

  const contributionRows = contributions.map((contribution) => ({
    id: financialCode(contribution, 'contributionCode'),
    transactionId: idString(contribution._id),
    transactionCode: financialCode(contribution, 'contributionCode'),
    memberId: memberCode,
    memberCode,
    memberObjectId: idString(member._id),
    memberName: member.name,
    type: 'Contribution',
    transactionType: 'Contribution',
    amount: contribution.amountPaise / 100,
    date: dateOnly(contribution.contributionDate),
    transactionDate: dateOnly(contribution.contributionDate),
    recordedBy: publicName(contribution.recordedBy),
    paymentMethod: contribution.paymentMethod,
    status: 'Completed',
    description: contribution.notes || 'Weekly savings contribution',
    remarks: contribution.notes || '',
    referenceId: null,
  }));
  const loanRows = loans.map((loan) => ({
    id: financialCode(loan, 'transactionCode'),
    transactionId: idString(loan._id),
    transactionCode: financialCode(loan, 'transactionCode'),
    memberId: memberCode,
    memberCode,
    memberObjectId: idString(member._id),
    memberName: member.name,
    type: 'Loan Disbursement',
    transactionType: 'Loan Disbursement',
    amount: loan.principalAmountPaise / 100,
    date: dateOnly(loan.issueDate),
    transactionDate: dateOnly(loan.issueDate),
    recordedBy: publicName(loan.disbursedBy),
    paymentMethod: loan.paymentMethod || 'Bank Transfer',
    status: 'Disbursed',
    description: `${loan.purpose} (${financialCode(loan, 'loanCode')})`,
    referenceId: financialCode(loan, 'loanCode'),
  }));
  const repaymentRows = repayments.map((repayment) => {
    const loanId = idString(repayment.loanId);
    const publicLoanId = loanCodeById.get(loanId) || loanId;
    return {
      id: financialCode(repayment, 'repaymentCode'),
      transactionId: idString(repayment._id),
      transactionCode: financialCode(repayment, 'repaymentCode'),
      memberId: memberCode,
      memberCode,
      memberObjectId: idString(member._id),
      memberName: member.name,
      type: 'Repayment',
      transactionType: 'Repayment',
      amount: repayment.amountPaise / 100,
      date: dateOnly(repayment.repaymentDate),
      transactionDate: dateOnly(repayment.repaymentDate),
      recordedBy: publicName(repayment.recordedBy),
      paymentMethod: repayment.paymentMethod,
      status: 'Completed',
      description: repayment.notes || `Loan repayment (${publicLoanId})`,
      referenceId: publicLoanId,
    };
  });
  const correctionRows = corrections.map((correction) => ({
    id: financialCode(correction, 'correctionCode'),
    transactionId: idString(correction._id),
    transactionCode: financialCode(correction, 'correctionCode'),
    memberId: memberCode,
    memberCode,
    memberObjectId: idString(member._id),
    memberName: member.name,
    type: 'Correction',
    transactionType: 'Correction',
    amount: correction.amountPaise / 100,
    date: dateOnly(correction.correctionDate),
    transactionDate: dateOnly(correction.correctionDate),
    recordedBy: publicName(correction.createdBy),
    paymentMethod: 'Ledger Adjustment',
    status: 'Posted',
    description: `${correction.reason} (Ref: ${referenceCode(correction)})`,
    referenceId: referenceCode(correction),
    correctionCategory: correction.transactionType,
  }));

  const ledger = [
    ...contributionRows,
    ...loanRows,
    ...repaymentRows,
    ...correctionRows,
  ].sort((left, right) => {
    if (left.date !== right.date) return right.date.localeCompare(left.date);
    return right.id.localeCompare(left.id);
  });

  const totalSavingsPaise = calculateSavingsPaise(contributions, corrections);
  const repaymentAdjustments = corrections
    .filter((correction) => correction.transactionType === 'repayment')
    .reduce((sum, correction) => sum + correction.amountPaise, 0);
  const totalRepaymentsPaise = Math.max(
    0,
    repayments.reduce((sum, item) => sum + item.amountPaise, 0) +
      repaymentAdjustments
  );
  const totalOutstandingPaise = [...loanFinancialsById.values()].reduce(
    (total, financials) => total + financials.outstandingPaise,
    0
  );

  const publicLoans = loans.map((loan) => {
    const financials = loanFinancialsById.get(idString(loan._id));

    return {
      ...loanRows.find((row) => row.referenceId === financialCode(loan, 'loanCode')),
      id: financialCode(loan, 'loanCode'),
      txId: financialCode(loan, 'transactionCode'),
      principalAmount: loan.principalAmountPaise / 100,
      durationMonths: loan.term.durationMonths,
      emiFrequency: loan.term.emiFrequency,
      issueDate: dateOnly(loan.issueDate),
      dueDate: dateOnly(loan.dueDate),
      status: financials.outstandingPaise <= 0 ? 'Repaid' : 'Active',
      principalAdjusted: financials.principalPaise / 100,
      repaid: financials.repaidPaise / 100,
      outstanding: financials.outstandingPaise / 100,
    };
  });

  return {
    contributions: contributionRows,
    loans: publicLoans,
    repayments: repaymentRows,
    corrections: correctionRows,
    ledger,
    summary: {
      totalSavings: totalSavingsPaise / 100,
      totalOutstandingLoan: totalOutstandingPaise / 100,
      totalRepayments: totalRepaymentsPaise / 100,
    },
  };
}

export async function getMemberStatement({ identifier, user }) {
  const member = await findMemberForUser(identifier, user);
  const groupId = user.groupId;
  const memberId = member._id;

  const [contributions, loans, repayments] = await Promise.all([
    Contribution.find({ groupId, memberId })
      .populate('recordedBy', 'name')
      .sort({ contributionDate: -1, _id: -1 })
      .lean(),
    Loan.find({ groupId, memberId })
      .populate('disbursedBy', 'name')
      .sort({ issueDate: -1, _id: -1 })
      .lean(),
    Repayment.find({ groupId, memberId })
      .populate('recordedBy', 'name')
      .populate('loanId', 'loanCode')
      .sort({ repaymentDate: -1, _id: -1 })
      .lean(),
  ]);

  const correctionReferences = [];
  if (contributions.length > 0) {
    correctionReferences.push({
      referenceModel: 'Contribution',
      referenceId: { $in: contributions.map((item) => item._id) },
    });
  }
  if (loans.length > 0) {
    correctionReferences.push({
      referenceModel: 'Loan',
      referenceId: { $in: loans.map((item) => item._id) },
    });
  }
  if (repayments.length > 0) {
    correctionReferences.push({
      referenceModel: 'Repayment',
      referenceId: { $in: repayments.map((item) => item._id) },
    });
  }
  const corrections =
    correctionReferences.length === 0
      ? []
      : await Correction.find({ groupId, $or: correctionReferences })
          .populate('createdBy', 'name')
          .populate('referenceId')
          .sort({ correctionDate: -1, _id: -1 })
          .lean();

  return {
    member: publicMember(member),
    ...buildStatementRows({ member, contributions, loans, repayments, corrections }),
  };
}

import { formatMonthLabel } from './formatters.js';

/**
 * CENTRALIZED FINANCIAL CALCULATION ENGINE
 * All financial KPIs, pool availability, loan balances, and validations live here.
 *
 * Core Rules:
 * - Total Savings = Sum of all recorded contributions (+ contribution correction adjustments)
 * - Outstanding Loan = Original Loan Amount - Total Repayments (+ loan/repayment corrections)
 * - Available Pool = Total Contributions - Total Outstanding Loans
 *   (Never calculated by subtracting total disbursements without accounting for repayments)
 */

export function getContributionAdjustments(corrections = [], memberId = null) {
  return corrections
    .filter((c) => c.affectsCategory === 'contribution' && (!memberId || c.memberId === memberId))
    .reduce((sum, c) => sum + Number(c.adjustmentAmount || 0), 0);
}

export function getTotalSavings(contributions = [], corrections = []) {
  const recorded = contributions.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const adjusted = getContributionAdjustments(corrections);
  return Math.max(0, recorded + adjusted);
}

export function getMemberSavings(memberId, contributions = [], corrections = []) {
  const recorded = contributions
    .filter((c) => c.memberId === memberId)
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const adjusted = getContributionAdjustments(corrections, memberId);
  return Math.max(0, recorded + adjusted);
}

export function getLoanRepaidAmount(loanId, repayments = [], corrections = []) {
  const recorded = repayments
    .filter((r) => r.loanId === loanId)
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const adjusted = corrections
    .filter((c) => c.affectsCategory === 'repayment' && c.loanId === loanId)
    .reduce((sum, c) => sum + Number(c.adjustmentAmount || 0), 0);
  return Math.max(0, recorded + adjusted);
}

export function getLoanPrincipalAdjusted(loan, corrections = []) {
  const adjusted = corrections
    .filter((c) => c.affectsCategory === 'loan' && c.loanId === loan.id)
    .reduce((sum, c) => sum + Number(c.adjustmentAmount || 0), 0);
  return Math.max(0, Number(loan.principalAmount || 0) + adjusted);
}

export function getLoanOutstanding(loan, repayments = [], corrections = []) {
  const principal = getLoanPrincipalAdjusted(loan, corrections);
  const repaid = getLoanRepaidAmount(loan.id, repayments, corrections);
  return Math.max(0, principal - repaid);
}

export function getLoanStatus(loan, repayments = [], corrections = []) {
  const outstanding = getLoanOutstanding(loan, repayments, corrections);
  return outstanding <= 0 ? 'Repaid' : 'Active';
}

export function getTotalLoansDisbursed(loans = [], corrections = []) {
  return loans.reduce((sum, loan) => sum + getLoanPrincipalAdjusted(loan, corrections), 0);
}

export function getTotalRepayments(repayments = [], corrections = []) {
  const recorded = repayments.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const adjusted = corrections
    .filter((c) => c.affectsCategory === 'repayment')
    .reduce((sum, c) => sum + Number(c.adjustmentAmount || 0), 0);
  return Math.max(0, recorded + adjusted);
}

export function getTotalOutstandingLoans(loans = [], repayments = [], corrections = []) {
  return loans.reduce((sum, loan) => sum + getLoanOutstanding(loan, repayments, corrections), 0);
}

export function getAvailablePool(contributions = [], loans = [], repayments = [], corrections = []) {
  const totalSavings = getTotalSavings(contributions, corrections);
  const totalOutstanding = getTotalOutstandingLoans(loans, repayments, corrections);
  return totalSavings - totalOutstanding;
}

export function getMemberActiveLoan(memberId, loans = [], repayments = [], corrections = []) {
  return loans.find(
    (loan) =>
      loan.memberId === memberId && getLoanOutstanding(loan, repayments, corrections) > 0
  ) || null;
}

export function getMemberOutstandingLoanAmount(memberId, loans = [], repayments = [], corrections = []) {
  return loans
    .filter((loan) => loan.memberId === memberId)
    .reduce((sum, loan) => sum + getLoanOutstanding(loan, repayments, corrections), 0);
}

/**
 * Validate new loan disbursement against SHG business rules:
 * 1. Member must be selected and active.
 * 2. Only one active unpaid loan is allowed per member.
 * 3. Loan amount must be positive and must never exceed available group pool.
 */
export function validateLoanDisbursement({
  memberId,
  amount,
  members = [],
  loans = [],
  repayments = [],
  contributions = [],
  corrections = [],
}) {
  const errors = {};
  const numericAmount = Number(amount);
  const availablePool = getAvailablePool(contributions, loans, repayments, corrections);

  if (!memberId) {
    errors.memberId = 'Please select a member for loan disbursement.';
  } else {
    const member = members.find((m) => m.id === memberId);
    if (member && member.status !== 'Active') {
      errors.memberId = 'Inactive members are not eligible for a new loan.';
    }
    const existingActiveLoan = getMemberActiveLoan(memberId, loans, repayments, corrections);
    if (existingActiveLoan) {
      const balance = getLoanOutstanding(existingActiveLoan, repayments, corrections);
      errors.memberId = `Member already has an active unpaid loan (${existingActiveLoan.id}) with an outstanding balance of ₹${balance.toLocaleString('en-IN')}. Only one active loan is allowed per member.`;
    }
  }

  if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
    errors.amount = 'Enter a valid loan amount greater than ₹0.';
  } else if (numericAmount > availablePool) {
    errors.amount = `Loan amount (₹${numericAmount.toLocaleString('en-IN')}) exceeds the available group loan pool (₹${availablePool.toLocaleString('en-IN')}).`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    availablePool,
  };
}

/**
 * Validate loan repayment against business rule:
 * Repayment amount must never exceed the outstanding loan balance.
 */
export function validateRepayment({
  loanId,
  amount,
  loans = [],
  repayments = [],
  corrections = [],
}) {
  const errors = {};
  const numericAmount = Number(amount);
  const loan = loans.find((l) => l.id === loanId);

  if (!loanId || !loan) {
    errors.loanId = 'Please select an active loan.';
    return { isValid: false, errors, outstandingBalance: 0 };
  }

  const outstandingBalance = getLoanOutstanding(loan, repayments, corrections);
  if (outstandingBalance <= 0) {
    errors.loanId = 'This loan is already fully repaid.';
  }

  if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
    errors.amount = 'Enter a valid repayment amount greater than ₹0.';
  } else if (numericAmount > outstandingBalance) {
    errors.amount = `Repayment amount (₹${numericAmount.toLocaleString('en-IN')}) cannot exceed the outstanding loan balance (₹${outstandingBalance.toLocaleString('en-IN')}).`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    outstandingBalance,
  };
}

/**
 * Compute monthly series for analytics charts (Savings, Loans Disbursed, Repayments, Cumulative Savings).
 */
export function getMonthlyFinancialSeries(
  contributions = [],
  loans = [],
  repayments = [],
  corrections = [],
  monthsCount = 6
) {
  const monthKeys = new Set();
  const addMonth = (dateStr) => {
    if (dateStr && dateStr.length >= 7) monthKeys.add(dateStr.slice(0, 7));
  };

  contributions.forEach((c) => addMonth(c.date));
  loans.forEach((l) => addMonth(l.issueDate));
  repayments.forEach((r) => addMonth(r.date));
  corrections.forEach((cr) => addMonth(cr.date));

  const sortedMonths = Array.from(monthKeys).sort();
  const sliceMonths = monthsCount > 0 ? sortedMonths.slice(-monthsCount) : sortedMonths;

  // Calculate baseline savings before the first displayed month for accurate cumulative trend
  const firstMonth = sliceMonths[0];
  let runningSavings = contributions
    .filter((c) => firstMonth && c.date.slice(0, 7) < firstMonth)
    .reduce((sum, c) => sum + Number(c.amount || 0), 0);

  runningSavings += corrections
    .filter((cr) => cr.affectsCategory === 'contribution' && firstMonth && cr.date.slice(0, 7) < firstMonth)
    .reduce((sum, cr) => sum + Number(cr.adjustmentAmount || 0), 0);

  return sliceMonths.map((monthKey) => {
    const monthlySavings =
      contributions
        .filter((c) => c.date.slice(0, 7) === monthKey)
        .reduce((sum, c) => sum + Number(c.amount || 0), 0) +
      corrections
        .filter((cr) => cr.affectsCategory === 'contribution' && cr.date.slice(0, 7) === monthKey)
        .reduce((sum, cr) => sum + Number(cr.adjustmentAmount || 0), 0);

    const monthlyDisbursed =
      loans
        .filter((l) => l.issueDate.slice(0, 7) === monthKey)
        .reduce((sum, l) => sum + Number(l.principalAmount || 0), 0) +
      corrections
        .filter((cr) => cr.affectsCategory === 'loan' && cr.date.slice(0, 7) === monthKey)
        .reduce((sum, cr) => sum + Number(cr.adjustmentAmount || 0), 0);

    const monthlyRepayments =
      repayments
        .filter((r) => r.date.slice(0, 7) === monthKey)
        .reduce((sum, r) => sum + Number(r.amount || 0), 0) +
      corrections
        .filter((cr) => cr.affectsCategory === 'repayment' && cr.date.slice(0, 7) === monthKey)
        .reduce((sum, cr) => sum + Number(cr.adjustmentAmount || 0), 0);

    runningSavings += monthlySavings;

    return {
      monthKey,
      month: formatMonthLabel(monthKey).split(' ')[0],
      fullMonth: formatMonthLabel(monthKey),
      savings: Math.max(0, monthlySavings),
      disbursed: Math.max(0, monthlyDisbursed),
      repayments: Math.max(0, monthlyRepayments),
      cumulativeSavings: Math.max(0, runningSavings),
    };
  });
}

/**
 * Build unified chronological ledger entries combining Contributions, Loan Disbursements,
 * Loan Repayments, and Correction Entries.
 */
export function buildUnifiedLedger({
  members = [],
  contributions = [],
  loans = [],
  repayments = [],
  corrections = [],
}) {
  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));

  const entries = [
    ...contributions.map((c) => ({
      id: c.id,
      memberId: c.memberId,
      memberName: memberMap.get(c.memberId) || 'Unknown Member',
      type: 'Contribution',
      amount: Number(c.amount || 0),
      date: c.date,
      recordedBy: c.recordedBy || 'Lakshmi Devi',
      paymentMethod: c.paymentMethod || 'Cash',
      status: c.status || 'Completed',
      description: c.remarks || 'Weekly savings contribution',
      referenceId: null,
      sourceRecord: c,
    })),
    ...loans.map((l) => ({
      id: l.txId || `TXN-${l.id}`,
      memberId: l.memberId,
      memberName: memberMap.get(l.memberId) || 'Unknown Member',
      type: 'Loan Disbursement',
      amount: Number(l.principalAmount || 0),
      date: l.issueDate,
      recordedBy: l.recordedBy || 'Lakshmi Devi',
      paymentMethod: l.paymentMethod || 'Bank Transfer',
      status: 'Disbursed',
      description: `${l.purpose} (${l.id})`,
      referenceId: l.id,
      sourceRecord: l,
    })),
    ...repayments.map((r) => ({
      id: r.id,
      memberId: r.memberId,
      memberName: memberMap.get(r.memberId) || 'Unknown Member',
      type: 'Repayment',
      amount: Number(r.amount || 0),
      date: r.date,
      recordedBy: r.recordedBy || 'Lakshmi Devi',
      paymentMethod: r.paymentMethod || 'Cash',
      status: r.status || 'Completed',
      description: r.remarks || `Loan repayment (${r.loanId})`,
      referenceId: r.loanId,
      sourceRecord: r,
    })),
    ...corrections.map((cr) => ({
      id: cr.id,
      memberId: cr.memberId,
      memberName: memberMap.get(cr.memberId) || 'Group Adjustment',
      type: 'Correction',
      amount: Number(cr.adjustmentAmount || 0),
      date: cr.date,
      recordedBy: cr.recordedBy || 'Lakshmi Devi',
      paymentMethod: 'Ledger Adjustment',
      status: 'Posted',
      description: `${cr.reason} (Ref: ${cr.originalTransactionId})`,
      referenceId: cr.originalTransactionId,
      sourceRecord: cr,
    })),
  ];

  return entries.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.id.localeCompare(a.id);
  });
}

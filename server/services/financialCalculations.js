function idString(value) {
  if (value && typeof value === 'object' && value._id) {
    return String(value._id);
  }
  return value == null ? null : String(value);
}

export function calculateLoanFinancials(loan, repayments, corrections) {
  const loanId = idString(loan._id);
  const principalAdjustments = corrections
    .filter(
      (correction) =>
        correction.transactionType === 'loan' &&
        idString(correction.referenceId) === loanId
    )
    .reduce((sum, correction) => sum + correction.amountPaise, 0);
  const loanRepayments = repayments.filter(
    (repayment) => idString(repayment.loanId) === loanId
  );
  const loanRepaymentIds = new Set(
    loanRepayments.map((repayment) => idString(repayment._id))
  );
  const repaymentAdjustments = corrections
    .filter(
      (correction) =>
        correction.transactionType === 'repayment' &&
        loanRepaymentIds.has(idString(correction.referenceId))
    )
    .reduce((sum, correction) => sum + correction.amountPaise, 0);
  const principalPaise = Math.max(
    0,
    loan.principalAmountPaise + principalAdjustments
  );
  const repaidPaise = Math.max(
    0,
    loanRepayments.reduce((sum, repayment) => sum + repayment.amountPaise, 0) +
      repaymentAdjustments
  );

  return {
    principalPaise,
    repaidPaise,
    outstandingPaise: Math.max(0, principalPaise - repaidPaise),
  };
}

export function calculateSavingsPaise(contributions, corrections) {
  const contributionAdjustments = corrections
    .filter((correction) => correction.transactionType === 'contribution')
    .reduce((sum, correction) => sum + correction.amountPaise, 0);
  return Math.max(
    0,
    contributions.reduce((sum, contribution) => sum + contribution.amountPaise, 0) +
      contributionAdjustments
  );
}

export function calculateGroupFinancials({
  contributions,
  loans,
  repayments,
  corrections,
}) {
  const totalSavingsPaise = calculateSavingsPaise(contributions, corrections);
  const totalOutstandingLoanPaise = loans.reduce(
    (total, loan) =>
      total + calculateLoanFinancials(loan, repayments, corrections).outstandingPaise,
    0
  );

  return {
    totalSavingsPaise,
    totalOutstandingLoanPaise,
    availablePoolPaise: totalSavingsPaise - totalOutstandingLoanPaise,
  };
}

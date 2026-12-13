import { Contribution, Correction, Group, Loan, Member, Repayment } from '../models/index.js';
import { getGroupFinancialSummary, listGroupLedger } from './ledgerService.js';
import { getMemberStatement } from './memberService.js';
import { AppError } from '../utils/AppError.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function dateMatch(field, { from, to }) {
  const match = {};
  if (from) match.$gte = from;
  if (to) match.$lt = new Date(to.getTime() + DAY_MS);
  return Object.keys(match).length ? { [field]: match } : {};
}

function monthExpression(field) {
  return {
    $dateToString: {
      format: '%Y-%m',
      date: `$${field}`,
      timezone: 'UTC',
    },
  };
}

async function monthlyTotals(Model, { groupId, field, amountField, dates, extraMatch = {} }) {
  return Model.aggregate([
    {
      $match: {
        groupId,
        ...extraMatch,
        ...dateMatch(field, dates),
      },
    },
    {
      $group: {
        _id: monthExpression(field),
        totalPaise: { $sum: `$${amountField}` },
      },
    },
    { $sort: { _id: 1 } },
  ]);
}

async function monthlyCorrectionTotals(groupId, dates) {
  return Correction.aggregate([
    {
      $match: {
        groupId,
        ...dateMatch('correctionDate', dates),
      },
    },
    {
      $group: {
        _id: {
          month: monthExpression('correctionDate'),
          category: '$transactionType',
        },
        totalPaise: { $sum: '$amountPaise' },
      },
    },
    { $sort: { '_id.month': 1 } },
  ]);
}

function monthKey(date) {
  return date.toISOString().slice(0, 7);
}

function monthKeysBetween(startKey, endKey) {
  if (!startKey || !endKey || startKey > endKey) return [];
  const [year, month] = startKey.split('-').map(Number);
  const [endYear, endMonth] = endKey.split('-').map(Number);
  const cursor = new Date(Date.UTC(year, month - 1, 1));
  const endCursor = new Date(Date.UTC(endYear, endMonth - 1, 1));
  const keys = [];
  while (cursor <= endCursor) {
    keys.push(monthKey(cursor));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return keys;
}

function monthLabel(key) {
  const date = new Date(`${key}-01T00:00:00.000Z`);
  return {
    month: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(date),
    fullMonth: new Intl.DateTimeFormat('en', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date),
  };
}

async function savingsBefore(groupId, from) {
  if (!from) return 0;
  const [contributions, corrections] = await Promise.all([
    Contribution.aggregate([
      { $match: { groupId, contributionDate: { $lt: from } } },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
    Correction.aggregate([
      {
        $match: {
          groupId,
          transactionType: 'contribution',
          correctionDate: { $lt: from },
        },
      },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
  ]);
  return Math.max(
    0,
    (contributions[0]?.totalPaise || 0) + (corrections[0]?.totalPaise || 0)
  );
}

function createAnalyticsRows({
  contributions,
  loans,
  repayments,
  corrections,
  dates,
  baselineSavingsPaise,
}) {
  const monthlyMap = new Map();
  const getMonth = (key) => {
    if (!monthlyMap.has(key)) {
      monthlyMap.set(key, {
        contributionsPaise: 0,
        disbursedPaise: 0,
        repaymentsPaise: 0,
        contributionCorrectionsPaise: 0,
        loanCorrectionsPaise: 0,
        repaymentCorrectionsPaise: 0,
      });
    }
    return monthlyMap.get(key);
  };

  contributions.forEach(({ _id, totalPaise }) => {
    getMonth(_id).contributionsPaise = totalPaise;
  });
  loans.forEach(({ _id, totalPaise }) => {
    getMonth(_id).disbursedPaise = totalPaise;
  });
  repayments.forEach(({ _id, totalPaise }) => {
    getMonth(_id).repaymentsPaise = totalPaise;
  });
  corrections.forEach(({ _id, totalPaise }) => {
    const row = getMonth(_id.month);
    const categoryField = {
      contribution: 'contributionCorrectionsPaise',
      loan: 'loanCorrectionsPaise',
      repayment: 'repaymentCorrectionsPaise',
    }[_id.category];
    if (categoryField) row[categoryField] = totalPaise;
  });

  const populatedKeys = [...monthlyMap.keys()].sort();
  const startKey = dates.from
    ? monthKey(dates.from)
    : populatedKeys[0] || monthKey(new Date());
  const endKey = dates.to
    ? monthKey(dates.to)
    : monthKey(new Date());
  const keys = monthKeysBetween(startKey, endKey);
  let cumulativeSavingsPaise = baselineSavingsPaise;

  return keys.map((key) => {
    const values = monthlyMap.get(key) || {};
    const savingsDeltaPaise =
      (values.contributionsPaise || 0) +
      (values.contributionCorrectionsPaise || 0);
    cumulativeSavingsPaise = Math.max(
      0,
      cumulativeSavingsPaise + savingsDeltaPaise
    );
    const labels = monthLabel(key);
    return {
      monthKey: key,
      ...labels,
      savings: savingsDeltaPaise / 100,
      disbursed: (values.disbursedPaise || 0) / 100,
      repayments:
        ((values.repaymentsPaise || 0) +
          (values.repaymentCorrectionsPaise || 0)) /
        100,
      contributionCorrections:
        (values.contributionCorrectionsPaise || 0) / 100,
      loanCorrections: (values.loanCorrectionsPaise || 0) / 100,
      repaymentCorrections: (values.repaymentCorrectionsPaise || 0) / 100,
      cumulativeSavings: cumulativeSavingsPaise / 100,
    };
  });
}

async function getGroupAnalytics(groupId, dates) {
  const [contributions, loans, repayments, corrections, baselineSavingsPaise] =
    await Promise.all([
      monthlyTotals(Contribution, {
        groupId,
        field: 'contributionDate',
        amountField: 'amountPaise',
        dates,
      }),
      monthlyTotals(Loan, {
        groupId,
        field: 'issueDate',
        amountField: 'principalAmountPaise',
        dates,
      }),
      monthlyTotals(Repayment, {
        groupId,
        field: 'repaymentDate',
        amountField: 'amountPaise',
        dates,
      }),
      monthlyCorrectionTotals(groupId, dates),
      savingsBefore(groupId, dates.from),
    ]);

  return createAnalyticsRows({
    contributions,
    loans,
    repayments,
    corrections,
    dates,
    baselineSavingsPaise,
  });
}

function memberHistoryFromStatement(statement) {
  const rowsByMonth = new Map();
  const rowFor = (date) => {
    const key = date?.slice(0, 7);
    if (!key) return null;
    if (!rowsByMonth.has(key)) {
      rowsByMonth.set(key, { savingsPaise: 0, repaymentsPaise: 0 });
    }
    return rowsByMonth.get(key);
  };
  const paise = (amount) => Math.round(Number(amount || 0) * 100);

  statement.contributions.forEach((item) => {
    const row = rowFor(item.date);
    if (row) row.savingsPaise += paise(item.amount);
  });
  statement.repayments.forEach((item) => {
    const row = rowFor(item.date);
    if (row) row.repaymentsPaise += paise(item.amount);
  });
  statement.corrections.forEach((item) => {
    const row = rowFor(item.date);
    if (!row) return;
    if (item.correctionCategory === 'contribution') {
      row.savingsPaise += paise(item.amount);
    }
    if (item.correctionCategory === 'repayment') {
      row.repaymentsPaise += paise(item.amount);
    }
  });

  return [...rowsByMonth.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, values]) => ({
      monthKey: key,
      ...monthLabel(key),
      savings: values.savingsPaise / 100,
      repayments: values.repaymentsPaise / 100,
    }));
}

export async function getAdminDashboard({ user, dates }) {
  const groupId = user.groupId;
  if (!groupId) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }

  const [group, memberStats, financials, ledger, analytics] = await Promise.all([
    Group.findById(groupId).select('_id name groupCode').lean(),
    Member.aggregate([
      { $match: { groupId } },
      {
        $group: {
          _id: null,
          totalMembers: { $sum: 1 },
          activeMembers: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
          },
          averageWeeklyContributionPaise: {
            $avg: {
              $cond: [
                { $eq: ['$status', 'active'] },
                '$weeklyContributionAmountPaise',
                null,
              ],
            },
          },
        },
      },
    ]),
    getGroupFinancialSummary(groupId),
    listGroupLedger({
      groupId,
      filters: { page: 1, limit: 10, sort: 'desc' },
      includeSummary: false,
    }),
    getGroupAnalytics(groupId, dates),
  ]);

  if (!group) {
    throw new AppError(404, 'Group not found.');
  }

  const stats = memberStats[0] || {
    totalMembers: 0,
    activeMembers: 0,
    averageWeeklyContributionPaise: 0,
  };
  const currentMonth = monthKey(new Date());
  const currentMonthRow = analytics.find((row) => row.monthKey === currentMonth);

  return {
    group: {
      id: group._id.toString(),
      name: group.name,
      groupCode: group.groupCode,
    },
    summary: {
      totalMembers: stats.totalMembers,
      activeMembers: stats.activeMembers,
      totalSavings: financials.totalSavingsPaise / 100,
      totalOutstandingLoans: financials.totalOutstandingLoanPaise / 100,
      availableLoanPool: financials.availablePoolPaise / 100,
      totalLoansIssued: financials.totalLoansIssued,
      totalLoanDisbursed: financials.totalLoanPrincipalPaise / 100,
      totalRepaymentsReceived: financials.totalRepaymentsPaise / 100,
      activeLoansCount: financials.activeLoansCount,
      activeBorrowersCount: financials.activeBorrowersCount,
      averageWeeklyContribution:
        Math.round(stats.averageWeeklyContributionPaise || 0) / 100,
      currentMonthContributions: currentMonthRow?.savings || 0,
      currentMonthRepayments: currentMonthRow?.repayments || 0,
    },
    analytics,
    recentTransactions: ledger.entries,
    recentMemberActivity: ledger.entries.slice(0, 5),
  };
}

export async function getMemberDashboard({ user, dates }) {
  if (!user.groupId || !user.memberId) {
    throw new AppError(403, 'Authenticated member is not associated with a group member record.');
  }

  const [statement, group] = await Promise.all([
    getMemberStatement({ identifier: String(user.memberId), user }),
    Group.findById(user.groupId).select('_id name groupCode').lean(),
  ]);
  if (!group) {
    throw new AppError(404, 'Group not found.');
  }

  const history = memberHistoryFromStatement(statement).filter((row) => {
    const monthStart = new Date(`${row.monthKey}-01T00:00:00.000Z`);
    const monthEnd = new Date(Date.UTC(
      monthStart.getUTCFullYear(),
      monthStart.getUTCMonth() + 1,
      0
    ));
    return (!dates.from || monthEnd >= dates.from) &&
      (!dates.to || monthStart <= dates.to);
  });
  const recentTransactions = statement.ledger.slice(0, 5);
  return {
    group: {
      id: group._id.toString(),
      name: group.name,
      groupCode: group.groupCode,
    },
    member: statement.member,
    summary: statement.summary,
    savingsHistory: history,
    repaymentHistory: history.map((row) => ({
      monthKey: row.monthKey,
      month: row.month,
      fullMonth: row.fullMonth,
      repayments: row.repayments,
    })),
    contributions: statement.contributions,
    loans: statement.loans,
    repayments: statement.repayments,
    transactions: statement.ledger,
    recentTransactions,
  };
}

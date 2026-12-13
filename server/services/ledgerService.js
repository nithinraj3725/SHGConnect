import {
  Contribution,
  Correction,
  Loan,
  Member,
  Repayment,
} from '../models/index.js';
import {
  calculateAvailablePoolPaise,
  calculateLoanFinancialsFromTotals,
  calculateSavingsPaiseFromTotals,
} from './financialCalculations.js';
import { AppError } from '../utils/AppError.js';

const TYPE_LABELS = {
  contribution: 'Contribution',
  loan: 'Loan Disbursement',
  repayment: 'Repayment',
  correction: 'Correction',
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function publicSummary(summary) {
  return {
    totalSavings: summary.totalSavingsPaise / 100,
    totalOutstandingLoan: summary.totalOutstandingLoanPaise / 100,
    availablePool: summary.availablePoolPaise / 100,
  };
}

function dateConditions(field, filters) {
  const condition = {};
  if (filters.from) condition.$gte = filters.from;
  if (filters.to) {
    condition.$lt = new Date(filters.to.getTime() + 86400000);
  }
  return Object.keys(condition).length > 0 ? { [field]: condition } : {};
}

function sourceMatch(groupId, dateField, filters) {
  return {
    groupId,
    ...dateConditions(dateField, filters),
  };
}

function publicSourceFields({
  codeField,
  type,
  dateField,
  amountField = 'amountPaise',
  description,
  paymentMethod,
  referenceCode,
}) {
  return {
    _id: 0,
    transactionId: '$_id',
    transactionCode: {
      $ifNull: [`$${codeField}`, { $toString: '$_id' }],
    },
    type: { $literal: TYPE_LABELS[type] },
    memberId: 1,
    transactionDate: `$${dateField}`,
    amountPaise: `$${amountField}`,
    paymentMethod: paymentMethod ? `$${paymentMethod}` : { $literal: null },
    description,
    referenceCode,
  };
}

function correctionReferenceLookups(groupId) {
  return [
    {
      $lookup: {
        from: Contribution.collection.name,
        let: { referenceId: '$referenceId' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$_id', '$$referenceId'] },
                  { $eq: ['$groupId', groupId] },
                ],
              },
            },
          },
          { $project: { memberId: 1, contributionCode: 1 } },
        ],
        as: 'contributionReference',
      },
    },
    {
      $lookup: {
        from: Loan.collection.name,
        let: { referenceId: '$referenceId' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$_id', '$$referenceId'] },
                  { $eq: ['$groupId', groupId] },
                ],
              },
            },
          },
          { $project: { memberId: 1, loanCode: 1 } },
        ],
        as: 'loanReference',
      },
    },
    {
      $lookup: {
        from: Repayment.collection.name,
        let: { referenceId: '$referenceId' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$_id', '$$referenceId'] },
                  { $eq: ['$groupId', groupId] },
                ],
              },
            },
          },
          { $project: { memberId: 1, repaymentCode: 1 } },
        ],
        as: 'repaymentReference',
      },
    },
    {
      $set: {
        resolvedMemberId: {
          $switch: {
            branches: [
              {
                case: { $eq: ['$referenceModel', 'Contribution'] },
                then: {
                  $arrayElemAt: ['$contributionReference.memberId', 0],
                },
              },
              {
                case: { $eq: ['$referenceModel', 'Loan'] },
                then: { $arrayElemAt: ['$loanReference.memberId', 0] },
              },
              {
                case: { $eq: ['$referenceModel', 'Repayment'] },
                then: {
                  $arrayElemAt: ['$repaymentReference.memberId', 0],
                },
              },
            ],
            default: null,
          },
        },
        resolvedReferenceCode: {
          $switch: {
            branches: [
              {
                case: { $eq: ['$referenceModel', 'Contribution'] },
                then: {
                  $ifNull: [
                    {
                      $arrayElemAt: [
                        '$contributionReference.contributionCode',
                        0,
                      ],
                    },
                    { $toString: '$referenceId' },
                  ],
                },
              },
              {
                case: { $eq: ['$referenceModel', 'Loan'] },
                then: {
                  $ifNull: [
                    { $arrayElemAt: ['$loanReference.loanCode', 0] },
                    { $toString: '$referenceId' },
                  ],
                },
              },
              {
                case: { $eq: ['$referenceModel', 'Repayment'] },
                then: {
                  $ifNull: [
                    { $arrayElemAt: ['$repaymentReference.repaymentCode', 0] },
                    { $toString: '$referenceId' },
                  ],
                },
              },
            ],
            default: { $toString: '$referenceId' },
          },
        },
      },
    },
    {
      $set: {
        memberId: { $ifNull: ['$resolvedMemberId', '$memberId'] },
      },
    },
  ];
}

function repaymentLoanReferenceLookup(groupId) {
  return {
    $lookup: {
      from: Loan.collection.name,
      let: { loanId: '$loanId' },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ['$_id', '$$loanId'] },
                { $eq: ['$groupId', groupId] },
              ],
            },
          },
        },
        { $project: { loanCode: 1 } },
      ],
      as: 'loanReference',
    },
  };
}

function groupLedgerPipeline(groupId, filters, memberId) {
  const sources = [
    {
      type: 'contribution',
      model: Contribution,
      pipeline: [
        {
          $match: sourceMatch(groupId, 'contributionDate', filters),
        },
        {
          $project: publicSourceFields({
            codeField: 'contributionCode',
            type: 'contribution',
            dateField: 'contributionDate',
            description: {
              $ifNull: ['$notes', 'Weekly savings contribution'],
            },
            paymentMethod: 'paymentMethod',
            referenceCode: { $literal: null },
          }),
        },
      ],
    },
    {
      type: 'loan',
      model: Loan,
      pipeline: [
        { $match: sourceMatch(groupId, 'issueDate', filters) },
        {
          $project: {
            ...publicSourceFields({
              codeField: 'transactionCode',
              type: 'loan',
              dateField: 'issueDate',
              amountField: 'principalAmountPaise',
              description: '$purpose',
              paymentMethod: 'paymentMethod',
              referenceCode: {
                $ifNull: ['$loanCode', { $toString: '$_id' }],
              },
            }),
            transactionCode: {
              $ifNull: [
                '$transactionCode',
                { $ifNull: ['$loanCode', { $toString: '$_id' }] },
              ],
            },
          },
        },
      ],
    },
    {
      type: 'repayment',
      model: Repayment,
      pipeline: [
        { $match: sourceMatch(groupId, 'repaymentDate', filters) },
        repaymentLoanReferenceLookup(groupId),
        {
          $project: {
            ...publicSourceFields({
              codeField: 'repaymentCode',
              type: 'repayment',
              dateField: 'repaymentDate',
              description: {
                $ifNull: ['$notes', 'Loan repayment'],
              },
              paymentMethod: 'paymentMethod',
              referenceCode: {
                $ifNull: [
                  { $arrayElemAt: ['$loanReference.loanCode', 0] },
                  { $toString: '$loanId' },
                ],
              },
            }),
          },
        },
      ],
    },
    {
      type: 'correction',
      model: Correction,
      pipeline: [
        { $match: sourceMatch(groupId, 'correctionDate', filters) },
        ...correctionReferenceLookups(groupId),
        {
          $project: {
            _id: 0,
            transactionId: '$_id',
            transactionCode: {
              $ifNull: ['$correctionCode', { $toString: '$_id' }],
            },
            type: { $literal: TYPE_LABELS.correction },
            memberId: 1,
            transactionDate: '$correctionDate',
            amountPaise: 1,
            paymentMethod: { $literal: 'Ledger Adjustment' },
            description: '$reason',
            referenceCode: '$resolvedReferenceCode',
          },
        },
      ],
    },
  ];
  const selectedSources = filters.type
    ? sources.filter((source) => source.type === filters.type)
    : sources;
  const [firstSource, ...additionalSources] = selectedSources;
  const pipeline = [
    ...firstSource.pipeline,
    ...additionalSources.map((source) => ({
      $unionWith: {
        coll: source.model.collection.name,
        pipeline: source.pipeline,
      },
    })),
    {
      $lookup: {
        from: Member.collection.name,
        let: { memberId: '$memberId' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$_id', '$$memberId'] },
                  { $eq: ['$groupId', groupId] },
                ],
              },
            },
          },
          { $project: { memberCode: 1, name: 1 } },
        ],
        as: 'member',
      },
    },
    {
      $unwind: {
        path: '$member',
        preserveNullAndEmptyArrays: true,
      },
    },
  ];

  const postUnionMatch = {};
  if (memberId) postUnionMatch.memberId = memberId;
  if (filters.search) {
    const search = new RegExp(escapeRegex(filters.search), 'i');
    postUnionMatch.$or = [
      { 'member.memberCode': search },
      { 'member.name': search },
    ];
  }
  if (Object.keys(postUnionMatch).length > 0) {
    pipeline.push({ $match: postUnionMatch });
  }

  const sortDirection = filters.sort === 'asc' ? 1 : -1;
  pipeline.push(
    {
      $sort: {
        transactionDate: sortDirection,
        transactionId: sortDirection,
      },
    },
    {
      $facet: {
        entries: [
          { $skip: (filters.page - 1) * filters.limit },
          { $limit: filters.limit },
          {
            $project: {
              _id: 0,
              id: '$transactionCode',
              transactionId: { $toString: '$transactionId' },
              transactionCode: 1,
              type: '$type',
              transactionType: '$type',
              memberId: {
                $ifNull: ['$member.memberCode', { $toString: '$memberId' }],
              },
              memberCode: { $ifNull: ['$member.memberCode', null] },
              memberObjectId: {
                $cond: [
                  { $ne: ['$memberId', null] },
                  { $toString: '$memberId' },
                  null,
                ],
              },
              memberName: { $ifNull: ['$member.name', null] },
              date: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$transactionDate',
                  timezone: 'UTC',
                },
              },
              transactionDate: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$transactionDate',
                  timezone: 'UTC',
                },
              },
              amount: { $divide: ['$amountPaise', 100] },
              paymentMethod: 1,
              description: 1,
              referenceId: { $ifNull: ['$referenceCode', null] },
            },
          },
        ],
        total: [{ $count: 'count' }],
      },
    }
  );
  return { model: firstSource.model, pipeline };
}

async function findMemberForFilter(groupId, identifier) {
  const filter = /^[a-f\d]{24}$/i.test(identifier)
    ? { groupId, _id: identifier }
    : { groupId, memberCode: identifier.toUpperCase() };
  return Member.findOne(filter).select('_id').lean();
}

export async function getGroupFinancialSummary(groupId) {
  const [
    contributionTotals,
    contributionCorrectionTotals,
    repaymentTotals,
    repaymentCorrectionTotals,
  ] = await Promise.all([
    Contribution.aggregate([
      { $match: { groupId } },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
    Correction.aggregate([
      { $match: { groupId, transactionType: 'contribution' } },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
    Repayment.aggregate([
      { $match: { groupId } },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
    Correction.aggregate([
      { $match: { groupId, transactionType: 'repayment' } },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]),
  ]);

  const loanFinancialsPipeline = [
    { $match: { groupId } },
    {
      $lookup: {
        from: Repayment.collection.name,
        let: { loanId: '$_id', groupId: '$groupId' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$loanId', '$$loanId'] },
                  { $eq: ['$groupId', '$$groupId'] },
                ],
              },
            },
          },
          { $project: { _id: 1, amountPaise: 1 } },
        ],
        as: 'repayments',
      },
    },
    {
      $lookup: {
        from: Correction.collection.name,
        let: { loanId: '$_id', groupId: '$groupId' },
        pipeline: [
          {
            $match: {
              referenceModel: 'Loan',
              transactionType: 'loan',
              $expr: {
                $and: [
                  { $eq: ['$referenceId', '$$loanId'] },
                  { $eq: ['$groupId', '$$groupId'] },
                ],
              },
            },
          },
          { $project: { amountPaise: 1 } },
        ],
        as: 'loanCorrections',
      },
    },
    {
      $lookup: {
        from: Correction.collection.name,
        let: {
          repaymentIds: '$repayments._id',
          groupId: '$groupId',
        },
        pipeline: [
          {
            $match: {
              referenceModel: 'Repayment',
              transactionType: 'repayment',
              $expr: {
                $and: [
                  { $eq: ['$groupId', '$$groupId'] },
                  { $in: ['$referenceId', '$$repaymentIds'] },
                ],
              },
            },
          },
          { $project: { amountPaise: 1 } },
        ],
        as: 'repaymentCorrections',
      },
    },
    {
      $project: {
        _id: 0,
        memberId: 1,
        originalPrincipalPaise: '$principalAmountPaise',
        principalAdjustmentsPaise: {
          $sum: '$loanCorrections.amountPaise',
        },
        repaymentPaise: { $sum: '$repayments.amountPaise' },
        repaymentAdjustmentsPaise: {
          $sum: '$repaymentCorrections.amountPaise',
        },
      },
    },
  ];

  let totalOutstandingLoanPaise = 0;
  let totalLoanPrincipalPaise = 0;
  let totalLoansIssued = 0;
  let activeLoansCount = 0;
  const activeBorrowerIds = new Set();
  const cursor = Loan.aggregate(loanFinancialsPipeline)
    .allowDiskUse(true)
    .cursor({ batchSize: 250 });
  for await (const totals of cursor) {
    const financials = calculateLoanFinancialsFromTotals(totals);
    totalOutstandingLoanPaise += financials.outstandingPaise;
    totalLoanPrincipalPaise += totals.originalPrincipalPaise;
    totalLoansIssued += 1;
    if (financials.outstandingPaise > 0) {
      activeLoansCount += 1;
      activeBorrowerIds.add(String(totals.memberId));
    }
  }

  const totalSavingsPaise = calculateSavingsPaiseFromTotals({
    contributionsPaise: contributionTotals[0]?.totalPaise || 0,
    contributionAdjustmentsPaise:
      contributionCorrectionTotals[0]?.totalPaise || 0,
  });
  const totalRepaymentsPaise = Math.max(
    0,
    (repaymentTotals[0]?.totalPaise || 0) +
      (repaymentCorrectionTotals[0]?.totalPaise || 0)
  );
  return {
    totalSavingsPaise,
    totalOutstandingLoanPaise,
    availablePoolPaise: calculateAvailablePoolPaise({
      totalSavingsPaise,
      totalOutstandingLoanPaise,
    }),
    totalRepaymentsPaise,
    totalLoanPrincipalPaise,
    totalLoansIssued,
    activeLoansCount,
    activeBorrowersCount: activeBorrowerIds.size,
  };
}

export async function listGroupLedger({
  groupId,
  filters,
  includeSummary = true,
}) {
  if (!groupId) {
    throw new AppError(403, 'Authenticated admin is not associated with a group.');
  }

  let memberId;
  if (filters.memberIdentifier) {
    const member = await findMemberForFilter(groupId, filters.memberIdentifier);
    if (!member) {
      const summary = includeSummary
        ? await getGroupFinancialSummary(groupId)
        : null;
      return {
        entries: [],
        pagination: {
          page: filters.page,
          limit: filters.limit,
          total: 0,
          totalPages: 0,
        },
        ...(summary ? { summary: publicSummary(summary) } : {}),
      };
    }
    memberId = member._id;
  }

  const { model, pipeline } = groupLedgerPipeline(
    groupId,
    filters,
    memberId
  );
  const [aggregateResult, summary] = await Promise.all([
    model.aggregate(pipeline).allowDiskUse(true).exec(),
    includeSummary ? getGroupFinancialSummary(groupId) : Promise.resolve(null),
  ]);
  const result = aggregateResult[0] || { entries: [], total: [] };
  const total = result.total[0]?.count || 0;

  return {
    entries: result.entries,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
    ...(summary ? { summary: publicSummary(summary) } : {}),
  };
}

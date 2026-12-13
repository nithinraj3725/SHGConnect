import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  Contribution,
  Correction,
  Group,
  Loan,
  Member,
  Repayment,
  User,
} from '../models/index.js';

const objectId = () => new mongoose.Types.ObjectId();
const groupId = objectId();
const userId = objectId();
const memberId = objectId();
const loanId = objectId();
const contributionId = objectId();
const date = new Date('2026-12-12T00:00:00.000Z');
const passwordHash = `$2b$10$${'a'.repeat(53)}`;

function assertReferenceFilter(filter, expected) {
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(filter[key].toString(), value.toString());
  }
}

Loan.exists = async (filter) => {
  assertReferenceFilter(filter, { _id: loanId, memberId, groupId });
  return { _id: loanId };
};
Member.exists = async (filter) => {
  assertReferenceFilter(filter, { _id: memberId, groupId });
  return { _id: memberId };
};
Contribution.exists = async (filter) => {
  assertReferenceFilter(filter, { _id: contributionId, groupId });
  return { _id: contributionId };
};

const validDocuments = [
  new User({
    name: 'Group Leader',
    email: 'leader@example.test',
    phone: '+91 98204 51234',
    passwordHash,
    role: 'admin',
    groupId,
  }),
  new Group({
    name: 'Example SHG',
    groupCode: 'SHG-TEST',
    leaderId: userId,
  }),
  new Member({
    memberCode: 'MEM-TEST-001',
    name: 'Example Member',
    phone: '+91 90000 00000',
    address: 'Example address',
    joiningDate: date,
    groupId,
    weeklyContributionAmountPaise: 50000,
  }),
  new Contribution({
    contributionCode: 'CNT-TEST-001',
    memberId,
    groupId,
    amountPaise: 50000,
    contributionDate: date,
    paymentMethod: 'UPI',
    recordedBy: userId,
  }),
  new Loan({
    loanCode: 'LN-TEST-001',
    transactionCode: 'TXN-LN-TEST-001',
    memberId,
    groupId,
    principalAmountPaise: 1500000,
    interestRate: 12,
    term: { durationMonths: 3, emiFrequency: 'Monthly' },
    issueDate: date,
    status: 'active',
    purpose: 'Example purpose',
    disbursedBy: userId,
  }),
  new Repayment({
    repaymentCode: 'REP-TEST-001',
    loanId,
    memberId,
    groupId,
    amountPaise: 50000,
    repaymentDate: date,
    paymentMethod: 'Cash',
    recordedBy: userId,
  }),
  new Correction({
    correctionCode: 'COR-TEST-001',
    groupId,
    memberId,
    transactionType: 'contribution',
    referenceModel: 'Contribution',
    referenceId: contributionId,
    amountPaise: -100,
    reason: 'Audit adjustment',
    correctionDate: date,
    createdBy: userId,
  }),
];

async function getValidationError(document, options) {
  try {
    await document.validate(options);
    return null;
  } catch (error) {
    return error;
  }
}

for (const document of validDocuments) {
  const error = await getValidationError(document);
  assert.equal(error, null, `${document.constructor.modelName} should validate`);
}

assert.equal(validDocuments[0].toJSON().passwordHash, undefined);
assert.equal(validDocuments[0].phoneNormalized, '9820451234');
assert.equal(validDocuments[0].toJSON().phoneNormalized, undefined);

const invalidContribution = new Contribution({
  memberId,
  groupId,
  amountPaise: 0,
  contributionDate: date,
  recordedBy: userId,
});
assert.ok((await getValidationError(invalidContribution))?.errors.amountPaise);

const invalidMember = new Member({
  memberCode: 'MEM-TEST-002',
  name: 'Example Member',
  phone: '+91 90000 00001',
  address: 'Example address',
  joiningDate: date,
  groupId,
  status: 'pending',
});
assert.ok((await getValidationError(invalidMember))?.errors.status);

const invalidUser = new User({
  name: 'Invalid Role',
  passwordHash: 'plaintext-not-allowed',
  role: 'treasurer',
  groupId,
});
const invalidUserError = await getValidationError(invalidUser);
assert.ok(invalidUserError?.errors.role);
assert.ok(invalidUserError?.errors.passwordHash);

const invalidPhoneUser = new User({
  name: 'Invalid Phone',
  phone: '12345678901234',
  passwordHash,
  role: 'admin',
  groupId,
});
assert.ok((await getValidationError(invalidPhoneUser))?.errors.phone);

const invalidLoan = new Loan({
  memberId,
  groupId,
  principalAmountPaise: 0,
  term: { durationMonths: 3, emiFrequency: 'Daily' },
  issueDate: date,
  purpose: 'Example purpose',
  disbursedBy: userId,
});
const invalidLoanError = await getValidationError(invalidLoan);
assert.ok(invalidLoanError?.errors.principalAmountPaise);
assert.ok(invalidLoanError?.errors['term.emiFrequency']);

const invalidRepayment = new Repayment({
  loanId,
  memberId,
  groupId,
  amountPaise: 0,
  repaymentDate: date,
  paymentMethod: 'Cheque',
  recordedBy: userId,
});
const invalidRepaymentError = await getValidationError(invalidRepayment);
assert.ok(invalidRepaymentError?.errors.amountPaise);
assert.ok(invalidRepaymentError?.errors.paymentMethod);

const invalidCorrection = new Correction({
  groupId,
  transactionType: 'interest',
  referenceModel: 'Loan',
  referenceId: loanId,
  amountPaise: 0,
  reason: 'No',
  correctionDate: date,
  createdBy: userId,
});
const invalidCorrectionError = await getValidationError(invalidCorrection);
assert.ok(invalidCorrectionError?.errors.transactionType);
assert.ok(invalidCorrectionError?.errors.amountPaise);
assert.ok(invalidCorrectionError?.errors.reason);

assert.equal(User.schema.path('passwordHash').options.select, false);
assert.equal(User.schema.path('groupId').options.ref, 'Group');
assert.equal(User.schema.path('memberId').options.ref, 'Member');
assert.equal(Group.schema.path('leaderId').options.ref, 'User');
assert.equal(Member.schema.path('groupId').options.ref, 'Group');
assert.equal(Member.schema.path('userId').options.ref, 'User');
assert.equal(Contribution.schema.path('memberId').options.ref, 'Member');
assert.equal(Contribution.schema.path('recordedBy').options.ref, 'User');
assert.equal(Loan.schema.path('memberId').options.ref, 'Member');
assert.equal(Loan.schema.path('groupId').options.ref, 'Group');
assert.equal(Loan.schema.path('disbursedBy').options.ref, 'User');
assert.equal(Repayment.schema.path('loanId').options.ref, 'Loan');
assert.equal(Repayment.schema.path('memberId').options.ref, 'Member');
assert.equal(Correction.schema.path('referenceId').options.refPath, 'referenceModel');
assert.equal(Contribution.schema.options.strict, 'throw');
assert.equal(Loan.schema.options.timestamps, true);
assert.equal(Correction.schema.options.timestamps.updatedAt, false);
assert.ok(
  Member.schema.indexes().some(([, options]) => options.name === 'member_code_per_group_unique')
);
assert.ok(
  User.schema.indexes().some(([, options]) => options.name === 'user_email_unique')
);
assert.ok(
  User.schema.indexes().some(([, options]) => options.name === 'user_phone_normalized_unique')
);
assert.ok(
  Group.schema.indexes().some(([, options]) => options.name === 'group_code_unique')
);
assert.ok(
  Contribution.schema.indexes().some(
    ([fields]) => fields.groupId === 1 && fields.memberId === 1 && fields.contributionDate === -1
  )
);
assert.ok(
  Loan.schema.indexes().some(
    ([fields]) => fields.groupId === 1 && fields.memberId === 1 && fields.status === 1
  )
);
assert.ok(
  Repayment.schema.indexes().some(
    ([fields]) => fields.groupId === 1 && fields.loanId === 1 && fields.repaymentDate === -1
  )
);
assert.ok(
  Correction.schema.indexes().some(
    ([fields]) => fields.groupId === 1 && fields.referenceId === 1
  )
);

for (const Model of [Contribution, Loan, Repayment, Correction]) {
  const record = new Model();
  await assert.rejects(
    () => record.deleteOne(),
    /Financial records cannot be deleted/
  );
  await assert.rejects(
    () => Model.deleteMany({}).exec(),
    /Financial records cannot be deleted/
  );
}

console.info(`Validated ${validDocuments.length} model schemas without database writes.`);

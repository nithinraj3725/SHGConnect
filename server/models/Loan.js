import mongoose from 'mongoose';
import { paiseAmountField } from './financialFields.js';
import { preventFinancialRecordDeletion } from './financialRecord.js';

const termSchema = new mongoose.Schema(
  {
    durationMonths: {
      type: Number,
      required: true,
      min: 1,
    },
    emiFrequency: {
      type: String,
      enum: ['Weekly', 'Monthly'],
      required: true,
    },
  },
  { _id: false, strict: 'throw' }
);

const loanSchema = new mongoose.Schema(
  {
    loanCode: {
      type: String,
      trim: true,
      uppercase: true,
      immutable: true,
      maxlength: 64,
    },
    transactionCode: {
      type: String,
      trim: true,
      uppercase: true,
      immutable: true,
      maxlength: 64,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
      immutable: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      immutable: true,
    },
    principalAmountPaise: paiseAmountField(),
    interestRate: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      immutable: true,
    },
    term: {
      type: termSchema,
      required: true,
      immutable: true,
    },
    issueDate: {
      type: Date,
      required: true,
      immutable: true,
    },
    dueDate: {
      type: Date,
      immutable: true,
    },
    status: {
      type: String,
      enum: ['active', 'closed'],
      default: 'active',
      required: true,
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
      immutable: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      immutable: true,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Cash', 'Bank Transfer'],
      default: 'Bank Transfer',
      immutable: true,
    },
    disbursedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
  },
  { timestamps: true, strict: 'throw' }
);

loanSchema.index(
  { groupId: 1, loanCode: 1 },
  {
    unique: true,
    partialFilterExpression: { loanCode: { $type: 'string' } },
    name: 'loan_code_per_group_unique',
  }
);
loanSchema.index(
  { groupId: 1, transactionCode: 1 },
  {
    unique: true,
    partialFilterExpression: { transactionCode: { $type: 'string' } },
    name: 'loan_transaction_code_per_group_unique',
  }
);
loanSchema.index({ groupId: 1, memberId: 1, status: 1 });
loanSchema.index({ groupId: 1, issueDate: -1 });
loanSchema.index({ groupId: 1, dueDate: 1 });

preventFinancialRecordDeletion(loanSchema);

const Loan = mongoose.models.Loan || mongoose.model('Loan', loanSchema);

export default Loan;

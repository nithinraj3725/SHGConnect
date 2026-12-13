import mongoose from 'mongoose';
import { paiseAmountField } from './financialFields.js';
import { preventFinancialRecordDeletion } from './financialRecord.js';
import Loan from './Loan.js';
import Member from './Member.js';

const idempotencyKeyPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const repaymentSchema = new mongoose.Schema(
  {
    repaymentCode: {
      type: String,
      trim: true,
      uppercase: true,
      immutable: true,
      maxlength: 64,
    },
    loanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Loan',
      required: true,
      immutable: true,
      validate: {
        validator: async function loanExistsForMember(loanId) {
          return Boolean(
            await Loan.exists({
              _id: loanId,
              memberId: this.memberId,
              groupId: this.groupId,
            })
          );
        },
        message: 'Loan must exist and belong to this member and group.',
      },
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
      immutable: true,
      validate: {
        validator: async function memberExistsInGroup(memberId) {
          return Boolean(
            await Member.exists({
              _id: memberId,
              groupId: this.groupId,
            })
          );
        },
        message: 'Member must exist in this group.',
      },
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      immutable: true,
    },
    amountPaise: paiseAmountField(),
    repaymentDate: {
      type: Date,
      required: true,
      immutable: true,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Cash', 'Bank Transfer'],
      default: 'Cash',
      required: true,
      immutable: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      immutable: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      immutable: true,
      match: idempotencyKeyPattern,
    },
    requestHash: {
      type: String,
      immutable: true,
      required() {
        return typeof this.idempotencyKey === 'string';
      },
      match: /^[a-f\d]{64}$/i,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
  },
  { timestamps: true, strict: 'throw' }
);

repaymentSchema.index(
  { groupId: 1, repaymentCode: 1 },
  {
    unique: true,
    partialFilterExpression: { repaymentCode: { $type: 'string' } },
    name: 'repayment_code_per_group_unique',
  }
);
repaymentSchema.index({ groupId: 1, loanId: 1, repaymentDate: -1 });
repaymentSchema.index({ groupId: 1, memberId: 1, repaymentDate: -1 });
repaymentSchema.index({ groupId: 1, repaymentDate: -1 });
repaymentSchema.index(
  { groupId: 1, recordedBy: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
    name: 'repayment_idempotency_group_user_unique',
  }
);

preventFinancialRecordDeletion(repaymentSchema);

const Repayment =
  mongoose.models.Repayment || mongoose.model('Repayment', repaymentSchema);

export default Repayment;

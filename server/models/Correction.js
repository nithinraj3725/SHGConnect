import mongoose from 'mongoose';
import { paiseAmountField } from './financialFields.js';
import { preventFinancialRecordDeletion } from './financialRecord.js';
import Contribution from './Contribution.js';
import Loan from './Loan.js';
import Member from './Member.js';
import Repayment from './Repayment.js';

const referenceModels = {
  contribution: Contribution,
  loan: Loan,
  repayment: Repayment,
};

const correctionSchema = new mongoose.Schema(
  {
    correctionCode: {
      type: String,
      trim: true,
      uppercase: true,
      immutable: true,
      maxlength: 64,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      immutable: true,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      immutable: true,
      validate: {
        validator: async function memberBelongsToGroup(memberId) {
          if (!memberId) return true;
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
    transactionType: {
      type: String,
      enum: Object.keys(referenceModels),
      required: true,
      immutable: true,
    },
    referenceModel: {
      type: String,
      enum: ['Contribution', 'Loan', 'Repayment'],
      required: true,
      immutable: true,
      validate: {
        validator(value) {
          const expectedModel = {
            contribution: 'Contribution',
            loan: 'Loan',
            repayment: 'Repayment',
          }[this.transactionType];
          return value === expectedModel;
        },
        message: 'referenceModel must match transactionType.',
      },
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'referenceModel',
      required: true,
      immutable: true,
      validate: {
        validator: async function referencedTransactionExists(referenceId) {
          const ReferencedModel = referenceModels[this.transactionType];
          if (!ReferencedModel) return false;
          return Boolean(
            await ReferencedModel.exists({
              _id: referenceId,
              groupId: this.groupId,
            })
          );
        },
        message: 'Referenced financial transaction must exist in this group.',
      },
    },
    // Positive amounts add to the selected ledger category; negative amounts reverse it.
    amountPaise: paiseAmountField({ signed: true }),
    reason: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 1000,
      immutable: true,
    },
    correctionDate: {
      type: Date,
      required: true,
      immutable: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    strict: 'throw',
  }
);

correctionSchema.index(
  { groupId: 1, correctionCode: 1 },
  {
    unique: true,
    partialFilterExpression: { correctionCode: { $type: 'string' } },
    name: 'correction_code_per_group_unique',
  }
);
correctionSchema.index({ groupId: 1, correctionDate: -1 });
correctionSchema.index({ groupId: 1, memberId: 1, correctionDate: -1 });
correctionSchema.index({ groupId: 1, referenceModel: 1, referenceId: 1 });

preventFinancialRecordDeletion(correctionSchema);

const Correction =
  mongoose.models.Correction ||
  mongoose.model('Correction', correctionSchema);

export default Correction;

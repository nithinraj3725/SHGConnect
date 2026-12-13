import mongoose from 'mongoose';
import { paiseAmountField } from './financialFields.js';
import { preventFinancialRecordDeletion } from './financialRecord.js';

const paymentMethods = ['UPI', 'Cash', 'Bank Transfer'];
const idempotencyKeyPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const contributionSchema = new mongoose.Schema(
  {
    contributionCode: {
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
    amountPaise: paiseAmountField(),
    contributionDate: {
      type: Date,
      required: true,
      immutable: true,
    },
    paymentMethod: {
      type: String,
      enum: paymentMethods,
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

contributionSchema.index(
  { groupId: 1, contributionCode: 1 },
  {
    unique: true,
    partialFilterExpression: { contributionCode: { $type: 'string' } },
    name: 'contribution_code_per_group_unique',
  }
);
contributionSchema.index({ groupId: 1, contributionDate: -1 });
contributionSchema.index({ groupId: 1, memberId: 1, contributionDate: -1 });
contributionSchema.index({ memberId: 1, contributionDate: -1 });
contributionSchema.index(
  { groupId: 1, recordedBy: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
    name: 'contribution_idempotency_group_user_unique',
  }
);

preventFinancialRecordDeletion(contributionSchema);

const Contribution =
  mongoose.models.Contribution ||
  mongoose.model('Contribution', contributionSchema);

export default Contribution;

import mongoose from 'mongoose';

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    groupCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    leaderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    loanDisbursementLockVersion: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
  },
  { timestamps: true, strict: 'throw' }
);

groupSchema.index({ groupCode: 1 }, { unique: true, name: 'group_code_unique' });
groupSchema.index({ isActive: 1, name: 1 });
groupSchema.index({ leaderId: 1 });

const Group = mongoose.models.Group || mongoose.model('Group', groupSchema);

export default Group;

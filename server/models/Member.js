import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema(
  {
    memberCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email address is invalid.'],
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    joiningDate: {
      type: Date,
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      required: true,
    },
    weeklyContributionAmountPaise: {
      type: Number,
      min: 1,
      validate: {
        validator: (value) => value === undefined || Number.isSafeInteger(value),
        message: 'Weekly contribution must be a safe integer number of paise.',
      },
    },
    groupRole: {
      type: String,
      trim: true,
      maxlength: 80,
    },
  },
  { timestamps: true, strict: 'throw' }
);

memberSchema.index(
  { groupId: 1, memberCode: 1 },
  { unique: true, name: 'member_code_per_group_unique' }
);
memberSchema.index({ groupId: 1, status: 1, name: 1 });
memberSchema.index({ groupId: 1, phone: 1 });
memberSchema.index({ userId: 1 }, { unique: true, sparse: true, name: 'member_user_unique' });

const Member = mongoose.models.Member || mongoose.model('Member', memberSchema);

export default Member;

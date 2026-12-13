import mongoose from 'mongoose';
import { normalizePhone } from '../utils/phone.js';

const bcryptHashPattern = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email address is invalid.'],
    },
    phone: {
      type: String,
      trim: true,
    },
    phoneNormalized: {
      type: String,
      select: false,
      required: function phoneNumberRequiresNormalizedValue() {
        return Boolean(this.phone);
      },
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
      validate: {
        validator: (value) => bcryptHashPattern.test(value),
        message: 'passwordHash must contain a bcrypt hash.',
      },
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: function memberAccountRequiresMember() {
        return this.role === 'member';
      },
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    timestamps: true,
    strict: 'throw',
    toJSON: {
      transform(_document, result) {
        delete result.passwordHash;
        delete result.phoneNormalized;
        delete result.__v;
        return result;
      },
    },
    toObject: {
      transform(_document, result) {
        delete result.passwordHash;
        delete result.phoneNormalized;
        delete result.__v;
        return result;
      },
    },
  }
);

userSchema.pre('validate', function requireLoginIdentifier() {
  if (!this.email && !this.phone) {
    this.invalidate('email', 'An email address or phone number is required.');
  }

  if (this.phone) {
    const normalizedPhone = normalizePhone(this.phone);
    const phoneDigitCount = this.phone.replace(/\D/g, '').length;
    if (normalizedPhone.length !== 10 || phoneDigitCount > 13) {
      this.invalidate(
        'phone',
        'Phone number must contain 10 to 13 digits including an optional country code.'
      );
    } else {
      this.phoneNormalized = normalizedPhone;
    }
  } else {
    this.phoneNormalized = undefined;
  }
});

userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } },
    name: 'user_email_unique',
  }
);
userSchema.index(
  { phoneNormalized: 1 },
  {
    unique: true,
    partialFilterExpression: { phoneNormalized: { $type: 'string' } },
    name: 'user_phone_normalized_unique',
  }
);
userSchema.index({ groupId: 1, role: 1, isActive: 1 });

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;

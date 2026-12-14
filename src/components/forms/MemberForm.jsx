import { useEffect, useRef, useState } from 'react';
import { AlertCircle, UserPlus, Save } from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { useToast } from '../../context/ToastContext';
import {
  createMember,
  createMemberAccount,
  resetMemberAccountPassword,
  updateMember,
} from '../../services/memberService';
import { getApiErrorMessage } from '../../utils/apiErrorMessage';
import { getTodayISO } from '../../utils/formatters';

export function MemberForm({ existingMember = null, onSuccess, onCancel }) {
  const { settings, notifyOperationsChanged } = useSHG();
  const { showToast } = useToast();
  const isEditing = Boolean(existingMember);

  const [fullName, setFullName] = useState(existingMember?.fullName || '');
  const [phone, setPhone] = useState(existingMember?.phone || '');
  const [address, setAddress] = useState(existingMember?.address || '');
  const [joiningDate, setJoiningDate] = useState(existingMember?.joiningDate || getTodayISO());
  const [weeklyContributionAmount, setWeeklyContributionAmount] = useState(
    String(existingMember?.weeklyContributionAmount ?? settings.weeklyContributionAmount)
  );
  const [status, setStatus] = useState(existingMember?.status || 'Active');
  const [email, setEmail] = useState(existingMember?.email || '');
  const [createLogin, setCreateLogin] = useState(false);
  const [resetLoginPassword, setResetLoginPassword] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    if (existingMember) {
      setFullName(existingMember.fullName);
      setPhone(existingMember.phone);
      setAddress(existingMember.address);
      setJoiningDate(existingMember.joiningDate);
      setWeeklyContributionAmount(String(existingMember.weeklyContributionAmount));
      setStatus(existingMember.status);
      setEmail(existingMember.email || '');
    }
  }, [existingMember]);

  const validate = () => {
    const nextErrors = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErrors.fullName = 'Enter the member full name.';
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      nextErrors.phone = 'Enter a valid 10-digit phone number.';
    }
    if (!address.trim()) {
      nextErrors.address = 'Address is required.';
    }
    if (!joiningDate) {
      nextErrors.joiningDate = 'Joining date is required.';
    }
    const weekly = Number(weeklyContributionAmount);
    if (!weekly || Number.isNaN(weekly) || weekly <= 0) {
      nextErrors.weeklyContributionAmount = 'Enter a positive weekly contribution amount.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (createLogin || resetLoginPassword) {
      if (accountPassword.length < 12) {
        nextErrors.accountPassword = 'Initial password must be at least 12 characters.';
      }
      if (accountPassword !== confirmPassword) {
        nextErrors.confirmPassword = 'Password confirmation does not match.';
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (submitLock.current) return;

    submitLock.current = true;
    setIsSubmitting(true);
    setFormError('');
    const memberInput = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        joiningDate,
        weeklyContributionAmount: Number(weeklyContributionAmount),
        ...(email.trim() ? { email: email.trim() } : {}),
      };

    try {
      if (resetLoginPassword) {
        await resetMemberAccountPassword(existingMember.id, accountPassword);
        showToast({
          type: 'success',
          title: 'Member Password Reset',
          message: `The login password for ${existingMember.fullName} was updated.`,
        });
        onSuccess?.(existingMember);
        return;
      }

      const savedMember = isEditing
        ? await updateMember(existingMember.id, { ...memberInput, status })
        : await createMember(memberInput);
      if (createLogin) {
        await createMemberAccount(savedMember.id, {
          email: email.trim() || undefined,
          phone: phone.trim(),
          password: accountPassword,
        });
      }
      notifyOperationsChanged();
      showToast({
        type: 'success',
        title: isEditing ? 'Member Updated' : 'Member Added',
        message: createLogin
          ? `${savedMember.fullName} (${savedMember.id}) was saved and a login account was created.`
          : `${savedMember.fullName} (${savedMember.id}) has been saved.`,
      });
      onSuccess?.(savedMember);
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Could not save this member.'));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <div role="alert" className="rounded-xl border border-[#C85C55]/25 bg-[#C85C55]/8 px-3.5 py-2.5 text-xs text-[#C85C55]">
          {formError}
        </div>
      )}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
          Full Name <span className="text-[#C85C55]">*</span>
        </label>
        <input
          type="text"
          placeholder="e.g. Seema Kulkarni"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            setErrors((prev) => ({ ...prev, fullName: undefined }));
          }}
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
            errors.fullName ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
          }`}
        />
        {errors.fullName && (
          <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
            <AlertCircle className="h-3.5 w-3.5" /> {errors.fullName}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Phone Number <span className="text-[#C85C55]">*</span>
          </label>
          <input
            type="tel"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setErrors((prev) => ({ ...prev, phone: undefined }));
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
              errors.phone ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          />
          {errors.phone && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.phone}
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Joining Date <span className="text-[#C85C55]">*</span>
          </label>
          <input
            type="date"
            value={joiningDate}
            onChange={(e) => {
              setJoiningDate(e.target.value);
              setErrors((prev) => ({ ...prev, joiningDate: undefined }));
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
              errors.joiningDate ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
          Address <span className="text-[#C85C55]">*</span>
        </label>
        <input
          type="text"
          placeholder="House / Ward / Village / City"
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
            setErrors((prev) => ({ ...prev, address: undefined }));
          }}
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
            errors.address ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
          }`}
        />
        {errors.address && (
          <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
            <AlertCircle className="h-3.5 w-3.5" /> {errors.address}
          </p>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
          Email Address
        </label>
        <input
          type="email"
          placeholder="member@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
            errors.email ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
          }`}
        />
        {errors.email && (
          <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
            <AlertCircle className="h-3.5 w-3.5" /> {errors.email}
          </p>
        )}
      </div>

      {isEditing && !existingMember?.hasLoginAccount && (
        <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 p-3.5">
          <label className="flex items-center gap-2 text-xs font-semibold text-[#26352F]">
            <input
              type="checkbox"
              checked={createLogin}
              onChange={(e) => setCreateLogin(e.target.checked)}
              className="h-4 w-4 accent-[#123D35]"
            />
            Create a member login account
          </label>
          {createLogin && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Initial Password
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#123D35]"
                />
                {errors.accountPassword && (
                  <p className="mt-1 text-xs text-[#C85C55]">{errors.accountPassword}</p>
                )}
                {isEditing && existingMember?.hasLoginAccount && (
                  <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 p-3.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#26352F]">
                      <input
                        type="checkbox"
                        checked={resetLoginPassword}
                        onChange={(e) => setResetLoginPassword(e.target.checked)}
                        className="h-4 w-4 accent-[#123D35]"
                      />
                      Reset member login password
                    </label>
                    {resetLoginPassword && (
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                            New Password
                          </label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={accountPassword}
                            onChange={(e) => setAccountPassword(e.target.value)}
                            className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#123D35]"
                          />
                          {errors.accountPassword && (
                            <p className="mt-1 text-xs text-[#C85C55]">{errors.accountPassword}</p>
                          )}
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                            Confirm New Password
                          </label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#123D35]"
                          />
                          {errors.confirmPassword && (
                            <p className="mt-1 text-xs text-[#C85C55]">{errors.confirmPassword}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Confirm Password
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#123D35]"
                />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-[#C85C55]">{errors.confirmPassword}</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-4 ${isEditing ? 'sm:grid-cols-2' : ''}`}>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Weekly Contribution Amount (₹) <span className="text-[#C85C55]">*</span>
          </label>
          <input
            type="number"
            min="50"
            step="50"
            value={weeklyContributionAmount}
            onChange={(e) => {
              setWeeklyContributionAmount(e.target.value);
              setErrors((prev) => ({ ...prev, weeklyContributionAmount: undefined }));
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none transition-colors focus:border-[#123D35] ${
              errors.weeklyContributionAmount ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          />
          {errors.weeklyContributionAmount && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.weeklyContributionAmount}
            </p>
          )}
        </div>

        {isEditing && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Membership Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35]"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#E8E9E3] bg-white px-4 py-2.5 text-xs font-medium text-[#26352F] transition-colors hover:bg-[#F6F4ED]"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2C26]"
        >
          {isSubmitting ? 'Saving…' : resetLoginPassword ? (
            'Reset Password'
          ) : isEditing ? (
            <>
              <Save className="h-4 w-4 text-[#C6A66B]" /> Save Changes
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4 text-[#C6A66B]" /> Add Member
            </>
          )}
        </button>
      </div>
    </form>
  );
}

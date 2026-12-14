import { useEffect, useRef, useState } from 'react';
import { AlertCircle, UserPlus, Save } from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { useToast } from '../../context/ToastContext';
import { createMember, updateMember } from '../../services/memberService';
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
      };

    try {
      const savedMember = isEditing
        ? await updateMember(existingMember.id, { ...memberInput, status })
        : await createMember(memberInput);
      notifyOperationsChanged();
      showToast({
        type: 'success',
        title: isEditing ? 'Member Updated' : 'Member Added',
        message: `${savedMember.fullName} (${savedMember.id}) has been saved.`,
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
          {isSubmitting ? 'Saving…' : isEditing ? (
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

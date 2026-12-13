import { useEffect, useState } from 'react';
import { PiggyBank, AlertCircle } from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { formatCurrency, getTodayISO } from '../../utils/formatters';
import { getMemberSavings } from '../../utils/finance';
import { ConfirmDialog } from '../ui/Modal';

export function ContributionForm({ defaultMemberId = '', onSuccess, onCancel }) {
  const { members, contributions, corrections, settings, recordContribution } = useSHG();
  const activeMembers = members.filter((m) => m.status === 'Active');

  const [memberId, setMemberId] = useState(defaultMemberId);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [remarks, setRemarks] = useState('');
  const [errors, setErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (defaultMemberId) {
      setMemberId(defaultMemberId);
      const m = members.find((item) => item.id === defaultMemberId);
      if (m) setAmount(String(m.weeklyContributionAmount || settings.weeklyContributionAmount));
    }
  }, [defaultMemberId, members, settings.weeklyContributionAmount]);

  const handleMemberChange = (nextId) => {
    setMemberId(nextId);
    setErrors((prev) => ({ ...prev, memberId: undefined }));
    const m = members.find((item) => item.id === nextId);
    if (m && !amount) {
      setAmount(String(m.weeklyContributionAmount || settings.weeklyContributionAmount));
    } else if (m) {
      setAmount(String(m.weeklyContributionAmount || settings.weeklyContributionAmount));
    }
  };

  const selectedMember = members.find((m) => m.id === memberId);
  const selectedMemberSavings = selectedMember
    ? getMemberSavings(selectedMember.id, contributions, corrections)
    : 0;

  const validate = () => {
    const nextErrors = {};
    if (!memberId) nextErrors.memberId = 'Please select a member.';
    const num = Number(amount);
    if (!amount || Number.isNaN(num) || num <= 0) {
      nextErrors.amount = 'Enter a valid contribution amount greater than ₹0.';
    }
    if (!date) nextErrors.date = 'Contribution date is required.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setConfirmOpen(true);
  };

  const handleConfirm = () => {
    const res = recordContribution({
      memberId,
      amount: Number(amount),
      date,
      paymentMethod,
      remarks,
    });
    setConfirmOpen(false);
    if (res.success) {
      setAmount('');
      setRemarks('');
      if (!defaultMemberId) setMemberId('');
      onSuccess?.(res.record);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Select Member <span className="text-[#C85C55]">*</span>
          </label>
          <select
            value={memberId}
            onChange={(e) => handleMemberChange(e.target.value)}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
              errors.memberId ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          >
            <option value="">Choose an active member...</option>
            {activeMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.id}) — Weekly: ₹{m.weeklyContributionAmount}
              </option>
            ))}
          </select>
          {errors.memberId && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.memberId}
            </p>
          )}
          {selectedMember && (
            <div className="mt-2 flex items-center justify-between rounded-xl bg-[#F6F4ED] px-3 py-2 text-xs">
              <span className="text-[#77817A]">Current Member Savings</span>
              <span className="font-semibold text-[#123D35] tabular-nums">
                {formatCurrency(selectedMemberSavings)}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Contribution Amount (₹) <span className="text-[#C85C55]">*</span>
            </label>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="e.g. 500"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none transition-colors focus:border-[#123D35] ${
                errors.amount ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
              }`}
            />
            {errors.amount && (
              <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
                <AlertCircle className="h-3.5 w-3.5" /> {errors.amount}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Contribution Date <span className="text-[#C85C55]">*</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
                errors.date ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
              }`}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Payment Method
          </label>
          <div className="grid grid-cols-3 gap-2">
            {['UPI', 'Cash', 'Bank Transfer'].map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  paymentMethod === method
                    ? 'border-[#123D35] bg-[#123D35] text-white'
                    : 'border-[#E8E9E3] bg-white text-[#26352F] hover:bg-[#F6F4ED]'
                }`}
              >
                {method}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Remarks (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Weekly meeting contribution"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35]"
          />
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
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2C26]"
          >
            <PiggyBank className="h-4 w-4 text-[#C6A66B]" />
            Record Contribution
          </button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm Savings Contribution"
        message="Please review the contribution details before adding this entry to the group ledger."
        confirmLabel="Confirm Contribution"
        details={[
          { label: 'Member', value: selectedMember ? `${selectedMember.fullName} (${selectedMember.id})` : '—' },
          { label: 'Amount', value: formatCurrency(Number(amount || 0)) },
          { label: 'Date', value: date },
          { label: 'Payment Method', value: paymentMethod },
        ]}
      />
    </>
  );
}

import { useState } from 'react';
import { AlertCircle, FileDiff } from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { formatCurrency, getTodayISO } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/Modal';

export function CorrectionForm({ defaultRefId = '', onSuccess, onCancel }) {
  const { members, loans, ledger, recordCorrection } = useSHG();

  const [originalTransactionId, setOriginalTransactionId] = useState(defaultRefId);
  const [affectsCategory, setAffectsCategory] = useState('contribution');
  const [memberId, setMemberId] = useState('');
  const [loanId, setLoanId] = useState('');
  const [direction, setDirection] = useState('deduct'); // 'deduct' | 'add'
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleSelectReference = (txId) => {
    setOriginalTransactionId(txId);
    const match = ledger.find((e) => e.id === txId);
    if (match) {
      setMemberId(match.memberId || '');
      if (match.type === 'Contribution') setAffectsCategory('contribution');
      else if (match.type === 'Repayment') {
        setAffectsCategory('repayment');
        setLoanId(match.referenceId || '');
      } else if (match.type === 'Loan Disbursement') {
        setAffectsCategory('loan');
        setLoanId(match.referenceId || '');
      }
    }
  };

  const signedAmount =
    direction === 'deduct' ? -Math.abs(Number(amount || 0)) : Math.abs(Number(amount || 0));

  const validate = () => {
    const next = {};
    if (!originalTransactionId.trim()) {
      next.originalTransactionId = 'Select or enter the original Transaction ID.';
    }
    const num = Number(amount);
    if (!amount || Number.isNaN(num) || num <= 0) {
      next.amount = 'Enter a positive adjustment amount.';
    }
    if (!reason.trim() || reason.trim().length < 5) {
      next.reason = 'Provide a clear audit reason (minimum 5 characters).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setConfirmOpen(true);
  };

  const handleConfirm = () => {
    const res = recordCorrection({
      originalTransactionId,
      memberId: memberId || null,
      loanId: affectsCategory !== 'contribution' ? loanId || null : null,
      affectsCategory,
      adjustmentAmount: signedAmount,
      date,
      reason,
    });
    setConfirmOpen(false);
    if (res.success) {
      onSuccess?.(res.record);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[#D49B42]/30 bg-[#D49B42]/8 px-3.5 py-2.5 text-xs text-[#7D5817]">
          Financial records are immutable and cannot be deleted. Corrections are recorded as separate audit entries referencing the original transaction.
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Reference Transaction ID <span className="text-[#C85C55]">*</span>
          </label>
          <select
            value={originalTransactionId}
            onChange={(e) => handleSelectReference(e.target.value)}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
              errors.originalTransactionId ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          >
            <option value="">Select transaction to adjust...</option>
            {ledger
              .filter((e) => e.type !== 'Correction')
              .slice(0, 40)
              .map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.id} — {entry.memberName} ({entry.type}: {formatCurrency(entry.amount)})
                </option>
              ))}
          </select>
          {errors.originalTransactionId && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.originalTransactionId}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Ledger Category
            </label>
            <select
              value={affectsCategory}
              onChange={(e) => setAffectsCategory(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="contribution">Savings Contribution</option>
              <option value="repayment">Loan Repayment</option>
              <option value="loan">Loan Principal</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Member
            </label>
            <select
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="">Select member...</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.id})
                </option>
              ))}
            </select>
          </div>
        </div>

        {affectsCategory !== 'contribution' && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Related Loan ID
            </label>
            <select
              value={loanId}
              onChange={(e) => setLoanId(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="">Select loan...</option>
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.id} ({formatCurrency(l.principalAmount)})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Adjustment Type
            </label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="deduct">Deduct (−)</option>
              <option value="add">Credit (+)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Amount (₹) <span className="text-[#C85C55]">*</span>
            </label>
            <input
              type="number"
              min="1"
              placeholder="e.g. 500"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none focus:border-[#123D35] ${
                errors.amount ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
              }`}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Correction Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Audit Reason <span className="text-[#C85C55]">*</span>
          </label>
          <input
            type="text"
            placeholder="e.g. Duplicate cash entry reversal"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErrors((prev) => ({ ...prev, reason: undefined }));
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35] ${
              errors.reason ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          />
          {errors.reason && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.reason}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[#E8E9E3] bg-white px-4 py-2.5 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D49B42] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#BE8833]"
          >
            <FileDiff className="h-4 w-4" />
            Post Correction Entry
          </button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm Audit Correction"
        message="This will append a permanent correction entry to the financial ledger."
        confirmLabel="Post Correction"
        tone="warning"
        details={[
          { label: 'Reference ID', value: originalTransactionId },
          { label: 'Category', value: affectsCategory.toUpperCase() },
          { label: 'Net Adjustment', value: formatCurrency(signedAmount) },
          { label: 'Reason', value: reason },
        ]}
      />
    </>
  );
}

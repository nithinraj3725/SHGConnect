import { useEffect, useState } from 'react';
import { AlertCircle, Landmark, ShieldCheck } from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { formatCurrency, getTodayISO } from '../../utils/formatters';
import {
  getLoanOutstanding,
  getMemberActiveLoan,
  validateLoanDisbursement,
} from '../../utils/finance';
import { ConfirmDialog } from '../ui/Modal';

export function LoanDisbursementForm({ defaultMemberId = '', onSuccess, onCancel }) {
  const {
    members,
    loans,
    repayments,
    contributions,
    corrections,
    kpis,
    settings,
    disburseLoan,
  } = useSHG();

  const [memberId, setMemberId] = useState(defaultMemberId);
  const [amount, setAmount] = useState('');
  const [issueDate, setIssueDate] = useState(getTodayISO());
  const [interestRate, setInterestRate] = useState(String(settings.defaultInterestRate ?? 12));
  const [durationMonths, setDurationMonths] = useState('6');
  const [emiFrequency, setEmiFrequency] = useState('Monthly');
  const [purpose, setPurpose] = useState('');
  const [errors, setErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (defaultMemberId) setMemberId(defaultMemberId);
  }, [defaultMemberId]);

  const activeMembers = members.filter((m) => m.status === 'Active');
  const selectedMember = members.find((m) => m.id === memberId);
  const existingActiveLoan = memberId
    ? getMemberActiveLoan(memberId, loans, repayments, corrections)
    : null;
  const existingBalance = existingActiveLoan
    ? getLoanOutstanding(existingActiveLoan, repayments, corrections)
    : 0;

  const liveValidation = validateLoanDisbursement({
    memberId,
    amount: amount || 0,
    members,
    loans,
    repayments,
    contributions,
    corrections,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateLoanDisbursement({
      memberId,
      amount,
      members,
      loans,
      repayments,
      contributions,
      corrections,
    });

    const nextErrors = { ...validation.errors };
    if (!issueDate) nextErrors.issueDate = 'Loan issue date is required.';
    if (!purpose.trim()) nextErrors.purpose = 'Please specify the purpose of the loan.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setConfirmOpen(true);
  };

  const handleConfirm = () => {
    const res = disburseLoan({
      memberId,
      amount: Number(amount),
      issueDate,
      interestRate,
      durationMonths,
      emiFrequency,
      purpose,
    });
    setConfirmOpen(false);
    if (res.success) {
      setAmount('');
      setPurpose('');
      if (!defaultMemberId) setMemberId('');
      setErrors({});
      onSuccess?.(res.record);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Available Loan Pool Banner */}
        <div className="flex items-center justify-between rounded-xl border border-[#C6A66B]/35 bg-[#F6F4ED] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#123D35] text-[#C6A66B]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium tracking-wide text-[#77817A] uppercase">
                Available Group Loan Pool
              </p>
              <p className="text-xs text-[#77817A]">
                Total Savings ({formatCurrency(kpis.totalSavings)}) − Outstanding Loans ({formatCurrency(kpis.totalOutstandingLoans)})
              </p>
            </div>
          </div>
          <span className="text-lg font-bold text-[#123D35] tabular-nums">
            {formatCurrency(kpis.availablePool)}
          </span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Select Member <span className="text-[#C85C55]">*</span>
          </label>
          <select
            value={memberId}
            onChange={(e) => {
              setMemberId(e.target.value);
              setErrors((prev) => ({ ...prev, memberId: undefined }));
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
              errors.memberId || existingActiveLoan ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          >
            <option value="">Choose eligible member...</option>
            {activeMembers.map((m) => {
              const activeLoan = getMemberActiveLoan(m.id, loans, repayments, corrections);
              return (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.id}) {activeLoan ? '— [Has Active Loan]' : '— Eligible'}
                </option>
              );
            })}
          </select>

          {existingActiveLoan && (
            <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#C85C55]/25 bg-[#C85C55]/8 px-3.5 py-2.5 text-xs text-[#C85C55]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Ineligible:</strong> {selectedMember?.fullName} already has an active unpaid loan ({existingActiveLoan.id}) with a balance of{' '}
                <strong className="tabular-nums">{formatCurrency(existingBalance)}</strong>. Only one active unpaid loan is allowed per member.
              </span>
            </div>
          )}

          {!existingActiveLoan && errors.memberId && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.memberId}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Loan Amount (₹) <span className="text-[#C85C55]">*</span>
            </label>
            <input
              type="number"
              min="1"
              step="100"
              placeholder={`Max ${formatCurrency(kpis.availablePool)}`}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none transition-colors focus:border-[#123D35] ${
                errors.amount || (amount && Number(amount) > kpis.availablePool)
                  ? 'border-[#C85C55]'
                  : 'border-[#E8E9E3]'
              }`}
            />
            {(errors.amount || (amount && Number(amount) > kpis.availablePool)) && (
              <p className="mt-1 flex items-start gap-1 text-xs text-[#C85C55]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{errors.amount || liveValidation.errors.amount}</span>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Loan Date <span className="text-[#C85C55]">*</span>
            </label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => {
                setIssueDate(e.target.value);
                setErrors((prev) => ({ ...prev, issueDate: undefined }));
              }}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Interest Rate (% p.a.)
            </label>
            <input
              type="number"
              min="0"
              max="36"
              step="0.5"
              placeholder="Optional"
              value={interestRate}
              onChange={(e) => setInterestRate(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none transition-colors focus:border-[#123D35]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Duration (Months)
            </label>
            <select
              value={durationMonths}
              onChange={(e) => setDurationMonths(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35]"
            >
              {[3, 6, 9, 10, 12, 18, 24].map((m) => (
                <option key={m} value={m}>
                  {m} Months
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              EMI Frequency
            </label>
            <select
              value={emiFrequency}
              onChange={(e) => setEmiFrequency(e.target.value)}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35]"
            >
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Purpose of Loan <span className="text-[#C85C55]">*</span>
          </label>
          <input
            type="text"
            placeholder="e.g. Tailoring machine purchase or grocery inventory"
            value={purpose}
            onChange={(e) => {
              setPurpose(e.target.value);
              setErrors((prev) => ({ ...prev, purpose: undefined }));
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
              errors.purpose ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          />
          {errors.purpose && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.purpose}
            </p>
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
            disabled={Boolean(existingActiveLoan)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2C26] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Landmark className="h-4 w-4 text-[#C6A66B]" />
            Disburse Loan
          </button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm Loan Disbursement"
        message="This disbursement will reduce the Available Group Loan Pool and create an active loan record."
        confirmLabel="Approve & Disburse"
        tone="warning"
        details={[
          { label: 'Borrower', value: selectedMember ? `${selectedMember.fullName} (${selectedMember.id})` : '—' },
          { label: 'Principal Amount', value: formatCurrency(Number(amount || 0)) },
          { label: 'Pool After Disbursement', value: formatCurrency(Math.max(0, kpis.availablePool - Number(amount || 0))) },
          { label: 'Terms', value: `${durationMonths} mos · ${emiFrequency} · ${interestRate || 0}% p.a.` },
        ]}
      />
    </>
  );
}

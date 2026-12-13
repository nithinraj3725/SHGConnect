import { useEffect, useState } from 'react';
import { AlertCircle, Receipt } from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { formatCurrency, getTodayISO } from '../../utils/formatters';
import { getLoanOutstanding, validateRepayment } from '../../utils/finance';
import { ConfirmDialog } from '../ui/Modal';

export function RepaymentForm({ defaultLoanId = '', onSuccess, onCancel }) {
  const { members, loans, repayments, corrections, recordRepayment } = useSHG();

  const activeLoans = loans
    .map((loan) => {
      const outstanding = getLoanOutstanding(loan, repayments, corrections);
      const member = members.find((m) => m.id === loan.memberId);
      return {
        ...loan,
        outstanding,
        memberName: member?.fullName || loan.memberId,
      };
    })
    .filter((l) => l.outstanding > 0);

  const [loanId, setLoanId] = useState(defaultLoanId);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [remarks, setRemarks] = useState('');
  const [errors, setErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (defaultLoanId) setLoanId(defaultLoanId);
  }, [defaultLoanId]);

  const selectedLoan = activeLoans.find((l) => l.id === loanId) || null;
  const outstandingBalance = selectedLoan ? selectedLoan.outstanding : 0;

  const liveValidation = validateRepayment({
    loanId,
    amount: amount || 0,
    loans,
    repayments,
    corrections,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateRepayment({
      loanId,
      amount,
      loans,
      repayments,
      corrections,
    });
    const nextErrors = { ...validation.errors };
    if (!date) nextErrors.date = 'Repayment date is required.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setConfirmOpen(true);
  };

  const handleConfirm = () => {
    const res = recordRepayment({
      loanId,
      amount: Number(amount),
      date,
      paymentMethod,
      remarks,
    });
    setConfirmOpen(false);
    if (res.success) {
      setAmount('');
      setRemarks('');
      if (!defaultLoanId) setLoanId('');
      setErrors({});
      onSuccess?.(res.record);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
            Select Active Loan <span className="text-[#C85C55]">*</span>
          </label>
          <select
            value={loanId}
            onChange={(e) => {
              setLoanId(e.target.value);
              setErrors((prev) => ({ ...prev, loanId: undefined, amount: undefined }));
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35] ${
              errors.loanId ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
            }`}
          >
            <option value="">
              {activeLoans.length === 0 ? 'No active unpaid loans' : 'Choose an active loan...'}
            </option>
            {activeLoans.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id} — {l.memberName} (Balance: {formatCurrency(l.outstanding)})
              </option>
            ))}
          </select>
          {errors.loanId && (
            <p className="mt-1 flex items-center gap-1 text-xs text-[#C85C55]">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.loanId}
            </p>
          )}
        </div>

        {/* Auto-populated Member Name & Outstanding Balance */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/80 p-3.5 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[#77817A] uppercase">
              Member Name
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#26352F]">
              {selectedLoan ? selectedLoan.memberName : '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[#77817A] uppercase">
              Outstanding Loan Balance
            </p>
            <p className="mt-0.5 text-sm font-bold text-[#123D35] tabular-nums">
              {selectedLoan ? formatCurrency(outstandingBalance) : '—'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="block text-xs font-medium text-[#26352F]">
                Repayment Amount (₹) <span className="text-[#C85C55]">*</span>
              </label>
              {selectedLoan && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(outstandingBalance));
                    setErrors((prev) => ({ ...prev, amount: undefined }));
                  }}
                  className="text-[11px] font-semibold text-[#123D35] hover:underline"
                >
                  Pay Full ({formatCurrency(outstandingBalance)})
                </button>
              )}
            </div>
            <input
              type="number"
              min="1"
              step="1"
              placeholder={selectedLoan ? `Max ${formatCurrency(outstandingBalance)}` : 'Enter amount'}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none transition-colors focus:border-[#123D35] ${
                errors.amount || (selectedLoan && Number(amount) > outstandingBalance)
                  ? 'border-[#C85C55]'
                  : 'border-[#E8E9E3]'
              }`}
            />
            {(errors.amount || (selectedLoan && Number(amount) > outstandingBalance)) && (
              <p className="mt-1 flex items-start gap-1 text-xs text-[#C85C55]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{errors.amount || liveValidation.errors.amount}</span>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
              Repayment Date <span className="text-[#C85C55]">*</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none transition-colors focus:border-[#123D35]"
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
            placeholder="e.g. Monthly EMI installment"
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
            disabled={activeLoans.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2C26] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Receipt className="h-4 w-4 text-[#C6A66B]" />
            Record Repayment
          </button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm Loan Repayment"
        message="This repayment will reduce the borrower's outstanding balance and increase the Available Loan Pool."
        confirmLabel="Confirm Repayment"
        details={[
          { label: 'Loan ID', value: selectedLoan?.id || '—' },
          { label: 'Member', value: selectedLoan?.memberName || '—' },
          { label: 'Repayment Amount', value: formatCurrency(Number(amount || 0)) },
          {
            label: 'Remaining Balance',
            value: formatCurrency(Math.max(0, outstandingBalance - Number(amount || 0))),
          },
        ]}
      />
    </>
  );
}

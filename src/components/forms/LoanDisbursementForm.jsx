import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Landmark, ShieldCheck } from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { useToast } from '../../context/ToastContext';
import { getAdminDashboard } from '../../services/dashboardService';
import { createLoan, getMemberLoans } from '../../services/loanService';
import { listMembers } from '../../services/memberService';
import { useIdempotencyKey } from '../../hooks/useIdempotencyKey';
import { getApiErrorMessage } from '../../utils/apiErrorMessage';
import { formatCurrency, getTodayISO } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/Modal';

export function LoanDisbursementForm({ defaultMemberId = '', onSuccess, onCancel }) {
  const { settings, operationsVersion, notifyOperationsChanged } = useSHG();
  const { showToast } = useToast();
  const [getIdempotencyKey, resetIdempotencyKey] = useIdempotencyKey();

  const [activeMembers, setActiveMembers] = useState([]);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [memberId, setMemberId] = useState(defaultMemberId);
  const [memberLoans, setMemberLoans] = useState([]);
  const [memberLoansLoading, setMemberLoansLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [issueDate, setIssueDate] = useState(getTodayISO());
  const [interestRate, setInterestRate] = useState(String(settings.defaultInterestRate ?? 12));
  const [durationMonths, setDurationMonths] = useState('6');
  const [emiFrequency, setEmiFrequency] = useState('Monthly');
  const [purpose, setPurpose] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setDataLoading(true);
    Promise.all([
      listMembers({ page: 1, limit: 100, status: 'active' }, { signal: controller.signal }),
      getAdminDashboard({}, { signal: controller.signal }),
    ])
      .then(([memberResult, dashboard]) => {
        setActiveMembers(memberResult.members);
        setDashboardSummary(dashboard.summary);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setFormError(getApiErrorMessage(error, 'Could not load loan eligibility data.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDataLoading(false);
      });
    return () => controller.abort();
  }, [operationsVersion]);

  useEffect(() => {
    if (defaultMemberId) setMemberId(defaultMemberId);
  }, [defaultMemberId]);

  useEffect(() => {
    if (!memberId) {
      setMemberLoans([]);
      setMemberLoansLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setFormError('');
    setMemberLoans([]);
    setMemberLoansLoading(true);
    getMemberLoans(memberId, { page: 1, limit: 100 }, { signal: controller.signal })
      .then(({ loans }) => setMemberLoans(loans))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setFormError(getApiErrorMessage(error, 'Could not load this member’s loan history.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setMemberLoansLoading(false);
      });
    return () => controller.abort();
  }, [memberId]);

  const selectedMember = activeMembers.find((member) => member.id === memberId);
  const existingActiveLoan = memberLoans.find((loan) => loan.outstanding > 0);
  const existingBalance = existingActiveLoan?.outstanding || 0;
  const availablePool = dashboardSummary?.availableLoanPool;

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!memberId) nextErrors.memberId = 'Please select a member.';
    if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      nextErrors.amount = 'Enter a positive loan amount.';
    }
    if (!issueDate) nextErrors.issueDate = 'Loan issue date is required.';
    if (!purpose.trim()) nextErrors.purpose = 'Please specify the purpose of the loan.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (submitLock.current || dataLoading || memberLoansLoading) return;
    submitLock.current = true;
    setIsSubmitting(true);
    setFormError('');
    const loan = {
      memberId,
      amount: Number(amount),
      issueDate,
      interestRate,
      durationMonths,
      emiFrequency,
      purpose,
      paymentMethod: 'Bank Transfer',
    };

    try {
      const key = getIdempotencyKey(loan);
      const savedLoan = await createLoan(loan, key);
      resetIdempotencyKey();
      notifyOperationsChanged();
      showToast({
        type: 'success',
        title: 'Loan Disbursed',
        message: `${formatCurrency(savedLoan.principalAmount)} disbursed to ${savedLoan.memberName || memberId} (${savedLoan.id}).`,
      });
      setConfirmOpen(false);
      setAmount('');
      setPurpose('');
      if (!defaultMemberId) setMemberId('');
      setErrors({});
      onSuccess?.(savedLoan);
    } catch (error) {
      setConfirmOpen(false);
      setFormError(getApiErrorMessage(error, 'Could not disburse this loan.'));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div role="alert" className="rounded-xl border border-[#C85C55]/25 bg-[#C85C55]/8 px-3.5 py-2.5 text-xs text-[#C85C55]">
            {formError}
          </div>
        )}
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
                {dashboardSummary
                  ? `Total Savings (${formatCurrency(dashboardSummary.totalSavings)}) − Outstanding Loans (${formatCurrency(dashboardSummary.totalOutstandingLoans)})`
                  : 'Loading backend financial summary…'}
              </p>
            </div>
          </div>
          <span className="text-lg font-bold text-[#123D35] tabular-nums">
            {availablePool === undefined ? '—' : formatCurrency(availablePool)}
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
            <option value="">{dataLoading ? 'Loading eligible members…' : 'Choose eligible member...'}</option>
            {activeMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName} ({member.id})
              </option>
            ))}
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
              min="0.01"
              step="0.01"
              placeholder="Enter requested amount"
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
              <p className="mt-1 flex items-start gap-1 text-xs text-[#C85C55]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{errors.amount}</span>
              </p>
            )}
            <p className="mt-1 text-[11px] text-[#77817A]">
              The server validates the available pool and outstanding-loan rules before disbursement.
            </p>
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
            disabled={isSubmitting || dataLoading || memberLoansLoading || !availablePool || Boolean(existingActiveLoan)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2C26] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Landmark className="h-4 w-4 text-[#C6A66B]" />
            {isSubmitting ? 'Submitting…' : 'Disburse Loan'}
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
        confirmDisabled={isSubmitting}
        details={[
          { label: 'Borrower', value: selectedMember ? `${selectedMember.fullName} (${selectedMember.id})` : '—' },
          { label: 'Principal Amount', value: formatCurrency(Number(amount || 0)) },
          { label: 'Available Pool Before Disbursement', value: availablePool === undefined ? '—' : formatCurrency(availablePool) },
          { label: 'Terms', value: `${durationMonths} mos · ${emiFrequency} · ${interestRate || 0}% p.a.` },
        ]}
      />
    </>
  );
}

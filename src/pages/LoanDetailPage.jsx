import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Landmark, Percent, Receipt, User } from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { getLoan, getLoanRepayments } from '../services/loanService';
import { getApiErrorMessage } from '../utils/apiErrorMessage';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Card } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';

export function LoanDetailPage() {
  const { loanId } = useParams();
  const { openQuickModal, operationsVersion } = useSHG();
  const [loan, setLoan] = useState(null);
  const [loanRepayments, setLoanRepayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([
      getLoan(loanId, { signal: controller.signal }),
      getLoanRepayments(loanId, { page: 1, limit: 100 }, { signal: controller.signal }),
    ])
      .then(([loanRecord, repaymentResult]) => {
        setLoan(loanRecord);
        setLoanRepayments(repaymentResult.repayments);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          setError(getApiErrorMessage(requestError, 'Could not load this loan.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loanId, operationsVersion, retryVersion]);

  if (loading) {
    return <LoadingState message="Loading loan details..." />;
  }

  if (error) {
    return (
      <Card>
        <div role="alert" className="text-sm text-[#C85C55]">{error}</div>
        <button
          type="button"
          onClick={() => setRetryVersion((version) => version + 1)}
          className="mt-4 rounded-xl bg-[#123D35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B2C26]"
        >
          Try again
        </button>
      </Card>
    );
  }

  if (!loan) {
    return (
      <Card>
        <EmptyState
          title="Loan Not Found"
          description={`No loan record matches ID ${loanId}.`}
          actionLabel="Back to Loans"
          onAction={() => window.history.back()}
        />
      </Card>
    );
  }

  const principal = loan.principalAdjusted ?? loan.principalAmount;
  const repaid = loan.repaid;
  const outstanding = loan.outstanding;
  const status = loan.status;
  const progressPct =
    principal > 0 ? Math.min(100, Math.round((repaid / principal) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/loans"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Loans
        </Link>

        {status === 'Active' && (
          <button
            type="button"
            onClick={() => openQuickModal('repayment', { loanId: loan.id })}
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B2C26]"
          >
            <Receipt className="h-4 w-4 text-[#C6A66B]" />
            Record Repayment
          </button>
        )}
      </div>

      {/* Loan Summary & Progress */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-[#26352F] font-mono">
                  {loan.id}
                </h2>
                {getStatusBadge(status)}
              </div>
              <p className="mt-1 text-sm text-[#26352F]">{loan.purpose}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] text-[#77817A]">Borrower</p>
              <Link
                to={`/members/${loan.memberId}`}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#123D35] hover:underline"
              >
                <User className="h-3.5 w-3.5" />
                {loan.memberName || loan.memberId}
              </Link>
            </div>
          </div>

          {/* Repayment Progress Bar */}
          <div className="mt-6 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/65 p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-[#26352F]">Repayment Progress</span>
              <span className="font-bold text-[#123D35] tabular-nums">
                {progressPct}% Repaid
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E6EAE6]">
              <div
                className="h-full rounded-full bg-[#32866A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-4 border-t border-[#E8E9E3] pt-3">
              <div>
                <p className="text-[11px] text-[#77817A]">Principal Amount</p>
                <p className="mt-0.5 text-base font-bold text-[#26352F] tabular-nums">
                  {formatCurrency(principal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#77817A]">Amount Repaid</p>
                <p className="mt-0.5 text-base font-bold text-[#32866A] tabular-nums">
                  {formatCurrency(repaid)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#77817A]">Outstanding Balance</p>
                <p className="mt-0.5 text-base font-bold text-[#D49B42] tabular-nums">
                  {formatCurrency(outstanding)}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-semibold text-[#26352F]">Loan Terms</h3>
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8E9E3]/70 pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-[#77817A]">
                <Calendar className="h-3.5 w-3.5" /> Issue Date
              </span>
              <span className="font-medium text-[#26352F]">
                {formatDate(loan.issueDate)}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#E8E9E3]/70 pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-[#77817A]">
                <Percent className="h-3.5 w-3.5" /> Interest Rate
              </span>
              <span className="font-medium text-[#26352F]">
                {loan.interestRate}% p.a.
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#E8E9E3]/70 pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-[#77817A]">
                <Landmark className="h-3.5 w-3.5" /> Duration
              </span>
              <span className="font-medium text-[#26352F]">
                {loan.durationMonths} Months ({loan.emiFrequency})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#77817A]">Disbursed By</span>
              <span className="font-medium text-[#26352F]">{loan.recordedBy}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Repayment History Table */}
      <Card padding="p-0">
        <div className="border-b border-[#E8E9E3] px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold text-[#26352F]">
            Repayment History ({loanRepayments.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                <th className="px-5 py-3">Repayment ID</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Payment Method</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E9E3]">
              {loanRepayments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[#77817A]">
                    No repayments have been recorded for this loan yet.
                  </td>
                </tr>
              ) : (
                loanRepayments.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F6F4ED]/40">
                    <td className="px-5 py-3.5 font-mono text-[11px] font-medium">
                      {r.id}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A]">{formatDate(r.date)}</td>
                    <td className="px-4 py-3.5">{r.paymentMethod}</td>
                    <td className="px-4 py-3.5 text-[#77817A]">{r.remarks}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                      {formatCurrency(r.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">{getStatusBadge(r.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

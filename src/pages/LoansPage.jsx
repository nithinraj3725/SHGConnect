import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Landmark,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Search,
  Eye,
  Receipt,
  Plus,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { getAdminDashboard } from '../services/dashboardService';
import { listLoans } from '../services/loanService';
import { getApiErrorMessage } from '../utils/apiErrorMessage';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Card, KpiCard } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';

export function LoansPage() {
  const { openQuickModal, operationsVersion } = useSHG();
  const [loans, setLoans] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const status = statusFilter === 'Active'
      ? 'active'
      : statusFilter === 'Repaid'
        ? 'closed'
        : undefined;
    Promise.all([
      listLoans({ page, limit: 20, ...(status ? { status } : {}) }, { signal: controller.signal }),
      getAdminDashboard({}, { signal: controller.signal }),
    ])
      .then(([loanResult, dashboard]) => {
        setLoans(loanResult.loans);
        setPagination(loanResult.pagination);
        setSummary(dashboard.summary);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          setError(getApiErrorMessage(requestError, 'Could not load loans.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [operationsVersion, page, retryVersion, statusFilter]);

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans.filter((loan) =>
      !q ||
      loan.id.toLowerCase().includes(q) ||
      (loan.memberName || '').toLowerCase().includes(q) ||
      loan.purpose.toLowerCase().includes(q)
    );
  }, [loans, search]);

  if (loading && loans.length === 0) {
    return <LoadingState message="Loading loans..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#26352F]">
            Loans Management
          </h2>
          <p className="mt-1 text-xs text-[#77817A]">
            Disburse member loans with automated pool limits and single-active-loan enforcement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-[#C6A66B]/40 bg-white px-3.5 py-2 text-xs">
            <span className="text-[#77817A]">Available Pool: </span>
            <span className="font-bold text-[#123D35] tabular-nums">
              {summary ? formatCurrency(summary.availableLoanPool) : '—'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => openQuickModal('loan')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0B2C26]"
          >
            <Plus className="h-4 w-4 text-[#C6A66B]" />
            Disburse Loan
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Loans Disbursed"
          value={formatCurrency(summary?.totalLoanDisbursed || 0)}
          subtitle={`${summary?.totalLoansIssued || 0} total loans issued`}
          badgeText="Cumulative Principal"
          badgeVariant="gold"
          icon={Landmark}
          accent="gold"
        />
        <KpiCard
          title="Outstanding Loan Amount"
          value={formatCurrency(summary?.totalOutstandingLoans || 0)}
          subtitle={`Pool Available: ${formatCurrency(summary?.availableLoanPool || 0)}`}
          badgeText="Receivable"
          badgeVariant="warning"
          icon={Wallet}
          accent="warning"
        />
        <KpiCard
          title="Active Loans"
          value={String(summary?.activeLoansCount || 0)}
          subtitle={`${summary?.activeBorrowersCount || 0} active borrowers`}
          badgeText="In Repayment"
          badgeVariant="neutral"
          icon={AlertCircle}
          accent="emerald"
        />
        <KpiCard
          title="Fully Repaid Loans"
          value={String(Math.max(0, (summary?.totalLoansIssued || 0) - (summary?.activeLoansCount || 0)))}
          subtitle={`${formatCurrency(summary?.totalRepaymentsReceived || 0)} total recovered`}
          badgeText="100% Settled"
          badgeVariant="success"
          icon={CheckCircle2}
          accent="success"
        />
      </div>

      {/* Filters */}
      <Card padding="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Loan ID, member name, or loan purpose..."
              className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 py-2.5 pl-10 pr-4 text-xs text-[#26352F] outline-none focus:border-[#123D35] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 p-1">
            {[
              { label: `All (${summary?.totalLoansIssued || 0})`, value: 'All' },
              { label: `Active (${summary?.activeLoansCount || 0})`, value: 'Active' },
              { label: `Repaid (${Math.max(0, (summary?.totalLoansIssued || 0) - (summary?.activeLoansCount || 0))})`, value: 'Repaid' },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setPage(1);
                  setStatusFilter(tab.value);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab.value
                    ? 'bg-white text-[#123D35] shadow-xs'
                    : 'text-[#77817A] hover:text-[#26352F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Loans Table */}
      <Card padding="p-0">
        {error && (
          <div role="alert" className="m-5 rounded-xl border border-[#C85C55]/25 bg-[#C85C55]/8 px-3.5 py-2.5 text-xs text-[#C85C55]">
            {error}
            <button type="button" className="ml-3 font-semibold underline" onClick={() => setRetryVersion((version) => version + 1)}>
              Retry
            </button>
          </div>
        )}
        {filteredLoans.length === 0 ? (
          <div className="p-6">
            {error ? (
              <EmptyState
                icon={Landmark}
                title="Loans are unavailable"
                description="Retry the request to reload loan data."
                actionLabel="Retry"
                onAction={() => setRetryVersion((version) => version + 1)}
              />
            ) : (
              <EmptyState
                icon={Landmark}
                title="No matching loans found"
                description="Adjust your search or status filter, or disburse a new loan from the available pool."
              />
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3.5">Loan ID</th>
                  <th className="px-4 py-3.5">Member Name</th>
                  <th className="px-4 py-3.5 text-right">Principal Amount</th>
                  <th className="px-4 py-3.5 text-right">Amount Repaid</th>
                  <th className="px-4 py-3.5 text-right">Outstanding Balance</th>
                  <th className="px-4 py-3.5">Issue Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {filteredLoans.map((loan) => {
                  const principal = loan.principalAdjusted ?? loan.principalAmount;
                  const progressPct = principal > 0
                    ? Math.min(100, Math.round((loan.repaid / principal) * 100))
                    : 0;
                  return (
                  <tr
                    key={loan.id}
                    className="transition-colors hover:bg-[#F6F4ED]/45"
                  >
                    <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-[#123D35] whitespace-nowrap">
                      <Link to={`/loans/${loan.id}`} className="hover:underline">
                        {loan.id}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/members/${loan.memberId}`}
                        className="font-semibold text-[#26352F] hover:text-[#123D35] hover:underline"
                      >
                        {loan.memberName}
                      </Link>
                      <p className="max-w-[210px] truncate text-[11px] text-[#77817A]">
                        {loan.purpose}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#26352F] tabular-nums whitespace-nowrap">
                      {formatCurrency(principal)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-[#32866A]">
                        {formatCurrency(loan.repaid)}
                      </div>
                      <div className="mt-1 ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-[#E6EAE6]">
                        <div
                          className="h-full rounded-full bg-[#32866A]"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap">
                      {loan.outstanding > 0 ? (
                        <span className="text-[#D49B42]">
                          {formatCurrency(loan.outstanding)}
                        </span>
                      ) : (
                        <span className="text-[#77817A]">₹0</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                      {formatDate(loan.issueDate)}
                    </td>
                    <td className="px-4 py-3.5">{getStatusBadge(loan.status)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Link
                          to={`/loans/${loan.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E8E9E3] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#26352F] hover:bg-[#F6F4ED]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#123D35]" />
                          Details
                        </Link>
                        {loan.status === 'Active' && (
                          <button
                            type="button"
                            onClick={() =>
                              openQuickModal('repayment', { loanId: loan.id })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#123D35] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#0B2C26]"
                          >
                            <Receipt className="h-3.5 w-3.5 text-[#C6A66B]" />
                            Repay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E8E9E3] px-5 py-3 text-xs">
            <span className="text-[#77817A]">
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} loans
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-[#E8E9E3] px-3 py-1.5 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-[#E8E9E3] px-3 py-1.5 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

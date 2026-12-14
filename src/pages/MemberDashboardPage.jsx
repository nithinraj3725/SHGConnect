import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Calendar,
  Download,
  FileText,
  Landmark,
  Mail,
  MapPin,
  Phone,
  PiggyBank,
  Printer,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getMemberDashboard } from '../services/dashboardService';
import {
  exportToCSV,
  formatCurrency,
  formatDate,
  getInitials,
  getTodayISO,
} from '../utils/formatters';
import { Card, KpiCard } from '../components/ui/Card';
import { getStatusBadge, getTransactionTypeBadge } from '../components/ui/Badge';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';

export function MemberDashboardPage() {
  const location = useLocation();
  const { currentUser } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);
  const [statementFilter, setStatementFilter] = useState('All');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getMemberDashboard({ signal: controller.signal })
      .then(setDashboard)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Could not load your financial dashboard.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [retryVersion]);

  const memberProfile = dashboard?.member || null;
  const memberId = memberProfile?.memberCode || '';
  const mySavings = dashboard?.summary.totalSavings || 0;
  const myOutstandingLoan = dashboard?.summary.totalOutstandingLoan || 0;
  const myTotalRepayments = dashboard?.summary.totalRepayments || 0;
  const myRepayments = dashboard?.repayments || [];
  const myContributions = dashboard?.contributions || [];

  const myLoans = useMemo(
    () => (dashboard?.loans || []).map((loan) => {
      const principal = loan.principalAdjusted ?? loan.principalAmount ?? 0;
      const repaid = loan.repaid || 0;
      return {
        ...loan,
        principal,
        progressPct: principal > 0
          ? Math.min(100, Math.round((repaid / principal) * 100))
          : 0,
      };
    }),
    [dashboard]
  );

  const myTransactions = dashboard?.transactions || [];
  const recentTransactions = dashboard?.recentTransactions || [];

  const filteredStatement = useMemo(() => {
    if (statementFilter === 'All') return myTransactions;
    return myTransactions.filter((t) => t.type === statementFilter);
  }, [myTransactions, statementFilter]);

  if (loading) {
    return <LoadingState message="Loading your financial dashboard..." />;
  }

  if (error || !dashboard) {
    return (
      <Card>
        <div role="alert" className="text-sm text-[#C85C55]">
          {error || 'Your dashboard data is unavailable.'}
        </div>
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

  const handleExportPersonalStatement = () => {
    exportToCSV(
      `${memberId}_Personal_Financial_Statement`,
      [
        { key: 'id', label: 'Transaction ID' },
        { key: 'date', label: 'Date' },
        { key: 'type', label: 'Type' },
        { key: 'amount', label: 'Amount (INR)' },
        { key: 'paymentMethod', label: 'Method' },
        { key: 'status', label: 'Status' },
        { key: 'description', label: 'Description' },
      ],
      filteredStatement
    );
  };

  return (
    <div className="space-y-6">
      {location.state?.accessDenied && (
        <div
          role="alert"
          className="rounded-xl border border-[#D49B42]/30 bg-[#D49B42]/8 px-4 py-3 text-sm text-[#7D5E26]"
        >
          That page is not available to member accounts. Member access is read-only and limited to your own records.
        </div>
      )}

      {/* Print-Only Statement Header */}
      <div className="hidden print-only mb-4 border-b border-[#E8E9E3] pb-4">
        <h1 className="text-xl font-bold text-[#123D35]">
          {dashboard.group.name} — Personal Member Statement
        </h1>
        <p className="mt-1 text-xs text-[#77817A]">
          Member: {memberProfile?.fullName || currentUser?.name} ({memberId}) · Generated on{' '}
          {formatDate(getTodayISO())}
        </p>
      </div>

      {/* Welcome Banner */}
      <div className="rounded-2xl border border-[#E8E9E3] bg-white p-5 shadow-[0_1px_3px_rgba(18,61,53,0.04)] sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#123D35] text-base font-bold text-[#C6A66B]">
              {getInitials(memberProfile?.fullName || currentUser?.name)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#E6EAE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#123D35]">
                  {dashboard.group.name}
                </span>
                {memberProfile && getStatusBadge(memberProfile.status)}
              </div>
              <h1 className="mt-2 text-xl font-bold tracking-tight text-[#26352F] sm:text-2xl">
                Welcome, {memberProfile?.fullName || currentUser?.name}
              </h1>
              <p className="mt-0.5 text-xs text-[#77817A]">
                View your personal savings deposits, active loan balance, repayments, and passbook statement.
              </p>
            </div>
          </div>

          {memberProfile && (
            <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/70 px-4 py-3 text-xs sm:grid-cols-2 sm:gap-x-5">
              <span className="inline-flex items-center gap-1.5 text-[#26352F]">
                <Phone className="h-3.5 w-3.5 text-[#77817A]" />
                {memberProfile.phone}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#26352F]">
                <Mail className="h-3.5 w-3.5 text-[#77817A]" />
                {memberProfile.email || 'No email address'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#26352F]">
                <Calendar className="h-3.5 w-3.5 text-[#77817A]" />
                Next Collection: Not configured
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#77817A] sm:col-span-2">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {memberProfile.address}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3 Personal KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          title="My Total Savings"
          value={formatCurrency(mySavings)}
          subtitle={`${myContributions.length} recorded contributions`}
          badgeText={
            memberProfile?.weeklyContributionAmount == null
              ? 'No planned amount'
              : `Weekly: ${formatCurrency(memberProfile.weeklyContributionAmount)}`
          }
          badgeVariant="success"
          icon={PiggyBank}
          accent="emerald"
        />

        <KpiCard
          title="My Outstanding Loan"
          value={formatCurrency(myOutstandingLoan)}
          subtitle={
            myOutstandingLoan > 0
              ? 'Active loan balance remaining'
              : 'No unpaid loans'
          }
          badgeText={myOutstandingLoan > 0 ? 'Active Loan' : 'Debt Free'}
          badgeVariant={myOutstandingLoan > 0 ? 'warning' : 'success'}
          icon={Landmark}
          accent="warning"
          highlight={myOutstandingLoan > 0}
        />

        <KpiCard
          title="Total Repayments"
          value={formatCurrency(myTotalRepayments)}
          subtitle={`${myRepayments.length} installments paid`}
          badgeText="Verified Payments"
          badgeVariant="gold"
          icon={Receipt}
          accent="gold"
        />
      </div>

      {/* Loan Details & Recent Transactions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Loan Details */}
        <Card>
          <div className="mb-4 flex items-center justify-between border-b border-[#E8E9E3] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#26352F]">
                Loan Details
              </h2>
              <p className="mt-0.5 text-xs text-[#77817A]">
                Your active and past self-help group loans
              </p>
            </div>
            <span className="rounded-lg bg-[#E6EAE6] px-2.5 py-1 text-[11px] font-semibold text-[#123D35]">
              {myLoans.length} Total
            </span>
          </div>

          {myLoans.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title="No Loans Taken"
              description="You do not have any active or historical loans with the group."
            />
          ) : (
            <div className="space-y-4">
              {myLoans.map((loan) => (
                <div
                  key={loan.id}
                  className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/55 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#123D35]">
                          {loan.id}
                        </span>
                        {getStatusBadge(loan.status)}
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#26352F]">
                        {loan.purpose}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#77817A]">
                        Issued {formatDate(loan.issueDate)} · {loan.durationMonths} Months ·{' '}
                        {loan.interestRate}% p.a. ({loan.emiFrequency})
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="text-[#77817A]">Repayment Progress</span>
                      <span className="font-semibold text-[#123D35] tabular-nums">
                        {loan.progressPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E6EAE6]">
                      <div
                        className="h-full rounded-full bg-[#32866A]"
                        style={{ width: `${loan.progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E8E9E3] pt-3 text-xs">
                    <div>
                      <p className="text-[10px] text-[#77817A]">Principal</p>
                      <p className="font-semibold text-[#26352F] tabular-nums">
                        {formatCurrency(loan.principal)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#77817A]">Repaid</p>
                      <p className="font-semibold text-[#32866A] tabular-nums">
                        {formatCurrency(loan.repaid)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-[#77817A]">Outstanding</p>
                      <p className="font-bold text-[#D49B42] tabular-nums">
                        {formatCurrency(loan.outstanding)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Transactions */}
        <Card padding="p-0">
          <div className="flex items-center justify-between border-b border-[#E8E9E3] px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-[#26352F]">
                Recent Transactions
              </h2>
              <p className="mt-0.5 text-xs text-[#77817A]">
                Your latest savings deposits and loan payments
              </p>
            </div>
            <FileText className="h-4 w-4 text-[#C6A66B]" />
          </div>

          <div className="divide-y divide-[#E8E9E3]">
            {recentTransactions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={FileText}
                  title="No recent transactions"
                  description="Your recorded contributions and repayments will appear here."
                />
              </div>
            ) : (
              recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#F6F4ED]/40 sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#26352F]">
                        {tx.id}
                      </span>
                      {getTransactionTypeBadge(tx.type)}
                    </div>
                    <p className="mt-1 truncate text-xs text-[#77817A]">
                      {tx.description} · {formatDate(tx.date)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-[#26352F] tabular-nums">
                      {formatCurrency(tx.amount)}
                    </p>
                    <p className="text-[10px] text-[#77817A]">
                      {tx.paymentMethod}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Contribution History */}
      <Card padding="p-0">
        <div className="border-b border-[#E8E9E3] px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-[#26352F]">
            Contribution History ({myContributions.length})
          </h2>
          <p className="mt-0.5 text-xs text-[#77817A]">
            Complete log of your verified savings deposits
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Payment Method</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E9E3]">
              {myContributions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-[#77817A]">
                    No savings contributions recorded yet.
                  </td>
                </tr>
              ) : (
                myContributions.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F6F4ED]/40">
                    <td className="px-5 py-3.5 font-mono text-[11px] font-medium text-[#26352F]">
                      {c.id}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                      {formatDate(c.date)}
                    </td>
                    <td className="px-4 py-3.5 text-[#26352F]">{c.paymentMethod}</td>
                    <td className="px-4 py-3.5 text-[#77817A]">{c.remarks}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                      {formatCurrency(c.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {getStatusBadge(c.status)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Personal Financial Statement */}
      <Card padding="p-0">
        <div className="flex flex-col gap-3 border-b border-[#E8E9E3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-[#26352F]">
              Personal Financial Statement
            </h2>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Chronological statement of all contributions, loans, and repayments
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              value={statementFilter}
              onChange={(e) => setStatementFilter(e.target.value)}
              className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-1.5 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="All">All Entries ({myTransactions.length})</option>
              <option value="Contribution">Contributions</option>
              <option value="Loan Disbursement">Loans Disbursed</option>
              <option value="Repayment">Repayments</option>
            </select>

            <button
              type="button"
              onClick={handleExportPersonalStatement}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3 py-1.5 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
            >
              <Download className="h-3.5 w-3.5 text-[#123D35]" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#123D35] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B2C26]"
            >
              <Printer className="h-3.5 w-3.5 text-[#C6A66B]" />
              Print Statement
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E9E3]">
              {filteredStatement.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-[#77817A]">
                    No entries match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredStatement.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F6F4ED]/40">
                    <td className="px-5 py-3.5 font-mono text-[11px] font-medium">
                      {row.id}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                      {formatDate(row.date)}
                    </td>
                    <td className="px-4 py-3.5">
                      {getTransactionTypeBadge(row.type)}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A]">
                      {row.paymentMethod}
                    </td>
                    <td className="px-4 py-3.5 text-[#26352F]">
                      {row.description}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#26352F] tabular-nums whitespace-nowrap">
                      {formatCurrency(row.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {getStatusBadge(row.status)}
                    </td>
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

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  PiggyBank,
  Wallet,
  Landmark,
  Receipt,
  UserPlus,
  BarChart3,
  Calendar,
  Users,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  Filter,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { getAdminDashboard } from '../services/dashboardService';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getInitials,
  getTodayISO,
} from '../utils/formatters';
import { Card, KpiCard } from '../components/ui/Card';
import { getStatusBadge, getTransactionTypeBadge } from '../components/ui/Badge';
import { ChartTooltip } from '../components/charts/ChartTooltip';
import { LoadingState } from '../components/ui/EmptyState';

const DATE_FILTERS = [
  { id: '6m', label: 'Last 6 Months', months: 6 },
  { id: '3m', label: 'Last 3 Months', months: 3 },
  { id: '1m', label: 'This Month', months: 1 },
  { id: 'all', label: 'All Time', months: 0 },
];

function getDashboardDateRange(dateRange) {
  if (dateRange === 'all') return {};
  const months = dateRange === '1m' ? 6 : dateRange === '3m' ? 3 : 6;
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months + 1, 1));
  return {
    from: from.toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10),
  };
}

export function DashboardPage() {
  const { openQuickModal } = useSHG();
  const [dateRange, setDateRange] = useState('6m');
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);

  const selectedFilter = DATE_FILTERS.find((f) => f.id === dateRange) || DATE_FILTERS[0];
  const requestRange = useMemo(
    () => getDashboardDateRange(dateRange),
    [dateRange]
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getAdminDashboard(requestRange, { signal: controller.signal })
      .then(setDashboard)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Could not load the group dashboard.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [requestRange, retryVersion]);

  const ledger = dashboard?.recentTransactions || [];
  const filteredTransactions = useMemo(() => {
    const today = new Date(`${getTodayISO()}T00:00:00`);
    return ledger
      .filter((tx) => {
        if (dateRange === 'all') return true;
        const txDate = new Date(`${tx.date}T00:00:00`);
        if (dateRange === '1m') {
          return tx.date.slice(0, 7) === getTodayISO().slice(0, 7);
        }
        const monthsBack = dateRange === '3m' ? 3 : 6;
        const cutoff = new Date(today);
        cutoff.setMonth(cutoff.getMonth() - monthsBack);
        return txDate >= cutoff;
      })
      .slice(0, 7);
  }, [ledger, dateRange]);

  if (loading) {
    return <LoadingState message="Loading group dashboard..." />;
  }

  if (error || !dashboard) {
    return (
      <Card>
        <div role="alert" className="text-sm text-[#C85C55]">
          {error || 'Dashboard data is unavailable.'}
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

  const summary = dashboard.summary;
  const kpis = {
    totalSavings: summary.totalSavings,
    availablePool: summary.availableLoanPool,
    totalOutstandingLoans: summary.totalOutstandingLoans,
    currentMonthContributions: summary.currentMonthContributions,
    totalRepayments: summary.totalRepaymentsReceived,
    currentMonthRepayments: summary.currentMonthRepayments,
    activeBorrowersCount: summary.activeBorrowersCount,
    activeLoansCount: summary.activeLoansCount,
    totalMembersCount: summary.totalMembers,
    activeMembersCount: summary.activeMembers,
  };
  const chartSeries = dashboard.analytics;
  const recentActivity = dashboard.recentMemberActivity;

  const poolUtilizationPct =
    kpis.totalSavings > 0
      ? Math.round((kpis.totalOutstandingLoans / kpis.totalSavings) * 100)
      : 0;

  // Recent member activity derived from latest ledger items
  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E9E3] bg-white p-5 shadow-[0_1px_3px_rgba(18,61,53,0.04)] sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6EAE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#123D35]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#32866A]" />
              {dashboard.group.name}
            </span>
            <span className="text-[11px] text-[#77817A]">
              ID: {dashboard.group.groupCode}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-[#26352F] sm:text-2xl">
            Good Morning, Group Leader
          </h2>
          <p className="mt-1 text-sm text-[#77817A]">
            Here&apos;s an overview of your self-help group&apos;s financial activities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date Filter */}
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/70 p-1">
            <Filter className="ml-2 h-3.5 w-3.5 text-[#77817A]" />
            {DATE_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDateRange(f.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  dateRange === f.id
                    ? 'bg-white text-[#123D35] shadow-xs'
                    : 'text-[#77817A] hover:text-[#26352F]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openQuickModal('contribution')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0B2C26]"
          >
            <PiggyBank className="h-4 w-4 text-[#C6A66B]" />
            Record Contribution
          </button>
        </div>
      </div>

      {/* 4 Financial Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Group Savings"
          value={formatCurrency(kpis.totalSavings)}
          subtitle={`+${formatCurrency(kpis.currentMonthContributions)} this month`}
          badgeText="Recorded savings"
          badgeVariant="success"
          icon={PiggyBank}
          accent="emerald"
        />

        <KpiCard
          title="Available Loan Pool"
          value={formatCurrency(kpis.availablePool)}
          subtitle="Savings − Outstanding Loans"
          badgeText={`${100 - poolUtilizationPct}% liquid`}
          badgeVariant="gold"
          icon={Wallet}
          accent="gold"
          highlight
        />

        <KpiCard
          title="Active Loans"
          value={formatCurrency(kpis.totalOutstandingLoans)}
          subtitle={`${kpis.activeBorrowersCount} active borrowers (${kpis.activeLoansCount} loans)`}
          badgeText={`${poolUtilizationPct}% deployed`}
          badgeVariant="warning"
          icon={Landmark}
          accent="warning"
        />

        <KpiCard
          title="Total Repayments"
          value={formatCurrency(kpis.totalRepayments)}
          subtitle="Cumulative loan recoveries"
          badgeText={`${formatCurrency(kpis.currentMonthRepayments)} this month`}
          badgeVariant="success"
          icon={Receipt}
          accent="success"
        />
      </div>

      {/* Quick Actions Strip */}
      <Card padding="p-4 sm:px-6 sm:py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#77817A] uppercase">
              Quick Actions
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openQuickModal('member')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 px-3.5 py-2 text-xs font-medium text-[#26352F] transition-colors hover:border-[#123D35]/30 hover:bg-[#E6EAE6]/60"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#123D35]" />
              Add Member
            </button>
            <button
              type="button"
              onClick={() => openQuickModal('contribution')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 px-3.5 py-2 text-xs font-medium text-[#26352F] transition-colors hover:border-[#123D35]/30 hover:bg-[#E6EAE6]/60"
            >
              <PiggyBank className="h-3.5 w-3.5 text-[#32866A]" />
              Record Contribution
            </button>
            <button
              type="button"
              onClick={() => openQuickModal('loan')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 px-3.5 py-2 text-xs font-medium text-[#26352F] transition-colors hover:border-[#123D35]/30 hover:bg-[#E6EAE6]/60"
            >
              <Landmark className="h-3.5 w-3.5 text-[#D49B42]" />
              Disburse Loan
            </button>
            <button
              type="button"
              onClick={() => openQuickModal('repayment')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 px-3.5 py-2 text-xs font-medium text-[#26352F] transition-colors hover:border-[#123D35]/30 hover:bg-[#E6EAE6]/60"
            >
              <Receipt className="h-3.5 w-3.5 text-[#123D35]" />
              Record Repayment
            </button>
            <Link
              to="/reports"
              className="inline-flex items-center gap-2 rounded-xl border border-[#123D35]/20 bg-[#123D35]/6 px-3.5 py-2 text-xs font-semibold text-[#123D35] transition-colors hover:bg-[#123D35] hover:text-white"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              View Reports
            </Link>
          </div>
        </div>
      </Card>

      {/* Financial Analytics Section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Monthly Savings Overview */}
        <Card>
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#26352F]">
                Monthly Savings Overview
              </h3>
              <p className="mt-0.5 text-xs text-[#77817A]">
                Member contributions collected per month
              </p>
            </div>
            <span className="rounded-lg bg-[#E6EAE6] px-2.5 py-1 text-[11px] font-medium text-[#123D35]">
              {chartSeries.length} Months
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E9E3" />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#77817A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fill: '#77817A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F6F4ED' }} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="savings"
                  name="Monthly Savings"
                  fill="#123D35"
                  radius={[6, 6, 0, 0]}
                  barSize={28}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Loans Disbursed vs Repayments */}
        <Card>
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#26352F]">
                Loans Disbursed vs Repayments
              </h3>
              <p className="mt-0.5 text-xs text-[#77817A]">
                Monthly lending outflow compared with loan recoveries
              </p>
            </div>
            <Link
              to="/loans"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#123D35] hover:underline"
            >
              Loans <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E9E3" />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#77817A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fill: '#77817A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F6F4ED' }} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="disbursed"
                  name="Loans Disbursed"
                  fill="#C6A66B"
                  radius={[6, 6, 0, 0]}
                  barSize={18}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="repayments"
                  name="Repayments"
                  fill="#32866A"
                  radius={[6, 6, 0, 0]}
                  barSize={18}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Cumulative Savings Trend (Past 6 Months) */}
      <Card>
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#26352F]">
              Savings Trend — Cumulative Group Corpus
            </h3>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Six-month growth trajectory of total group savings pool
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs text-[#77817A]">Current Corpus: </span>
            <span className="text-sm font-bold text-[#123D35] tabular-nums">
              {formatCurrency(kpis.totalSavings)}
            </span>
          </div>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="emeraldSavingsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#123D35" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#123D35" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E9E3" />
              <XAxis
                dataKey="fullMonth"
                tick={{ fill: '#77817A', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactCurrency}
                tick={{ fill: '#77817A', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Area
                type="monotone"
                dataKey="cumulativeSavings"
                name="Cumulative Group Savings"
                stroke="#123D35"
                strokeWidth={2.5}
                fill="url(#emeraldSavingsFill)"
                activeDot={{ r: 5, fill: '#C6A66B', stroke: '#123D35', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Bottom Grid: Recent Transactions Table + Group Overview */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Recent Transactions */}
        <Card className="xl:col-span-2" padding="p-0">
          <div className="flex items-center justify-between border-b border-[#E8E9E3] px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-sm font-semibold text-[#26352F]">
                Recent Transactions
              </h3>
              <p className="mt-0.5 text-xs text-[#77817A]">
                Latest contributions, loan disbursements, and repayments ({selectedFilter.label})
              </p>
            </div>
            <Link
              to="/transactions"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E8E9E3] px-3 py-1.5 text-xs font-medium text-[#123D35] transition-colors hover:bg-[#F6F4ED]"
            >
              View Ledger <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Member Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-xs text-[#77817A]">
                      No transactions recorded in the selected date window.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-[#F6F4ED]/45"
                    >
                      <td className="px-5 py-3.5 font-mono text-[11px] font-medium text-[#26352F]">
                        {tx.id}
                      </td>
                      <td className="px-4 py-3.5">
                        {tx.memberId ? (
                          <Link
                            to={`/members/${tx.memberId}`}
                            className="font-medium text-[#26352F] hover:text-[#123D35] hover:underline"
                          >
                            {tx.memberName}
                          </Link>
                        ) : (
                          <span className="font-medium text-[#26352F]">{tx.memberName}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">{getTransactionTypeBadge(tx.type)}</td>
                      <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                        {formatDate(tx.date)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#26352F] tabular-nums whitespace-nowrap">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">{getStatusBadge(tx.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Group Overview & Recent Member Activity */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#26352F]">
                Group Overview
              </h3>
              <Link
                to="/members"
                className="text-xs font-medium text-[#123D35] hover:underline"
              >
                Manage
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-[#77817A]">
                  <Users className="h-3.5 w-3.5 text-[#123D35]" />
                  Total Members
                </div>
                <p className="mt-1.5 text-lg font-bold text-[#26352F] tabular-nums">
                  {kpis.totalMembersCount}
                </p>
                <p className="text-[11px] text-[#32866A]">
                  {kpis.activeMembersCount} active
                </p>
              </div>

              <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-[#77817A]">
                  <Landmark className="h-3.5 w-3.5 text-[#D49B42]" />
                  Active Borrowers
                </div>
                <p className="mt-1.5 text-lg font-bold text-[#26352F] tabular-nums">
                  {kpis.activeBorrowersCount}
                </p>
                <p className="text-[11px] text-[#77817A]">
                  {kpis.activeLoansCount} open loans
                </p>
              </div>

              <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-[#77817A]">
                  <PiggyBank className="h-3.5 w-3.5 text-[#32866A]" />
                  Weekly Contribution
                </div>
                <p className="mt-1.5 text-lg font-bold text-[#26352F] tabular-nums">
                  {formatCurrency(summary.averageWeeklyContribution)}
                </p>
                <p className="text-[11px] text-[#77817A]">Avg. planned per active member</p>
              </div>

              <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/55 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-[#77817A]">
                  <Calendar className="h-3.5 w-3.5 text-[#123D35]" />
                  Next Collection
                </div>
                <p className="mt-1.5 text-sm font-bold text-[#26352F]">
                  Not configured
                </p>
                <p className="text-[11px] text-[#77817A]">No schedule stored</p>
              </div>
            </div>

            {/* Recent Member Activity */}
            <div className="mt-5">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-semibold tracking-wide text-[#77817A] uppercase">
                  Recent Member Activity
                </h4>
                <Clock className="h-3.5 w-3.5 text-[#77817A]" />
              </div>

              <div className="space-y-2.5">
                {recentActivity.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E9E3] px-3 py-4 text-xs text-[#77817A]">
                    No member transactions recorded yet.
                  </p>
                ) : recentActivity.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E9E3]/70 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E6EAE6] text-[10px] font-bold text-[#123D35]">
                        {getInitials(act.memberName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[#26352F]">
                          {act.memberName}
                        </p>
                        <p className="truncate text-[11px] text-[#77817A]">
                          {act.type} · {formatDate(act.date)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-semibold text-[#26352F] tabular-nums">
                        {formatCurrency(act.amount)}
                      </span>
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#32866A]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

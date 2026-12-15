import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Download,
  Printer,
  BarChart3,
  Users,
  Landmark,
  Receipt,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { useAuth } from '../context/AuthContext';
import { getAdminDashboard } from '../services/dashboardService';
import { listGroupLedger } from '../services/ledgerService';
import { listMembers, getMemberStatement } from '../services/memberService';
import { listLoans } from '../services/loanService';
import { listRepayments } from '../services/repaymentService';
import { getApiErrorMessage } from '../utils/apiErrorMessage';
import {
  exportToCSV,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getTodayISO,
} from '../utils/formatters';
import { Card } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { ChartTooltip } from '../components/charts/ChartTooltip';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';
import { AIReportGenerator } from '../components/ai/AIReportGenerator';

const REPORT_TABS = [
  { id: 'monthly-summary', label: 'Monthly Financial Summary', icon: FileSpreadsheet },
  { id: 'monthly-savings', label: 'Monthly Savings Report', icon: BarChart3 },
  { id: 'member-savings', label: 'Member-wise Savings Report', icon: Users },
  { id: 'loan-disbursement', label: 'Loan Disbursement Report', icon: Landmark },
  { id: 'loan-repayment', label: 'Loan Repayment Report', icon: Receipt },
  { id: 'outstanding-loans', label: 'Outstanding Loans Report', icon: AlertCircle },
];

async function loadAllPages(fetchPage, signal) {
  const firstPage = await fetchPage(1, signal);
  const rows = [...firstPage.items];
  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const result = await fetchPage(page, signal);
    rows.push(...result.items);
  }
  return rows;
}

async function mapInBatches(items, batchSize, mapItem) {
  const results = [];
  for (let index = 0; index < items.length; index += batchSize) {
    const batch = items.slice(index, index + batchSize);
    results.push(...await Promise.all(batch.map(mapItem)));
  }
  return results;
}

export function ReportsPage() {
  const { operationsVersion } = useSHG();
  const { currentUser } = useAuth();
  const [activeReport, setActiveReport] = useState('monthly-summary');
  const [dashboard, setDashboard] = useState(null);
  const [memberSavingsReport, setMemberSavingsReport] = useState([]);
  const [loanDisbursementReport, setLoanDisbursementReport] = useState([]);
  const [loanRepaymentReport, setLoanRepaymentReport] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const loadReports = async () => {
      try {
        const oldestLedger = await listGroupLedger(
          { page: 1, limit: 1, sort: 'asc' },
          { signal: controller.signal }
        );
        const from = oldestLedger.entries[0]?.date || `${getTodayISO().slice(0, 7)}-01`;
        const [dashboardData, members, loans, repayments] = await Promise.all([
          getAdminDashboard({ from, to: getTodayISO() }, { signal: controller.signal }),
          loadAllPages(async (page, signal) => {
            const result = await listMembers({ page, limit: 100 }, { signal });
            return { items: result.members, pagination: result.pagination };
          }, controller.signal),
          loadAllPages(async (page, signal) => {
            const result = await listLoans({ page, limit: 100 }, { signal });
            return { items: result.loans, pagination: result.pagination };
          }, controller.signal),
          loadAllPages(async (page, signal) => {
            const result = await listRepayments({ page, limit: 100 }, { signal });
            return { items: result.repayments, pagination: result.pagination };
          }, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        const memberStatements = await mapInBatches(members, 8, (member) =>
          getMemberStatement(member.id, { signal: controller.signal })
        );
        if (controller.signal.aborted) return;

        setDashboard(dashboardData);
        setMemberSavingsReport(members.map((member, index) => {
          const statement = memberStatements[index];
          const totalSavings = statement.summary.totalSavings;
          return {
            id: member.id,
            fullName: member.fullName,
            shortName: member.fullName.split(' ')[0],
            status: member.status,
            depositCount: statement.contributions.length,
            totalSavings,
            outstandingLoan: statement.summary.totalOutstandingLoan,
            sharePct: dashboardData.summary.totalSavings > 0
              ? ((totalSavings / dashboardData.summary.totalSavings) * 100).toFixed(1)
              : '0.0',
          };
        }).sort((a, b) => b.totalSavings - a.totalSavings));
        setLoanDisbursementReport(loans.map((loan) => ({
          ...loan,
          principal: loan.principalAdjusted ?? loan.principalAmount,
        })));
        setLoanRepaymentReport(repayments);
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(getApiErrorMessage(requestError, 'Could not load reports.'));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadReports();
    return () => controller.abort();
  }, [operationsVersion, retryVersion]);

  const monthlySeries = dashboard?.analytics || [];
  const summary = dashboard?.summary;
  const kpis = {
    totalSavings: summary?.totalSavings || 0,
    availablePool: summary?.availableLoanPool || 0,
    totalDisbursed: summary?.totalLoanDisbursed || 0,
    totalOutstandingLoans: summary?.totalOutstandingLoans || 0,
  };
  const outstandingLoansReport = loanDisbursementReport.filter((loan) => loan.outstanding > 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <AIReportGenerator role={currentUser?.role} />
        <LoadingState message="Loading backend financial reports..." />
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="space-y-6">
        <AIReportGenerator role={currentUser?.role} />
        <Card>
          <div role="alert" className="text-sm text-[#C85C55]">
            {error || 'Report data is unavailable.'}
          </div>
          <button
            type="button"
            onClick={() => setRetryVersion((version) => version + 1)}
            className="mt-4 rounded-xl bg-[#123D35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B2C26]"
          >
            Retry
          </button>
        </Card>
      </div>
    );
  }

  const handleExportCurrentCSV = () => {
    switch (activeReport) {
      case 'monthly-savings':
        exportToCSV(
          'SHGConnect_Monthly_Savings_Report',
          [
            { key: 'fullMonth', label: 'Month' },
            { key: 'savings', label: 'Monthly Savings (INR)' },
            { key: 'cumulativeSavings', label: 'Cumulative Savings (INR)' },
          ],
          monthlySeries
        );
        break;
      case 'member-savings':
        exportToCSV(
          'SHGConnect_Member_Wise_Savings_Report',
          [
            { key: 'id', label: 'Member ID' },
            { key: 'fullName', label: 'Member Name' },
            { key: 'status', label: 'Status' },
            { key: 'depositCount', label: 'Deposits Count' },
            { key: 'totalSavings', label: 'Total Savings (INR)' },
            { key: 'sharePct', label: 'Corpus Share (%)' },
            { key: 'outstandingLoan', label: 'Outstanding Loan (INR)' },
          ],
          memberSavingsReport
        );
        break;
      case 'loan-disbursement':
        exportToCSV(
          'SHGConnect_Loan_Disbursement_Report',
          [
            { key: 'id', label: 'Loan ID' },
            { key: 'memberName', label: 'Member Name' },
            { key: 'issueDate', label: 'Issue Date' },
            { key: 'principal', label: 'Principal Amount (INR)' },
            { key: 'interestRate', label: 'Interest Rate (%)' },
            { key: 'durationMonths', label: 'Duration (Months)' },
            { key: 'purpose', label: 'Purpose' },
            { key: 'status', label: 'Status' },
          ],
          loanDisbursementReport
        );
        break;
      case 'loan-repayment':
        exportToCSV(
          'SHGConnect_Loan_Repayment_Report',
          [
            { key: 'id', label: 'Repayment ID' },
            { key: 'loanId', label: 'Loan ID' },
            { key: 'memberName', label: 'Member Name' },
            { key: 'date', label: 'Date' },
            { key: 'amount', label: 'Amount (INR)' },
            { key: 'paymentMethod', label: 'Method' },
            { key: 'remarks', label: 'Remarks' },
          ],
          loanRepaymentReport
        );
        break;
      case 'outstanding-loans':
        exportToCSV(
          'SHGConnect_Outstanding_Loans_Report',
          [
            { key: 'id', label: 'Loan ID' },
            { key: 'memberName', label: 'Borrower' },
            { key: 'issueDate', label: 'Issue Date' },
            { key: 'principal', label: 'Principal (INR)' },
            { key: 'repaid', label: 'Repaid (INR)' },
            { key: 'outstanding', label: 'Outstanding Balance (INR)' },
          ],
          outstandingLoansReport
        );
        break;
      case 'monthly-summary':
      default:
        exportToCSV(
          'SHGConnect_Monthly_Financial_Summary',
          [
            { key: 'fullMonth', label: 'Month' },
            { key: 'savings', label: 'Savings Collected (INR)' },
            { key: 'disbursed', label: 'Loans Disbursed (INR)' },
            { key: 'repayments', label: 'Repayments Collected (INR)' },
            { key: 'cumulativeSavings', label: 'Cumulative Savings (INR)' },
          ],
          monthlySeries
        );
        break;
    }
  };

  const activeTabMeta = REPORT_TABS.find((t) => t.id === activeReport);

  return (
    <div className="space-y-6">
      <AIReportGenerator role={currentUser?.role} />
      {/* Print-Only Header */}
      <div className="hidden print-only mb-6 border-b border-[#E8E9E3] pb-4">
        <h1 className="text-xl font-bold text-[#123D35]">
          {dashboard.group.name} — {activeTabMeta?.label}
        </h1>
        <p className="mt-1 text-xs text-[#77817A]">
          SHG Code: {dashboard.group.groupCode} · Generated on {formatDate(getTodayISO())} · Prepared by {currentUser?.name || '—'}
        </p>
      </div>

      {/* Screen Header */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#26352F]">
            Reports & Analytics
          </h2>
          <p className="mt-1 text-xs text-[#77817A]">
            Comprehensive financial statements, member savings distribution, and exportable audit reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCurrentCSV}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E8E9E3] bg-white px-4 py-2.5 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
          >
            <Download className="h-4 w-4 text-[#123D35]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B2C26]"
          >
            <Printer className="h-4 w-4 text-[#C6A66B]" />
            Print Report
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeReport === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveReport(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border-[#123D35] bg-[#123D35] text-white shadow-xs'
                  : 'border-[#E8E9E3] bg-white text-[#26352F] hover:bg-[#F6F4ED]'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 ${
                  active ? 'text-[#C6A66B]' : 'text-[#77817A]'
                }`}
              />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Executive Summary Banner */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card padding="p-4">
          <p className="text-[11px] font-medium text-[#77817A] uppercase">
            Total Group Savings
          </p>
          <p className="mt-1 text-lg font-bold text-[#123D35] tabular-nums">
            {formatCurrency(kpis.totalSavings)}
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-[11px] font-medium text-[#77817A] uppercase">
            Available Pool
          </p>
          <p className="mt-1 text-lg font-bold text-[#32866A] tabular-nums">
            {formatCurrency(kpis.availablePool)}
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-[11px] font-medium text-[#77817A] uppercase">
            Total Disbursed
          </p>
          <p className="mt-1 text-lg font-bold text-[#26352F] tabular-nums">
            {formatCurrency(kpis.totalDisbursed)}
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-[11px] font-medium text-[#77817A] uppercase">
            Outstanding Loans
          </p>
          <p className="mt-1 text-lg font-bold text-[#D49B42] tabular-nums">
            {formatCurrency(kpis.totalOutstandingLoans)}
          </p>
        </Card>
      </div>

      {/* Visualizations */}
      {(activeReport === 'monthly-summary' || activeReport === 'monthly-savings') && (
        <Card className="print-break-inside-avoid">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#26352F]">
              {activeReport === 'monthly-savings'
                ? 'Monthly Savings Growth'
                : 'Monthly Financial Cashflow Overview'}
            </h3>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Visual breakdown across reporting periods
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {activeReport === 'monthly-savings' ? (
                <LineChart
                  data={monthlySeries}
                  margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                >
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
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="savings"
                    name="Monthly Savings"
                    stroke="#123D35"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#C6A66B', stroke: '#123D35' }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeSavings"
                    name="Cumulative Savings"
                    stroke="#32866A"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    isAnimationActive={false}
                  />
                </LineChart>
              ) : (
                <BarChart
                  data={monthlySeries}
                  margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                >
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
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F6F4ED' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="savings"
                    name="Savings Collected"
                    fill="#123D35"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="disbursed"
                    name="Loans Disbursed"
                    fill="#C6A66B"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="repayments"
                    name="Repayments Collected"
                    fill="#32866A"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {activeReport === 'member-savings' && (
        <Card className="print-break-inside-avoid">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#26352F]">
              Member-wise Savings Distribution
            </h3>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Individual savings vs outstanding loan comparison across members
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={memberSavingsReport}
                margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E9E3" />
                <XAxis
                  dataKey="shortName"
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
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="totalSavings"
                  name="Total Savings"
                  fill="#123D35"
                  radius={[5, 5, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="outstandingLoan"
                  name="Outstanding Loan"
                  fill="#D49B42"
                  radius={[5, 5, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Detailed Report Table */}
      <Card padding="p-0">
        <div className="border-b border-[#E8E9E3] px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold text-[#26352F]">
            {activeTabMeta?.label}
          </h3>
        </div>

        <div className="overflow-x-auto">
          {(activeReport === 'monthly-summary' || activeReport === 'monthly-savings') && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Reporting Month</th>
                  <th className="px-4 py-3 text-right">Savings Collected</th>
                  {activeReport === 'monthly-summary' && (
                    <>
                      <th className="px-4 py-3 text-right">Loans Disbursed</th>
                      <th className="px-4 py-3 text-right">Repayments Collected</th>
                      <th className="px-4 py-3 text-right">Net Monthly Cashflow</th>
                    </>
                  )}
                  <th className="px-5 py-3 text-right">Cumulative Savings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {monthlySeries.map((row) => {
                  const netFlow = row.savings + row.repayments - row.disbursed;
                  return (
                    <tr key={row.monthKey} className="hover:bg-[#F6F4ED]/40">
                      <td className="px-5 py-3.5 font-semibold text-[#26352F]">
                        {row.fullMonth}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                        {formatCurrency(row.savings)}
                      </td>
                      {activeReport === 'monthly-summary' && (
                        <>
                          <td className="px-4 py-3.5 text-right font-semibold text-[#A77421] tabular-nums">
                            {formatCurrency(row.disbursed)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-semibold text-[#123D35] tabular-nums">
                            {formatCurrency(row.repayments)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                            <span
                              className={
                                netFlow >= 0 ? 'text-[#32866A]' : 'text-[#C85C55]'
                              }
                            >
                              {formatCurrency(netFlow)}
                            </span>
                          </td>
                        </>
                      )}
                      <td className="px-5 py-3.5 text-right font-bold text-[#26352F] tabular-nums">
                        {formatCurrency(row.cumulativeSavings)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activeReport === 'member-savings' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Member ID</th>
                  <th className="px-4 py-3">Member Name</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Deposits</th>
                  <th className="px-4 py-3 text-right">Total Savings</th>
                  <th className="px-4 py-3 text-right">Corpus Share</th>
                  <th className="px-5 py-3 text-right">Outstanding Loan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {memberSavingsReport.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F6F4ED]/40">
                    <td className="px-5 py-3.5 font-mono text-[11px] font-medium">
                      {m.id}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#26352F]">
                      {m.fullName}
                    </td>
                    <td className="px-4 py-3.5">{getStatusBadge(m.status)}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#77817A]">
                      {m.depositCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                      {formatCurrency(m.totalSavings)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#26352F]">
                      {m.sharePct}%
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#D49B42] tabular-nums">
                      {formatCurrency(m.outstandingLoan)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(activeReport === 'loan-disbursement' ||
            activeReport === 'outstanding-loans') && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Loan ID</th>
                  <th className="px-4 py-3">Member Name</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3 text-right">Principal</th>
                  <th className="px-4 py-3 text-right">Repaid</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {(activeReport === 'outstanding-loans'
                  ? outstandingLoansReport
                  : loanDisbursementReport
                ).map((l) => (
                  <tr key={l.id} className="hover:bg-[#F6F4ED]/40">
                    <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-[#123D35]">
                      {l.id}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#26352F]">
                      {l.memberName}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                      {formatDate(l.issueDate)}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] max-w-xs truncate">
                      {l.purpose}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                      {formatCurrency(l.principal)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                      {formatCurrency(l.repaid)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#D49B42] tabular-nums">
                      {formatCurrency(l.outstanding)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {getStatusBadge(l.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeReport === 'loan-repayment' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Repayment ID</th>
                  <th className="px-4 py-3">Loan ID</th>
                  <th className="px-4 py-3">Member Name</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Remarks</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {loanRepaymentReport.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F6F4ED]/40">
                    <td className="px-5 py-3.5 font-mono text-[11px] font-medium">
                      {r.id}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-[#123D35]">
                      {r.loanId}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#26352F]">
                      {r.memberName}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                      {formatDate(r.date)}
                    </td>
                    <td className="px-4 py-3.5">{r.paymentMethod}</td>
                    <td className="px-4 py-3.5 text-[#77817A]">{r.remarks}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                      {formatCurrency(r.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}

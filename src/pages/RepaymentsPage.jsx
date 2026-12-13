import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  CalendarCheck,
  Wallet,
  Landmark,
  Search,
  Plus,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { getLoanOutstanding, getLoanStatus } from '../utils/finance';
import { Card, KpiCard } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { RepaymentForm } from '../components/forms/RepaymentForm';
import { EmptyState } from '../components/ui/EmptyState';

export function RepaymentsPage() {
  const { members, loans, repayments, corrections, kpis, openQuickModal } = useSHG();

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');
  const [selectedLoanId, setSelectedLoanId] = useState('');

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const activeLoans = useMemo(() => {
    return loans
      .filter((l) => getLoanStatus(l, repayments, corrections) === 'Active')
      .map((l) => ({
        ...l,
        memberName: memberMap.get(l.memberId)?.fullName || l.memberId,
        outstanding: getLoanOutstanding(l, repayments, corrections),
      }));
  }, [loans, repayments, corrections, memberMap]);

  const filteredRepayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...repayments]
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.id.localeCompare(a.id);
      })
      .filter((r) => {
        const memberName = memberMap.get(r.memberId)?.fullName || '';
        const matchesMethod =
          methodFilter === 'All' || r.paymentMethod === methodFilter;
        const matchesSearch =
          !q ||
          r.id.toLowerCase().includes(q) ||
          r.loanId.toLowerCase().includes(q) ||
          memberName.toLowerCase().includes(q) ||
          (r.remarks || '').toLowerCase().includes(q);
        return matchesMethod && matchesSearch;
      });
  }, [repayments, memberMap, search, methodFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#26352F]">
            Repayments
          </h2>
          <p className="mt-1 text-xs text-[#77817A]">
            Record loan installment recoveries with automatic balance validation and pool replenishment.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openQuickModal('repayment')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B2C26]"
        >
          <Plus className="h-4 w-4 text-[#C6A66B]" />
          Quick Repayment Modal
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Repayments Collected"
          value={formatCurrency(kpis.totalRepayments)}
          subtitle={`${repayments.length} recorded installments`}
          badgeText="Cumulative Recovery"
          badgeVariant="success"
          icon={Receipt}
          accent="success"
        />
        <KpiCard
          title="Today's Repayments"
          value={formatCurrency(kpis.todayRepayments)}
          subtitle={`${formatCurrency(kpis.currentMonthRepayments)} collected this month`}
          badgeText="Today"
          badgeVariant="gold"
          icon={CalendarCheck}
          accent="gold"
        />
        <KpiCard
          title="Pending Repayment Amount"
          value={formatCurrency(kpis.totalOutstandingLoans)}
          subtitle="Total outstanding principal"
          badgeText="Receivable"
          badgeVariant="warning"
          icon={Wallet}
          accent="warning"
        />
        <KpiCard
          title="Active Loans"
          value={String(kpis.activeLoansCount)}
          subtitle={`${kpis.activeBorrowersCount} active borrowers`}
          badgeText="In Repayment"
          badgeVariant="neutral"
          icon={Landmark}
          accent="emerald"
        />
      </div>

      {/* Repayment Form + Active Loans Quick List */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 border-b border-[#E8E9E3] pb-3">
            <h3 className="text-sm font-semibold text-[#26352F]">
              Record Loan Repayment
            </h3>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Repayment amount is automatically capped at the loan&apos;s outstanding balance.
            </p>
          </div>
          <RepaymentForm
            defaultLoanId={selectedLoanId}
            onSuccess={() => setSelectedLoanId('')}
          />
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#26352F]">
              Active Loans Queue
            </h3>
            <span className="rounded-full bg-[#E6EAE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#123D35]">
              {activeLoans.length} Active
            </span>
          </div>
          <p className="mb-4 text-xs text-[#77817A]">
            Select an active loan to populate the repayment form.
          </p>

          {activeLoans.length === 0 ? (
            <div className="rounded-xl border border-[#32866A]/20 bg-[#32866A]/8 p-4 text-center text-xs text-[#32866A]">
              All member loans are currently repaid!
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeLoans.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#26352F]">
                      {l.memberName}
                    </p>
                    <p className="text-[11px] text-[#77817A] tabular-nums">
                      {l.id} · Bal: <strong className="text-[#D49B42]">{formatCurrency(l.outstanding)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLoanId(l.id)}
                    className="shrink-0 rounded-lg bg-[#123D35] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#0B2C26]"
                  >
                    Select
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Repayment History Table */}
      <Card padding="p-0">
        <div className="flex flex-col gap-3 border-b border-[#E8E9E3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-sm font-semibold text-[#26352F]">
              Repayment History
            </h3>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Showing {filteredRepayments.length} of {repayments.length} repayments
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#77817A]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search repayment, loan ID, member..."
                className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 py-2 pl-8 pr-3 text-xs text-[#26352F] outline-none focus:border-[#123D35] focus:bg-white"
              />
            </div>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-2 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="All">All Methods</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
        </div>

        {filteredRepayments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Receipt}
              title="No repayments match your filter"
              description="Clear your search query or payment method filter to view all repayments."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Repayment ID</th>
                  <th className="px-4 py-3">Loan ID</th>
                  <th className="px-4 py-3">Member Name</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Remarks</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {filteredRepayments.map((r) => {
                  const member = memberMap.get(r.memberId);
                  return (
                    <tr key={r.id} className="hover:bg-[#F6F4ED]/45">
                      <td className="px-5 py-3.5 font-mono text-[11px] font-medium text-[#26352F]">
                        {r.id}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px]">
                        <Link
                          to={`/loans/${r.loanId}`}
                          className="font-semibold text-[#123D35] hover:underline"
                        >
                          {r.loanId}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/members/${r.memberId}`}
                          className="font-medium text-[#26352F] hover:text-[#123D35] hover:underline"
                        >
                          {member?.fullName || r.memberId}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                        {formatDate(r.date)}
                      </td>
                      <td className="px-4 py-3.5">{r.paymentMethod}</td>
                      <td className="px-4 py-3.5 text-[#77817A]">{r.remarks}</td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums whitespace-nowrap">
                        {formatCurrency(r.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {getStatusBadge(r.status)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

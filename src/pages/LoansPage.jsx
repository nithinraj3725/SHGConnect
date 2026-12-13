import { useMemo, useState } from 'react';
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
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  getLoanOutstanding,
  getLoanPrincipalAdjusted,
  getLoanRepaidAmount,
  getLoanStatus,
} from '../utils/finance';
import { Card, KpiCard } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

export function LoansPage() {
  const { members, loans, repayments, corrections, kpis, openQuickModal } = useSHG();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const enrichedLoans = useMemo(() => {
    return [...loans]
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
      .map((loan) => {
        const principal = getLoanPrincipalAdjusted(loan, corrections);
        const repaid = getLoanRepaidAmount(loan.id, repayments, corrections);
        const outstanding = getLoanOutstanding(loan, repayments, corrections);
        const status = getLoanStatus(loan, repayments, corrections);
        const member = memberMap.get(loan.memberId);
        const progressPct =
          principal > 0 ? Math.min(100, Math.round((repaid / principal) * 100)) : 0;

        return {
          ...loan,
          principal,
          repaid,
          outstanding,
          status,
          progressPct,
          memberName: member?.fullName || loan.memberId,
        };
      });
  }, [loans, repayments, corrections, memberMap]);

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedLoans.filter((l) => {
      const matchesStatus = statusFilter === 'All' || l.status === statusFilter;
      const matchesSearch =
        !q ||
        l.id.toLowerCase().includes(q) ||
        l.memberName.toLowerCase().includes(q) ||
        l.purpose.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [enrichedLoans, search, statusFilter]);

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
              {formatCurrency(kpis.availablePool)}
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
          value={formatCurrency(kpis.totalDisbursed)}
          subtitle={`${loans.length} total loans issued`}
          badgeText="Cumulative Principal"
          badgeVariant="gold"
          icon={Landmark}
          accent="gold"
        />
        <KpiCard
          title="Outstanding Loan Amount"
          value={formatCurrency(kpis.totalOutstandingLoans)}
          subtitle={`Pool Available: ${formatCurrency(kpis.availablePool)}`}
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
          icon={AlertCircle}
          accent="emerald"
        />
        <KpiCard
          title="Fully Repaid Loans"
          value={String(kpis.repaidLoansCount)}
          subtitle={`${formatCurrency(kpis.totalRepayments)} total recovered`}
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
              { label: `All (${loans.length})`, value: 'All' },
              { label: `Active (${kpis.activeLoansCount})`, value: 'Active' },
              { label: `Repaid (${kpis.repaidLoansCount})`, value: 'Repaid' },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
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
        {filteredLoans.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Landmark}
              title="No matching loans found"
              description="Adjust your search or status filter, or disburse a new loan from the available pool."
            />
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
                {filteredLoans.map((loan) => (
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
                      {formatCurrency(loan.principal)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-[#32866A]">
                        {formatCurrency(loan.repaid)}
                      </div>
                      <div className="mt-1 ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-[#E6EAE6]">
                        <div
                          className="h-full rounded-full bg-[#32866A]"
                          style={{ width: `${loan.progressPct}%` }}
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

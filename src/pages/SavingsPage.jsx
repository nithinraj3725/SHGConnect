import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PiggyBank,
  CalendarCheck,
  Clock,
  TrendingUp,
  Search,
  Eye,
  Plus,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';
import { Card, KpiCard } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { ContributionForm } from '../components/forms/ContributionForm';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

function getStartOfWeekISO(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dt = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dt}`;
}

export function SavingsPage() {
  const { members, contributions, kpis, openQuickModal } = useSHG();

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');
  const [selectedTx, setSelectedTx] = useState(null);
  const [preselectedMemberId, setPreselectedMemberId] = useState('');

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const today = getTodayISO();
  const weekStart = getStartOfWeekISO(today);
  const currentMonth = today.slice(0, 7);

  const weeklyCollections = useMemo(
    () =>
      contributions
        .filter((c) => c.date >= weekStart && c.date <= today)
        .reduce((sum, c) => sum + Number(c.amount || 0), 0),
    [contributions, weekStart, today]
  );

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'Active'),
    [members]
  );

  const paidThisWeekMemberIds = useMemo(() => {
    return new Set(
      contributions
        .filter((c) => c.date >= weekStart && c.date <= today)
        .map((c) => c.memberId)
    );
  }, [contributions, weekStart, today]);

  const pendingMembers = useMemo(
    () => activeMembers.filter((m) => !paidThisWeekMemberIds.has(m.id)),
    [activeMembers, paidThisWeekMemberIds]
  );

  const pendingContributionAmount = useMemo(
    () =>
      pendingMembers.reduce(
        (sum, m) => sum + Number(m.weeklyContributionAmount || 0),
        0
      ),
    [pendingMembers]
  );

  const monthlyCount = useMemo(
    () => contributions.filter((c) => c.date.startsWith(currentMonth)).length,
    [contributions, currentMonth]
  );

  const filteredContributions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...contributions]
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.id.localeCompare(a.id);
      })
      .filter((c) => {
        const m = memberMap.get(c.memberId);
        const matchesMethod =
          methodFilter === 'All' || c.paymentMethod === methodFilter;
        const matchesSearch =
          !q ||
          c.id.toLowerCase().includes(q) ||
          (m?.fullName || '').toLowerCase().includes(q) ||
          (c.remarks || '').toLowerCase().includes(q);
        return matchesMethod && matchesSearch;
      });
  }, [contributions, memberMap, search, methodFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#26352F]">
            Savings & Contributions
          </h2>
          <p className="mt-1 text-xs text-[#77817A]">
            Record weekly member deposits, monitor pending collections, and audit contribution receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuickModal('contribution')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B2C26]"
        >
          <Plus className="h-4 w-4 text-[#C6A66B]" />
          Quick Record Modal
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Contributions Collected"
          value={formatCurrency(kpis.totalSavings)}
          subtitle={`${contributions.length} recorded deposits`}
          badgeText="All-Time Corpus"
          badgeVariant="success"
          icon={PiggyBank}
          accent="emerald"
        />
        <KpiCard
          title="Current Week's Collections"
          value={formatCurrency(weeklyCollections)}
          subtitle={`${paidThisWeekMemberIds.size} of ${activeMembers.length} active members paid`}
          badgeText={`Since ${formatDate(weekStart)}`}
          badgeVariant="gold"
          icon={CalendarCheck}
          accent="gold"
        />
        <KpiCard
          title="Pending Contributions"
          value={formatCurrency(pendingContributionAmount)}
          subtitle={`${pendingMembers.length} active members due this week`}
          badgeText={pendingMembers.length === 0 ? '100% Collected' : 'Action Needed'}
          badgeVariant={pendingMembers.length === 0 ? 'success' : 'warning'}
          icon={Clock}
          accent="warning"
        />
        <KpiCard
          title="Monthly Collection Stats"
          value={formatCurrency(kpis.currentMonthContributions)}
          subtitle={`${monthlyCount} deposits in Dec 2026`}
          badgeText={`${Math.round((paidThisWeekMemberIds.size / Math.max(1, activeMembers.length)) * 100)}% weekly rate`}
          badgeVariant="success"
          icon={TrendingUp}
          accent="sage"
        />
      </div>

      {/* Form + Pending Weekly Members */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 border-b border-[#E8E9E3] pb-3">
            <h3 className="text-sm font-semibold text-[#26352F]">
              Record Member Contribution
            </h3>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Contributions immediately update total group savings and available loan pool.
            </p>
          </div>
          <ContributionForm
            defaultMemberId={preselectedMemberId}
            onSuccess={() => setPreselectedMemberId('')}
          />
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#26352F]">
                Pending This Week
              </h3>
              <span className="rounded-full bg-[#D49B42]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#A77421]">
                {pendingMembers.length} Due
              </span>
            </div>
            <p className="mb-4 text-xs text-[#77817A]">
              Active members yet to submit their weekly savings for week of {formatDate(weekStart)}.
            </p>

            {pendingMembers.length === 0 ? (
              <div className="rounded-xl border border-[#32866A]/20 bg-[#32866A]/8 p-4 text-center text-xs text-[#32866A]">
                All active members have completed their contribution for this week!
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#26352F]">
                        {m.fullName}
                      </p>
                      <p className="text-[11px] text-[#77817A] tabular-nums">
                        {m.id} · Due: {formatCurrency(m.weeklyContributionAmount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreselectedMemberId(m.id)}
                      className="shrink-0 rounded-lg bg-[#123D35] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#0B2C26]"
                    >
                      Select
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Contributions History Table */}
      <Card padding="p-0">
        <div className="flex flex-col gap-3 border-b border-[#E8E9E3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-sm font-semibold text-[#26352F]">
              Contributions History
            </h3>
            <p className="mt-0.5 text-xs text-[#77817A]">
              Showing {filteredContributions.length} of {contributions.length} contribution entries
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#77817A]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, member, remarks..."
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

        {filteredContributions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={PiggyBank}
              title="No matching contributions"
              description="Try changing your search query or payment method filter."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Member Name</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Recorded By</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {filteredContributions.map((c) => {
                  const member = memberMap.get(c.memberId);
                  return (
                    <tr
                      key={c.id}
                      className="transition-colors hover:bg-[#F6F4ED]/45"
                    >
                      <td className="px-5 py-3.5 font-mono text-[11px] font-medium text-[#26352F]">
                        {c.id}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/members/${c.memberId}`}
                          className="font-medium text-[#26352F] hover:text-[#123D35] hover:underline"
                        >
                          {member?.fullName || c.memberId}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                        {formatCurrency(c.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                        {formatDate(c.date)}
                      </td>
                      <td className="px-4 py-3.5 text-[#77817A]">{c.recordedBy}</td>
                      <td className="px-4 py-3.5">{getStatusBadge(c.status)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedTx({
                              ...c,
                              memberName: member?.fullName || c.memberId,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E8E9E3] bg-white px-2.5 py-1 text-[11px] font-medium text-[#26352F] hover:bg-[#F6F4ED]"
                        >
                          <Eye className="h-3 w-3 text-[#123D35]" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Contribution Detail Modal */}
      <Modal
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Contribution Receipt Details"
        subtitle={selectedTx?.id}
      >
        {selectedTx && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/70 p-4 text-center">
              <p className="text-xs text-[#77817A]">Contribution Amount</p>
              <p className="mt-1 text-2xl font-bold text-[#32866A] tabular-nums">
                {formatCurrency(selectedTx.amount)}
              </p>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-[#E8E9E3]/70 pb-2">
                <span className="text-[#77817A]">Member</span>
                <span className="font-semibold text-[#26352F]">{selectedTx.memberName}</span>
              </div>
              <div className="flex justify-between border-b border-[#E8E9E3]/70 pb-2">
                <span className="text-[#77817A]">Contribution Date</span>
                <span className="font-medium text-[#26352F]">{formatDate(selectedTx.date)}</span>
              </div>
              <div className="flex justify-between border-b border-[#E8E9E3]/70 pb-2">
                <span className="text-[#77817A]">Payment Method</span>
                <span className="font-medium text-[#26352F]">{selectedTx.paymentMethod}</span>
              </div>
              <div className="flex justify-between border-b border-[#E8E9E3]/70 pb-2">
                <span className="text-[#77817A]">Recorded By</span>
                <span className="font-medium text-[#26352F]">{selectedTx.recordedBy}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#77817A]">Remarks</span>
                <span className="font-medium text-[#26352F] text-right max-w-xs">
                  {selectedTx.remarks || '—'}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const refId = selectedTx.id;
                  setSelectedTx(null);
                  openQuickModal('correction', { refId });
                }}
                className="rounded-xl border border-[#D49B42]/40 bg-[#D49B42]/10 px-3.5 py-2 text-xs font-semibold text-[#9A6D20] hover:bg-[#D49B42]/20"
              >
                Post Correction Entry
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="rounded-xl bg-[#123D35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B2C26]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

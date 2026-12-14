import { useEffect, useMemo, useState } from 'react';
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
import { getAdminDashboard } from '../services/dashboardService';
import { getContribution, listContributions } from '../services/contributionService';
import { listMembers } from '../services/memberService';
import { getApiErrorMessage } from '../utils/apiErrorMessage';
import { formatCurrency, formatDate, formatMonthLabel, getTodayISO } from '../utils/formatters';
import { Card, KpiCard } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { ContributionForm } from '../components/forms/ContributionForm';
import { Modal } from '../components/ui/Modal';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';

async function loadAllPages(fetchPage, signal) {
  const firstPage = await fetchPage(1, signal);
  const results = [...firstPage.items];
  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await fetchPage(page, signal);
    results.push(...nextPage.items);
  }
  return results;
}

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
  const { openQuickModal, operationsVersion } = useSHG();
  const [members, setMembers] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [weekContributions, setWeekContributions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');
  const [memberFilter, setMemberFilter] = useState('All');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [preselectedMemberId, setPreselectedMemberId] = useState('');
  const [page, setPage] = useState(1);

  const today = getTodayISO();
  const weekStart = getStartOfWeekISO(today);
  const currentMonth = today.slice(0, 7);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const filters = {
      page,
      limit: 20,
      ...(methodFilter !== 'All' ? { paymentMethod: methodFilter } : {}),
      ...(memberFilter !== 'All' ? { memberId: memberFilter } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    };
    Promise.all([
      listContributions(filters, { signal: controller.signal }),
      loadAllPages(async (currentPage, signal) => {
        const result = await listMembers({ page: currentPage, limit: 100 }, { signal });
        return { items: result.members, pagination: result.pagination };
      }, controller.signal),
      loadAllPages(async (currentPage, signal) => {
        const result = await listContributions({
          page: currentPage,
          limit: 100,
          from: weekStart,
          to: today,
        }, { signal });
        return { items: result.contributions, pagination: result.pagination };
      }, controller.signal),
      getAdminDashboard({}, { signal: controller.signal }),
    ])
      .then(([contributionResult, allMembers, thisWeek, dashboard]) => {
        setContributions(contributionResult.contributions);
        setPagination(contributionResult.pagination);
        setMembers(allMembers);
        setWeekContributions(thisWeek);
        setSummary(dashboard.summary);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          setError(getApiErrorMessage(requestError, 'Could not load contributions.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [from, memberFilter, methodFilter, operationsVersion, page, retryVersion, to, today, weekStart]);

  const memberMap = useMemo(
    () => new Map(members.map((member) => [member.id, member])),
    [members]
  );

  const weeklyCollections = useMemo(
    () =>
      weekContributions
        .filter((contribution) => String(contribution.status).toLowerCase() === 'completed')
        .reduce((sum, contribution) => sum + Number(contribution.amount || 0), 0),
    [weekContributions]
  );

  const activeMembers = useMemo(
    () => members.filter((member) => String(member.status).toLowerCase() === 'active'),
    [members]
  );

  const paidThisWeekMemberIds = useMemo(() => {
    return new Set(
      weekContributions
        .filter((contribution) => String(contribution.status).toLowerCase() === 'completed')
        .map((contribution) => contribution.memberId)
    );
  }, [weekContributions]);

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
  const paidActiveMemberCount = activeMembers.filter((member) => paidThisWeekMemberIds.has(member.id)).length;
  const weeklyCollectionRate = Math.round(
    (paidActiveMemberCount / Math.max(1, activeMembers.length)) * 100
  );

  const filteredContributions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contributions.filter((contribution) => {
      const member = memberMap.get(contribution.memberId);
      return !q ||
        contribution.id.toLowerCase().includes(q) ||
        (member?.fullName || '').toLowerCase().includes(q) ||
        (contribution.remarks || contribution.notes || '').toLowerCase().includes(q);
    });
  }, [contributions, memberMap, search]);

  const handleViewContribution = async (contribution) => {
    const member = memberMap.get(contribution.memberId);
    setSelectedTx({
      ...contribution,
      memberName: member?.fullName || contribution.memberId,
      remarks: contribution.remarks || contribution.notes || '',
    });
    setDetailLoading(true);
    setDetailError('');
    try {
      const details = await getContribution(contribution.id);
      setSelectedTx({
        ...details,
        memberName: member?.fullName || details.memberId,
        remarks: details.remarks || details.notes || '',
      });
    } catch (requestError) {
      setDetailError(getApiErrorMessage(requestError, 'Could not load contribution details.'));
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading && contributions.length === 0 && !summary) {
    return <LoadingState message="Loading contributions..." />;
  }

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
          title="Total Group Savings"
          value={formatCurrency(summary?.totalSavings || 0)}
          subtitle="Backend-calculated completed savings and corrections"
          badgeText="All-Time Corpus"
          badgeVariant="success"
          icon={PiggyBank}
          accent="emerald"
        />
        <KpiCard
          title="Current Week's Collections"
          value={formatCurrency(weeklyCollections)}
          subtitle={`${paidActiveMemberCount} of ${activeMembers.length} active members paid`}
          badgeText={`Since ${formatDate(weekStart)}`}
          badgeVariant="gold"
          icon={CalendarCheck}
          accent="gold"
        />
        <KpiCard
          title="Pending Contributions"
          value={formatCurrency(pendingContributionAmount)}
          subtitle={`${pendingMembers.length} active members due; planned dues, not collected savings`}
          badgeText={pendingMembers.length === 0 ? '100% Collected' : 'Action Needed'}
          badgeVariant={pendingMembers.length === 0 ? 'success' : 'warning'}
          icon={Clock}
          accent="warning"
        />
        <KpiCard
          title="Monthly Collection Stats"
          value={formatCurrency(summary?.currentMonthContributions || 0)}
          subtitle={`${formatMonthLabel(currentMonth)} actual savings recorded`}
          badgeText={`${weeklyCollectionRate}% weekly rate`}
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
              Completed contributions update backend savings and the available loan pool.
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
              Planned weekly dues for active members yet to submit for the week of {formatDate(weekStart)}; these are not counted as savings.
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
              Showing {filteredContributions.length} of {pagination.total} contribution entries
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
              onChange={(e) => {
                setPage(1);
                setMethodFilter(e.target.value);
              }}
              className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-2 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="All">All Methods</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
            <select
              aria-label="Filter contributions by member"
              value={memberFilter}
              onChange={(event) => {
                setPage(1);
                setMemberFilter(event.target.value);
              }}
              className="max-w-44 rounded-xl border border-[#E8E9E3] bg-white px-3 py-2 text-xs text-[#26352F]"
            >
              <option value="All">All Members</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.fullName}</option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Contributions from date"
              value={from}
              onChange={(event) => {
                setPage(1);
                setFrom(event.target.value);
              }}
              className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-2 text-xs text-[#26352F]"
            />
            <input
              type="date"
              aria-label="Contributions to date"
              value={to}
              onChange={(event) => {
                setPage(1);
                setTo(event.target.value);
              }}
              className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-2 text-xs text-[#26352F]"
            />
          </div>
        </div>

        {error && (
          <div role="alert" className="mx-5 mt-4 rounded-xl border border-[#C85C55]/25 bg-[#C85C55]/8 px-3.5 py-2.5 text-xs text-[#C85C55]">
            {error}
            <button type="button" className="ml-3 font-semibold underline" onClick={() => setRetryVersion((version) => version + 1)}>
              Retry
            </button>
          </div>
        )}
        {loading ? (
          <div className="p-6"><LoadingState message="Refreshing contributions..." /></div>
        ) : filteredContributions.length === 0 ? (
          <div className="p-6">
            {error ? (
              <EmptyState
                icon={PiggyBank}
                title="Contributions are unavailable"
                description="Retry the request to reload contribution data."
                actionLabel="Retry"
                onAction={() => setRetryVersion((version) => version + 1)}
              />
            ) : (
              <EmptyState
                icon={PiggyBank}
                title="No matching contributions"
                description="Try changing your search query or payment method filter."
              />
            )}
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
                      <td className="px-4 py-3.5 text-[#77817A]">{c.recordedBy || '—'}</td>
                      <td className="px-4 py-3.5">{getStatusBadge(c.status)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleViewContribution(c)}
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
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E8E9E3] px-5 py-3 text-xs">
            <span className="text-[#77817A]">
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} contributions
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

      {/* Contribution Detail Modal */}
      <Modal
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Contribution Receipt Details"
        subtitle={selectedTx?.id}
      >
        {detailLoading && <LoadingState message="Loading contribution details..." />}
        {detailError && <p role="alert" className="text-xs text-[#C85C55]">{detailError}</p>}
        {selectedTx && !detailLoading && (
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
                  {selectedTx.remarks || selectedTx.notes || '—'}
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

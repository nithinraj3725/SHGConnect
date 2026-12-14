import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowUpDown,
  FileDiff,
  Search,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { listGroupLedger } from '../services/ledgerService';
import { listMembers } from '../services/memberService';
import { getApiErrorMessage } from '../utils/apiErrorMessage';
import { exportToCSV, formatCurrency, formatDate } from '../utils/formatters';
import { Card } from '../components/ui/Card';
import { getTransactionTypeBadge } from '../components/ui/Badge';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function TransactionsPage() {
  const { operationsVersion, openQuickModal } = useSHG();
  const [ledger, setLedger] = useState([]);
  const [members, setMembers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [memberFilter, setMemberFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date-desc');
  const [page, setPage] = useState(1);
  const [selectedEntry, setSelectedEntry] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const normalizedSearch = search.trim();
    const memberSearchSupported = normalizedSearch && members.some(
      (member) =>
        member.id.toLowerCase().includes(normalizedSearch.toLowerCase()) ||
        member.fullName.toLowerCase().includes(normalizedSearch.toLowerCase())
    );
    const serverSort = sortBy === 'date-asc' ? 'asc' : 'desc';
    const filters = {
      page,
      limit: 20,
      sort: serverSort,
      ...(typeFilter !== 'All' ? {
        type: {
          Contribution: 'contribution',
          'Loan Disbursement': 'loan',
          Repayment: 'repayment',
          Correction: 'correction',
        }[typeFilter],
      } : {}),
      ...(memberFilter !== 'All' ? { memberId: memberFilter } : {}),
      ...(dateFrom ? { from: dateFrom } : {}),
      ...(dateTo ? { to: dateTo } : {}),
      ...(memberSearchSupported ? { search: normalizedSearch } : {}),
    };

    Promise.all([
      listGroupLedger(filters, { signal: controller.signal }),
      listMembers({ page: 1, limit: 100 }, { signal: controller.signal }),
    ])
      .then(([ledgerResult, memberResult]) => {
        setLedger(ledgerResult.entries);
        setPagination(ledgerResult.pagination);
        setMembers(memberResult.members);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          setError(getApiErrorMessage(requestError, 'Could not load the transaction ledger.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [dateFrom, dateTo, memberFilter, operationsVersion, page, retryVersion, search, sortBy, typeFilter]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ledger.filter((entry) =>
        !q ||
        entry.id.toLowerCase().includes(q) ||
        (entry.memberName || '').toLowerCase().includes(q) ||
        (entry.memberId || '').toLowerCase().includes(q) ||
        (entry.description || '').toLowerCase().includes(q)
    );

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'date-asc':
          return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
        case 'amount-desc':
          return b.amount - a.amount;
        case 'amount-asc':
          return a.amount - b.amount;
        case 'type-asc':
          return a.type.localeCompare(b.type);
        case 'date-desc':
        default:
          return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
      }
    });
  }, [ledger, search, sortBy]);

  const handleExportCSV = () => {
    exportToCSV(
      'SHGConnect_Transaction_Ledger',
      [
        { key: 'id', label: 'Transaction ID' },
        { key: 'memberName', label: 'Member' },
        { key: 'type', label: 'Transaction Type' },
        { key: 'amount', label: 'Amount (INR)' },
        { key: 'date', label: 'Date' },
        { key: 'recordedBy', label: 'Recorded By' },
        { key: 'description', label: 'Description' },
      ],
      filteredLedger
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#26352F]">
            Unified Transaction Ledger
          </h2>
          <p className="mt-1 text-xs text-[#77817A]">
            Immutable audit log of all savings contributions, loan disbursements, repayments, and correction entries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
          >
            <Download className="h-3.5 w-3.5 text-[#123D35]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => openQuickModal('correction')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D49B42] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#BE8833]"
          >
            <FileDiff className="h-4 w-4" />
            Record Correction Entry
          </button>
        </div>
      </div>

      {/* Audit Policy Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#C6A66B]/35 bg-white px-4 py-3 text-xs text-[#26352F]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#C6A66B]" />
        <p>
          <strong>Financial Transparency Policy:</strong> Historical financial transactions cannot be permanently deleted. Any errors or reversals must be posted as a separate <strong>Correction Entry</strong> linked to the original transaction ID.
        </p>
      </div>

      {/* Filters & Sorting */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search Transaction ID, member, description..."
              className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 py-2.5 pl-10 pr-4 text-xs text-[#26352F] outline-none focus:border-[#123D35] focus:bg-white"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setPage(1);
              setTypeFilter(e.target.value);
            }}
            className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-2.5 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
          >
            <option value="All">All Transaction Types</option>
            <option value="Contribution">Savings Contributions</option>
            <option value="Loan Disbursement">Loan Disbursements</option>
            <option value="Repayment">Loan Repayments</option>
            <option value="Correction">Correction Entries</option>
          </select>

          <select
            aria-label="Filter transactions by member"
            value={memberFilter}
            onChange={(event) => {
              setPage(1);
              setMemberFilter(event.target.value);
            }}
            className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-2.5 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
          >
            <option value="All">All Members</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>{member.fullName}</option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setPage(1);
                setDateFrom(e.target.value);
              }}
              title="From date"
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-2.5 py-2 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
            />
            <span className="text-xs text-[#77817A]">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setPage(1);
                setDateTo(e.target.value);
              }}
              title="To date"
              className="w-full rounded-xl border border-[#E8E9E3] bg-white px-2.5 py-2 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
            />
          </div>

          <div className="relative">
            <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#77817A]" />
            <select
              value={sortBy}
              onChange={(e) => {
                setPage(1);
                setSortBy(e.target.value);
              }}
              className="w-full rounded-xl border border-[#E8E9E3] bg-white py-2.5 pl-9 pr-3 text-xs text-[#26352F] outline-none focus:border-[#123D35]"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="amount-desc">Highest Amount</option>
              <option value="amount-asc">Lowest Amount</option>
              <option value="type-asc">Group by Type</option>
            </select>
          </div>
          <p className="text-[11px] text-[#77817A] md:col-span-2 xl:col-span-6">
            Date, type, member, and date-range filters use the backend ledger. Amount/type sorting and transaction-ID search apply to the current page; member search supports backend name and ID matching.
          </p>
        </div>
      </Card>

      {/* Ledger Table */}
      <Card padding="p-0">
        {error && (
          <div role="alert" className="m-5 rounded-xl border border-[#C85C55]/25 bg-[#C85C55]/8 px-3.5 py-2.5 text-xs text-[#C85C55]">
            {error}
            <button type="button" className="ml-3 font-semibold underline" onClick={() => setRetryVersion((version) => version + 1)}>
              Retry
            </button>
          </div>
        )}
        {loading ? (
          <div className="p-6"><LoadingState message="Loading transaction ledger..." /></div>
        ) : filteredLedger.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ArrowLeftRight}
              title={error ? 'Ledger is unavailable' : 'No matching ledger entries'}
              description={error ? 'Retry to reload the transaction ledger.' : 'Try clearing date filters or changing your transaction type filter.'}
              actionLabel={error ? 'Retry' : 'Reset Filters'}
              onAction={error
                ? () => setRetryVersion((version) => version + 1)
                : () => {
                    setSearch('');
                    setTypeFilter('All');
                    setMemberFilter('All');
                    setDateFrom('');
                    setDateTo('');
                    setPage(1);
                  }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3.5">Transaction ID</th>
                  <th className="px-4 py-3.5">Member</th>
                  <th className="px-4 py-3.5">Transaction Type</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Recorded By</th>
                  <th className="px-4 py-3.5">Description</th>
                  <th className="px-5 py-3.5 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {filteredLedger.map((entry) => (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-[#F6F4ED]/45"
                  >
                    <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-[#26352F] whitespace-nowrap">
                      {entry.id}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {entry.memberId ? (
                        <Link
                          to={`/members/${entry.memberId}`}
                          className="font-medium text-[#26352F] hover:text-[#123D35] hover:underline"
                        >
                          {entry.memberName || entry.memberId}
                        </Link>
                      ) : (
                        <span className="font-medium text-[#26352F]">
                          {entry.memberName}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {getTransactionTypeBadge(entry.type)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          entry.type === 'Correction'
                            ? 'text-[#C85C55]'
                            : entry.type === 'Loan Disbursement'
                              ? 'text-[#A77421]'
                              : 'text-[#32866A]'
                        }
                      >
                        {formatCurrency(entry.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                      {formatDate(entry.date)}
                    </td>
                    <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                      {entry.recordedBy || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-[#26352F] max-w-xs truncate" title={entry.description}>
                      {entry.description}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="rounded-lg border border-[#E8E9E3] bg-white px-2.5 py-1 text-[11px] font-medium text-[#123D35] hover:bg-[#F6F4ED]"
                      >
                        Details
                      </button>
                      {entry.type !== 'Correction' ? (
                        <button
                          type="button"
                          onClick={() =>
                            openQuickModal('correction', { refId: entry.id })
                          }
                          className="rounded-lg border border-[#E8E9E3] bg-white px-2.5 py-1 text-[11px] font-medium text-[#77817A] transition-colors hover:border-[#D49B42]/40 hover:text-[#A77421]"
                          title="Post a correction entry referencing this transaction"
                        >
                          Correct
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#77817A]">Audit Entry</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E8E9E3] px-5 py-3 text-xs">
            <span className="text-[#77817A]">
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} transactions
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
      <Modal
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title="Transaction Details"
        subtitle={selectedEntry?.id}
      >
        {selectedEntry && (
          <dl className="space-y-3 text-xs">
            {[
              ['Transaction ID', selectedEntry.id],
              ['Member', selectedEntry.memberName || selectedEntry.memberId || '—'],
              ['Type', selectedEntry.type],
              ['Amount', formatCurrency(selectedEntry.amount)],
              ['Date', formatDate(selectedEntry.date)],
              ['Payment method', selectedEntry.paymentMethod || '—'],
              ['Description', selectedEntry.description || '—'],
              ['Reference', selectedEntry.referenceId || '—'],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-[#E8E9E3] pb-2">
                <dt className="text-[#77817A]">{label}</dt>
                <dd className="text-right font-medium text-[#26352F]">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Modal>
    </div>
  );
}

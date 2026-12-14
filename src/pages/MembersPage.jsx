import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Search,
  UserPlus,
  Eye,
  Pencil,
  UserCheck,
  UserX,
  Phone,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { useToast } from '../context/ToastContext';
import { listMembers, getMemberStatement, updateMember } from '../services/memberService';
import { getApiErrorMessage } from '../utils/apiErrorMessage';
import { formatCurrency, formatDate, getInitials } from '../utils/formatters';
import { Card } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { EmptyState, LoadingState } from '../components/ui/EmptyState';

export function MembersPage() {
  const { openQuickModal, operationsVersion, notifyOperationsChanged } = useSHG();
  const { showToast } = useToast();
  const [members, setMembers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);
  const [togglingMemberId, setTogglingMemberId] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let controller;
    const timer = setTimeout(async () => {
      controller = new AbortController();
      setLoading(true);
      setError('');
      const filters = {
        page,
        limit: 20,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter !== 'All' ? { status: statusFilter.toLowerCase() } : {}),
      };
      const countFilters = {
        page: 1,
        limit: 1,
        ...(search.trim() ? { search: search.trim() } : {}),
      };

      try {
        const [result, activeResult, inactiveResult] = await Promise.all([
          listMembers(filters, { signal: controller.signal }),
          listMembers({ ...countFilters, status: 'active' }, { signal: controller.signal }),
          listMembers({ ...countFilters, status: 'inactive' }, { signal: controller.signal }),
        ]);
        const enrichedMembers = await Promise.all(
          result.members.map(async (member) => {
            const statement = await getMemberStatement(member.id, {
              signal: controller.signal,
            });
            return {
              ...member,
              totalSavings: statement.summary.totalSavings,
              outstandingLoan: statement.summary.totalOutstandingLoan,
            };
          })
        );
        setMembers(enrichedMembers);
        setPagination(result.pagination);
        setActiveCount(activeResult.pagination.total);
        setInactiveCount(inactiveResult.pagination.total);
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(getApiErrorMessage(requestError, 'Could not load members.'));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller?.abort();
    };
  }, [operationsVersion, page, retryVersion, search, statusFilter]);

  const handleToggleStatus = async (member) => {
    setTogglingMemberId(member.id);
    setError('');
    try {
      await updateMember(member.id, {
        status: member.status === 'Active' ? 'Inactive' : 'Active',
      });
      notifyOperationsChanged();
      showToast({
        type: 'success',
        title: 'Membership Status Updated',
        message: `${member.fullName} is now ${member.status === 'Active' ? 'Inactive' : 'Active'}.`,
      });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update this member.'));
    } finally {
      setTogglingMemberId('');
    }
  };

  if (loading && members.length === 0) {
    return <LoadingState message="Loading members..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold tracking-tight text-[#26352F]">
              Members
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E9E3] bg-white px-3 py-1 text-xs font-semibold text-[#123D35]">
              <Users className="h-3.5 w-3.5 text-[#C6A66B]" />
              {pagination.total} Total ({activeCount} Active)
            </span>
          </div>
          <p className="mt-1 text-xs text-[#77817A]">
            Manage member profiles, savings balances, loan eligibility, and individual financial statements.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openQuickModal('member')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#123D35] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0B2C26]"
        >
          <UserPlus className="h-4 w-4 text-[#C6A66B]" />
          Add New Member
        </button>
      </div>

      {/* Filters & Search Bar */}
      <Card padding="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by member name, email, phone number, or ID..."
              className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 py-2.5 pl-10 pr-4 text-xs text-[#26352F] placeholder-[#77817A] outline-none transition-colors focus:border-[#123D35] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 p-1">
            {[
              { label: `All (${pagination.total})`, value: 'All' },
              { label: `Active (${activeCount})`, value: 'Active' },
              { label: `Inactive (${inactiveCount})`, value: 'Inactive' },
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

      {/* Members Table */}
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
          <div className="p-6"><LoadingState message="Refreshing members..." /></div>
        ) : members.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching members found"
              description="Try clearing your search filter or add a new member to the group."
              actionLabel="Clear Filters"
              onAction={() => {
                setSearch('');
                setStatusFilter('All');
                setPage(1);
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3.5">Member ID</th>
                  <th className="px-4 py-3.5">Member Name</th>
                  <th className="px-4 py-3.5">Email</th>
                  <th className="px-4 py-3.5">Phone Number</th>
                  <th className="px-4 py-3.5">Registered</th>
                  <th className="px-4 py-3.5 text-right">Total Savings</th>
                  <th className="px-4 py-3.5 text-right">Outstanding Loan</th>
                  <th className="px-4 py-3.5">Membership Status</th>
                  <th className="px-4 py-3.5">Login Account</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {members.map((member) => (
                  <tr
                    key={member.id}
                    className="transition-colors hover:bg-[#F6F4ED]/45"
                  >
                    <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-[#123D35]">
                      {member.id}
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/members/${member.id}`}
                        className="flex items-center gap-3 group"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E6EAE6] text-[11px] font-bold text-[#123D35]">
                          {getInitials(member.fullName)}
                        </div>
                        <div>
                          <p className="font-semibold text-[#26352F] group-hover:text-[#123D35] group-hover:underline">
                            {member.fullName}
                          </p>
                          <p className="text-[11px] text-[#77817A]">
                            Joined {formatDate(member.joiningDate)}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-[#26352F]">
                      {member.email || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-[#26352F] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-[#77817A]" />
                        {member.phone}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[#26352F] whitespace-nowrap">
                      {formatDate(member.registrationDate)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums whitespace-nowrap">
                      {formatCurrency(member.totalSavings)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {member.outstandingLoan > 0 ? (
                        <span className="text-[#D49B42]">
                          {formatCurrency(member.outstandingLoan)}
                        </span>
                      ) : (
                        <span className="text-[#77817A]">₹0</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">{getStatusBadge(member.status)}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className={member.loginAccountStatus === 'Active' ? 'font-medium text-[#32866A]' : 'text-[#77817A]'}>
                        {member.loginAccountStatus || (member.hasLoginAccount ? 'Active' : 'Not set up')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Link
                          to={`/members/${member.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E8E9E3] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#26352F] transition-colors hover:bg-[#F6F4ED]"
                          title="View Member Profile"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#123D35]" />
                          Profile
                        </Link>
                        <button
                          type="button"
                          onClick={() => openQuickModal('member', { member })}
                          className="rounded-lg border border-[#E8E9E3] bg-white p-1.5 text-[#77817A] transition-colors hover:bg-[#F6F4ED] hover:text-[#123D35]"
                          title="Edit Member"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(member)}
                          disabled={togglingMemberId === member.id}
                          className="rounded-lg border border-[#E8E9E3] bg-white p-1.5 text-[#77817A] transition-colors hover:bg-[#F6F4ED] hover:text-[#123D35]"
                          title={
                            member.status === 'Active'
                              ? 'Mark Inactive'
                              : 'Activate Member'
                          }
                        >
                          {togglingMemberId === member.id ? (
                            <span className="text-[10px]">…</span>
                          ) : member.status === 'Active' ? (
                            <UserX className="h-3.5 w-3.5 text-[#C85C55]" />
                          ) : (
                            <UserCheck className="h-3.5 w-3.5 text-[#32866A]" />
                          )}
                        </button>
                      </div>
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
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} members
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

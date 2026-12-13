import { useMemo, useState } from 'react';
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
import { formatCurrency, formatDate, getInitials } from '../utils/formatters';
import {
  getMemberOutstandingLoanAmount,
  getMemberSavings,
} from '../utils/finance';
import { Card } from '../components/ui/Card';
import { getStatusBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

export function MembersPage() {
  const {
    members,
    contributions,
    loans,
    repayments,
    corrections,
    openQuickModal,
    toggleMemberStatus,
  } = useSHG();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const enrichedMembers = useMemo(() => {
    return members.map((member) => ({
      ...member,
      totalSavings: getMemberSavings(member.id, contributions, corrections),
      outstandingLoan: getMemberOutstandingLoanAmount(
        member.id,
        loans,
        repayments,
        corrections
      ),
    }));
  }, [members, contributions, loans, repayments, corrections]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedMembers.filter((m) => {
      const matchesStatus =
        statusFilter === 'All' || m.status === statusFilter;
      const matchesSearch =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [enrichedMembers, search, statusFilter]);

  const activeCount = members.filter((m) => m.status === 'Active').length;
  const inactiveCount = members.length - activeCount;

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
              {members.length} Total ({activeCount} Active)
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
              placeholder="Search by member name, phone number, or ID..."
              className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/50 py-2.5 pl-10 pr-4 text-xs text-[#26352F] placeholder-[#77817A] outline-none transition-colors focus:border-[#123D35] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 p-1">
            {[
              { label: `All (${members.length})`, value: 'All' },
              { label: `Active (${activeCount})`, value: 'Active' },
              { label: `Inactive (${inactiveCount})`, value: 'Inactive' },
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

      {/* Members Table */}
      <Card padding="p-0">
        {filteredMembers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching members found"
              description="Try clearing your search filter or add a new member to the group."
              actionLabel="Clear Filters"
              onAction={() => {
                setSearch('');
                setStatusFilter('All');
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
                  <th className="px-4 py-3.5">Phone Number</th>
                  <th className="px-4 py-3.5 text-right">Total Savings</th>
                  <th className="px-4 py-3.5 text-right">Outstanding Loan</th>
                  <th className="px-4 py-3.5">Membership Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {filteredMembers.map((member) => (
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
                    <td className="px-4 py-3.5 text-[#26352F] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-[#77817A]" />
                        {member.phone}
                      </span>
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
                          onClick={() => toggleMemberStatus(member.id)}
                          className="rounded-lg border border-[#E8E9E3] bg-white p-1.5 text-[#77817A] transition-colors hover:bg-[#F6F4ED] hover:text-[#123D35]"
                          title={
                            member.status === 'Active'
                              ? 'Mark Inactive'
                              : 'Activate Member'
                          }
                        >
                          {member.status === 'Active' ? (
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
      </Card>
    </div>
  );
}

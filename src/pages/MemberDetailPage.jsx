import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Download,
  Landmark,
  MapPin,
  Pencil,
  Phone,
  PiggyBank,
  Printer,
  Receipt,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import {
  exportToCSV,
  formatCurrency,
  formatDate,
  getInitials,
} from '../utils/formatters';
import {
  getLoanOutstanding,
  getLoanRepaidAmount,
  getLoanStatus,
  getMemberActiveLoan,
  getMemberOutstandingLoanAmount,
  getMemberSavings,
} from '../utils/finance';
import { Card } from '../components/ui/Card';
import { getStatusBadge, getTransactionTypeBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

export function MemberDetailPage() {
  const { memberId } = useParams();
  const {
    members,
    contributions,
    loans,
    repayments,
    corrections,
    ledger,
    openQuickModal,
  } = useSHG();

  const [activeTab, setActiveTab] = useState('statement');

  const member = members.find((m) => m.id === memberId);

  const memberSavings = useMemo(
    () => (member ? getMemberSavings(member.id, contributions, corrections) : 0),
    [member, contributions, corrections]
  );

  const memberOutstanding = useMemo(
    () =>
      member
        ? getMemberOutstandingLoanAmount(member.id, loans, repayments, corrections)
        : 0,
    [member, loans, repayments, corrections]
  );

  const activeLoan = useMemo(
    () => (member ? getMemberActiveLoan(member.id, loans, repayments, corrections) : null),
    [member, loans, repayments, corrections]
  );

  const memberContributions = useMemo(
    () =>
      contributions
        .filter((c) => c.memberId === memberId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [contributions, memberId]
  );

  const memberLoans = useMemo(
    () =>
      loans
        .filter((l) => l.memberId === memberId)
        .map((l) => ({
          ...l,
          repaid: getLoanRepaidAmount(l.id, repayments, corrections),
          outstanding: getLoanOutstanding(l, repayments, corrections),
          status: getLoanStatus(l, repayments, corrections),
        }))
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    [loans, repayments, corrections, memberId]
  );

  const memberRepayments = useMemo(
    () =>
      repayments
        .filter((r) => r.memberId === memberId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [repayments, memberId]
  );

  const memberStatement = useMemo(
    () => ledger.filter((entry) => entry.memberId === memberId),
    [ledger, memberId]
  );

  if (!member) {
    return (
      <Card>
        <EmptyState
          title="Member Not Found"
          description={`No member profile exists with ID ${memberId}.`}
          actionLabel="Back to Members"
          onAction={() => window.history.back()}
        />
      </Card>
    );
  }

  const handleExportStatement = () => {
    exportToCSV(
      `${member.id}_${member.fullName.replace(/\s+/g, '_')}_statement`,
      [
        { key: 'id', label: 'Transaction ID' },
        { key: 'date', label: 'Date' },
        { key: 'type', label: 'Type' },
        { key: 'amount', label: 'Amount (INR)' },
        { key: 'paymentMethod', label: 'Payment Method' },
        { key: 'status', label: 'Status' },
        { key: 'description', label: 'Description' },
      ],
      memberStatement
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/members"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Members
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickModal('member', { member })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
          >
            <Pencil className="h-3.5 w-3.5 text-[#123D35]" />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() => openQuickModal('contribution', { memberId: member.id })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#123D35] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B2C26]"
          >
            <PiggyBank className="h-3.5 w-3.5 text-[#C6A66B]" />
            Record Contribution
          </button>
          {activeLoan ? (
            <button
              type="button"
              onClick={() => openQuickModal('repayment', { loanId: activeLoan.id })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#123D35]/25 bg-[#123D35]/8 px-3.5 py-2 text-xs font-semibold text-[#123D35] hover:bg-[#123D35]/15"
            >
              <Receipt className="h-3.5 w-3.5" />
              Record Repayment
            </button>
          ) : (
            member.status === 'Active' && (
              <button
                type="button"
                onClick={() => openQuickModal('loan', { memberId: member.id })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C6A66B]/40 bg-[#C6A66B]/15 px-3.5 py-2 text-xs font-semibold text-[#7D5E26] hover:bg-[#C6A66B]/25"
              >
                <Landmark className="h-3.5 w-3.5" />
                Disburse Loan
              </button>
            )
          )}
        </div>
      </div>

      {/* Personal Info & Financial Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#123D35] text-lg font-bold text-[#C6A66B]">
                {getInitials(member.fullName)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-bold text-[#26352F]">
                    {member.fullName}
                  </h2>
                  {getStatusBadge(member.status)}
                </div>
                <p className="mt-0.5 font-mono text-xs text-[#77817A]">
                  {member.id} · {member.role || 'Member'}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-[#26352F] sm:grid-cols-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-[#77817A]" />
                    {member.phone}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#77817A]" />
                    Joined {formatDate(member.joiningDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 sm:col-span-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#77817A]" />
                    {member.address}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/70 px-4 py-2.5 text-left sm:text-right">
              <p className="text-[11px] text-[#77817A]">Weekly Pledge</p>
              <p className="text-base font-bold text-[#123D35] tabular-nums">
                {formatCurrency(member.weeklyContributionAmount)}
              </p>
            </div>
          </div>
        </Card>

        {/* Member Financial Balances */}
        <Card className="flex flex-col justify-between bg-white">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E9E3] pb-3">
              <div>
                <p className="text-[11px] font-medium tracking-wide text-[#77817A] uppercase">
                  Total Savings
                </p>
                <p className="mt-1 text-2xl font-bold text-[#32866A] tabular-nums">
                  {formatCurrency(memberSavings)}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#32866A]/10 text-[#32866A]">
                <PiggyBank className="h-5 w-5" />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium tracking-wide text-[#77817A] uppercase">
                  Outstanding Loan
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tabular-nums ${
                    memberOutstanding > 0 ? 'text-[#D49B42]' : 'text-[#26352F]'
                  }`}
                >
                  {formatCurrency(memberOutstanding)}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D49B42]/12 text-[#A77421]">
                <Landmark className="h-5 w-5" />
              </div>
            </div>
          </div>

          <p className="mt-4 rounded-xl bg-[#F6F4ED] px-3 py-2 text-[11px] text-[#77817A]">
            {activeLoan ? (
              <span>
                Active Loan: <strong className="text-[#26352F]">{activeLoan.id}</strong> (Ineligible for new loan until settled)
              </span>
            ) : (
              <span className="text-[#32866A] font-medium">
                No active unpaid loan · Eligible for loan disbursement
              </span>
            )}
          </p>
        </Card>
      </div>

      {/* Member History & Financial Statement Tabs */}
      <Card padding="p-0">
        <div className="flex flex-col gap-3 border-b border-[#E8E9E3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'statement', label: `Financial Statement (${memberStatement.length})` },
              { id: 'contributions', label: `Contributions (${memberContributions.length})` },
              { id: 'loans', label: `Loans (${memberLoans.length})` },
              { id: 'repayments', label: `Repayments (${memberRepayments.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#123D35] text-white'
                    : 'bg-[#F6F4ED]/70 text-[#77817A] hover:text-[#26352F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportStatement}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3 py-1.5 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
            >
              <Download className="h-3.5 w-3.5 text-[#123D35]" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3 py-1.5 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
            >
              <Printer className="h-3.5 w-3.5 text-[#123D35]" />
              Print Statement
            </button>
          </div>
        </div>

        {/* Statement Tab */}
        {activeTab === 'statement' && (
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
                {memberStatement.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-[#77817A]">
                      No financial entries recorded for this member yet.
                    </td>
                  </tr>
                ) : (
                  memberStatement.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F6F4ED]/40">
                      <td className="px-5 py-3.5 font-mono text-[11px] font-medium text-[#26352F]">
                        {row.id}
                      </td>
                      <td className="px-4 py-3.5 text-[#77817A] whitespace-nowrap">
                        {formatDate(row.date)}
                      </td>
                      <td className="px-4 py-3.5">{getTransactionTypeBadge(row.type)}</td>
                      <td className="px-4 py-3.5 text-[#77817A]">{row.paymentMethod}</td>
                      <td className="px-4 py-3.5 text-[#26352F]">{row.description}</td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#26352F] tabular-nums whitespace-nowrap">
                        {formatCurrency(row.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">{getStatusBadge(row.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Contributions History Tab */}
        {activeTab === 'contributions' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Remarks</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {memberContributions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-[#77817A]">
                      No contributions recorded yet.
                    </td>
                  </tr>
                ) : (
                  memberContributions.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F6F4ED]/40">
                      <td className="px-5 py-3.5 font-mono text-[11px] font-medium">{c.id}</td>
                      <td className="px-4 py-3.5 text-[#77817A]">{formatDate(c.date)}</td>
                      <td className="px-4 py-3.5">{c.paymentMethod}</td>
                      <td className="px-4 py-3.5 text-[#77817A]">{c.remarks}</td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                        {formatCurrency(c.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">{getStatusBadge(c.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Loan History Tab */}
        {activeTab === 'loans' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Loan ID</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3 text-right">Principal</th>
                  <th className="px-4 py-3 text-right">Repaid</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {memberLoans.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-[#77817A]">
                      This member has not taken any loans.
                    </td>
                  </tr>
                ) : (
                  memberLoans.map((l) => (
                    <tr key={l.id} className="hover:bg-[#F6F4ED]/40">
                      <td className="px-5 py-3.5 font-mono text-[11px] font-semibold">
                        <Link to={`/loans/${l.id}`} className="text-[#123D35] hover:underline">
                          {l.id}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-[#77817A]">{formatDate(l.issueDate)}</td>
                      <td className="px-4 py-3.5">{l.purpose}</td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {formatCurrency(l.principalAmount)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#32866A] tabular-nums">
                        {formatCurrency(l.repaid)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#D49B42] tabular-nums">
                        {formatCurrency(l.outstanding)}
                      </td>
                      <td className="px-5 py-3.5 text-right">{getStatusBadge(l.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Repayment History Tab */}
        {activeTab === 'repayments' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E9E3] bg-[#F6F4ED]/60 text-[11px] font-semibold tracking-wide text-[#77817A] uppercase">
                  <th className="px-5 py-3">Repayment ID</th>
                  <th className="px-4 py-3">Loan ID</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Remarks</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E9E3]">
                {memberRepayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-[#77817A]">
                      No loan repayments recorded for this member.
                    </td>
                  </tr>
                ) : (
                  memberRepayments.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F6F4ED]/40">
                      <td className="px-5 py-3.5 font-mono text-[11px] font-medium">{r.id}</td>
                      <td className="px-4 py-3.5 font-mono text-[11px]">
                        <Link to={`/loans/${r.loanId}`} className="text-[#123D35] hover:underline">
                          {r.loanId}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-[#77817A]">{formatDate(r.date)}</td>
                      <td className="px-4 py-3.5">{r.paymentMethod}</td>
                      <td className="px-4 py-3.5 text-[#77817A]">{r.remarks}</td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#123D35] tabular-nums">
                        {formatCurrency(r.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">{getStatusBadge(r.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
  CheckCheck,
} from 'lucide-react';
import { useSHG } from '../../context/SHGContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate, getInitials, getTodayISO } from '../../utils/formatters';

function getPageMeta(pathname, members, loans) {
  if (pathname === '/') {
    return { title: 'Dashboard', breadcrumbs: ['SHGConnect', 'Overview'] };
  }
  if (pathname === '/members') {
    return { title: 'Members', breadcrumbs: ['SHGConnect', 'Members'] };
  }
  if (pathname.startsWith('/members/')) {
    const id = pathname.split('/')[2];
    const member = members.find((m) => m.id === id);
    return {
      title: member ? member.fullName : 'Member Profile',
      breadcrumbs: ['SHGConnect', 'Members', member ? member.id : id],
    };
  }
  if (pathname === '/savings') {
    return {
      title: 'Savings & Contributions',
      breadcrumbs: ['SHGConnect', 'Savings & Contributions'],
    };
  }
  if (pathname === '/loans') {
    return { title: 'Loans', breadcrumbs: ['SHGConnect', 'Loans'] };
  }
  if (pathname.startsWith('/loans/')) {
    const id = pathname.split('/')[2];
    const loan = loans.find((l) => l.id === id);
    return {
      title: loan ? `Loan ${loan.id}` : 'Loan Details',
      breadcrumbs: ['SHGConnect', 'Loans', id],
    };
  }
  if (pathname === '/repayments') {
    return { title: 'Repayments', breadcrumbs: ['SHGConnect', 'Repayments'] };
  }
  if (pathname === '/transactions') {
    return {
      title: 'Transaction History',
      breadcrumbs: ['SHGConnect', 'Transactions'],
    };
  }
  if (pathname === '/reports') {
    return {
      title: 'Reports & Analytics',
      breadcrumbs: ['SHGConnect', 'Reports & Analytics'],
    };
  }
  if (pathname === '/settings') {
    return { title: 'Settings', breadcrumbs: ['SHGConnect', 'Settings'] };
  }
  return { title: 'SHGConnect', breadcrumbs: ['Overview'] };
}

export function Topbar({ onOpenMobileMenu, onRequestLogout, groupName }) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    members,
    loans,
    ledger,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useSHG();
  const { currentUser } = useAuth();
  const roleLabel = currentUser?.role === 'admin' ? 'Group Leader · Admin' : 'Member';

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const { title, breadcrumbs } = useMemo(
    () => getPageMeta(location.pathname, members, loans),
    [location.pathname, members, loans]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Global quick search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { members: [], loans: [], transactions: [] };

    return {
      members: members
        .filter(
          (m) =>
            m.fullName.toLowerCase().includes(q) ||
            m.id.toLowerCase().includes(q) ||
            m.phone.toLowerCase().includes(q)
        )
        .slice(0, 4),
      loans: loans
        .filter(
          (l) =>
            l.id.toLowerCase().includes(q) ||
            l.purpose.toLowerCase().includes(q)
        )
        .slice(0, 3),
      transactions: ledger
        .filter(
          (t) =>
            t.id.toLowerCase().includes(q) ||
            t.memberName.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [searchQuery, members, loans, ledger]);

  const hasResults =
    searchResults.members.length > 0 ||
    searchResults.loans.length > 0 ||
    searchResults.transactions.length > 0;

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E8E9E3] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      {/* Left: Mobile menu button + Page Title & Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8E9E3] bg-white text-[#26352F] hover:bg-[#F6F4ED]"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1 text-[11px] font-medium text-[#77817A]">
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb}-${idx}`} className="flex items-center gap-1">
                {idx > 0 && <ChevronRight className="h-3 w-3 text-[#77817A]/60" />}
                <span
                  className={
                    idx === breadcrumbs.length - 1 ? 'text-[#123D35] font-semibold' : ''
                  }
                >
                  {crumb}
                </span>
              </span>
            ))}
          </div>
          <h1 className="truncate text-base font-semibold tracking-tight text-[#26352F] sm:text-lg">
            {title}
          </h1>
        </div>
      </div>

      {/* Right: Search, Date, Notifications, User Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3.5">
        {/* Search Input with Live Results Popover */}
        <div ref={searchRef} className="relative hidden md:block w-64 xl:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchFocused(true);
            }}
            placeholder="Search members, loans, IDs..."
            className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/65 py-2 pl-9 pr-3 text-xs text-[#26352F] placeholder-[#77817A] outline-none transition-colors focus:border-[#123D35] focus:bg-white"
          />

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E8E9E3] bg-white shadow-[0_14px_36px_rgba(18,61,53,0.12)]">
              {!hasResults ? (
                <div className="px-4 py-6 text-center text-xs text-[#77817A]">
                  No matching members, loans, or transactions for &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="max-h-80 divide-y divide-[#E8E9E3] overflow-y-auto">
                  {searchResults.members.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#77817A] uppercase">
                        Members
                      </p>
                      {searchResults.members.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            navigate(`/members/${m.id}`);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#F6F4ED]"
                        >
                          <span className="font-medium text-[#26352F]">{m.fullName}</span>
                          <span className="text-[11px] text-[#77817A]">{m.id}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.loans.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#77817A] uppercase">
                        Loans
                      </p>
                      {searchResults.loans.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            navigate(`/loans/${l.id}`);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#F6F4ED]"
                        >
                          <span className="font-medium text-[#26352F]">{l.id}</span>
                          <span className="font-semibold text-[#123D35] tabular-nums">
                            {formatCurrency(l.principalAmount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.transactions.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#77817A] uppercase">
                        Transactions
                      </p>
                      {searchResults.transactions.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            navigate('/transactions');
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#F6F4ED]"
                        >
                          <div>
                            <p className="font-medium text-[#26352F]">{t.id}</p>
                            <p className="text-[11px] text-[#77817A]">{t.memberName}</p>
                          </div>
                          <span className="font-semibold text-[#26352F] tabular-nums">
                            {formatCurrency(t.amount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Current Date Pill */}
        <div className="hidden xl:flex items-center gap-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/60 px-3 py-1.5 text-xs font-medium text-[#26352F]">
          <Calendar className="h-3.5 w-3.5 text-[#123D35]" />
          <span>{formatDate(getTodayISO())}</span>
        </div>

        {/* Notifications Dropdown */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E9E3] bg-white text-[#26352F] transition-colors hover:bg-[#F6F4ED]"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 flex h-2 w-2">
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C85C55]" />
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E8E9E3] bg-white shadow-[0_14px_36px_rgba(18,61,53,0.12)]">
              <div className="flex items-center justify-between border-b border-[#E8E9E3] px-4 py-3">
                <span className="text-xs font-semibold text-[#26352F]">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#123D35] hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 divide-y divide-[#E8E9E3] overflow-y-auto">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[#F6F4ED]/60 ${
                      !n.read ? 'bg-[#F6F4ED]/40' : ''
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        !n.read ? 'bg-[#32866A]' : 'bg-transparent'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#26352F]">{n.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#77817A]">
                        {n.description}
                      </p>
                      <p className="mt-1 text-[10px] text-[#77817A]/80">{n.time}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-xl border border-[#E8E9E3] bg-white py-1 pl-1.5 pr-2.5 transition-colors hover:bg-[#F6F4ED]"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#123D35] text-[11px] font-semibold text-[#C6A66B]">
              {getInitials(currentUser?.name)}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-semibold text-[#26352F]">
                {currentUser?.name || 'Account'}
              </p>
              <p className="text-[10px] text-[#77817A]">{roleLabel}</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-[#77817A]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#E8E9E3] bg-white p-1.5 shadow-[0_14px_36px_rgba(18,61,53,0.12)]">
              <div className="border-b border-[#E8E9E3] px-3 py-2">
                <p className="text-xs font-semibold text-[#26352F]">
                  {currentUser?.name || 'Account'}
                </p>
                <p className="truncate text-[11px] text-[#77817A]">
                  {groupName || 'Group details unavailable'}
                </p>
              </div>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
              >
                <User className="h-3.5 w-3.5 text-[#123D35]" />
                Account Profile
              </Link>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
              >
                <Settings className="h-3.5 w-3.5 text-[#123D35]" />
                Group Settings
              </Link>
              <div className="my-1 border-t border-[#E8E9E3]" />
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onRequestLogout();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#C85C55] hover:bg-[#C85C55]/8"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Calendar, FileText, LogOut, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSHG } from '../context/SHGContext';
import { formatDate, getInitials, getTodayISO } from '../utils/formatters';
import { Logo } from '../components/ui/Logo';
import { ConfirmDialog } from '../components/ui/Modal';

const MEMBER_NAV_ITEMS = [
  { label: 'My Dashboard', to: '/member-dashboard', icon: UserCheck },
  { label: 'AI Assistant', to: '/member-ai-assistant', icon: Sparkles },
  { label: 'My Reports', to: '/member-reports', icon: FileText },
];

export function MemberLayout() {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();
  const { settings } = useSHG();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const handleConfirmLogout = async () => {
    setLogoutConfirmOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F6F4ED] text-[#26352F]">
      {/* Dedicated Member Top Header — No Admin Sidebar or Admin Navigation */}
      <header className="no-print sticky top-0 z-20 border-b border-[#E8E9E3] bg-[#0B2C26] text-white">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Logo light />
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#C6A66B]/35 bg-[#123D35] px-3 py-1 text-[11px] font-medium text-[#C6A66B]">
              <UserCheck className="h-3.5 w-3.5" />
              Member Portal
            </span>
            <nav aria-label="Member navigation" className="hidden items-center gap-1 lg:flex">
              {MEMBER_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-white/12 text-white'
                          : 'text-white/70 hover:bg-white/8 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </NavLink>
                );
              })}
              <span className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-[11px] text-white/65">
                <ShieldCheck className="h-3.5 w-3.5 text-[#C6A66B]" />
                Read-only
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-white/85">
              <Calendar className="h-3.5 w-3.5 text-[#C6A66B]" />
              <span>{formatDate(getTodayISO())}</span>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-white/12 bg-white/5 py-1 pl-1.5 pr-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#C6A66B] text-[11px] font-bold text-[#0B2C26]">
                {getInitials(currentUser?.name)}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-white">
                  {currentUser?.name}
                </p>
                <p className="text-[10px] text-white/65">
                  Member account
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#C85C55]/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
        <nav aria-label="Member navigation" className="flex items-center gap-1 overflow-x-auto border-t border-white/10 px-3 py-2 lg:hidden">
          {MEMBER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-medium transition-colors ${
                    isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </NavLink>
            );
          })}
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 px-2 text-[10px] text-white/65">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C6A66B]" />
            Read-only
          </span>
        </nav>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign Out of Member Portal"
        message={`Sign out of your member view for ${settings.groupName}?`}
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
      />
    </div>
  );
}

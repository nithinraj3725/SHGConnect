import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  PiggyBank,
  Landmark,
  Receipt,
  ArrowLeftRight,
  BarChart3,
  Settings,
  Sparkles,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { Logo } from '../ui/Logo';
import { useAuth } from '../../context/AuthContext';
import { getInitials } from '../../utils/formatters';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, end: true },
  { label: 'Members', to: '/members', icon: Users },
  { label: 'Savings & Contributions', to: '/savings', icon: PiggyBank },
  { label: 'Loans', to: '/loans', icon: Landmark },
  { label: 'Repayments', to: '/repayments', icon: Receipt },
  { label: 'Transactions', to: '/transactions', icon: ArrowLeftRight },
  { label: 'Reports & Analytics', to: '/reports', icon: BarChart3 },
  { label: 'AI Assistant', to: '/ai-assistant', icon: Sparkles },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onRequestLogout,
  groupName,
}) {
  const { currentUser } = useAuth();
  const roleLabel = currentUser?.role === 'admin' ? 'Group Leader · Admin' : 'Member';

  const renderNavContent = (isCollapsed) => (
    <div className="flex h-full flex-col bg-[#0B2C26] text-white">
      {/* Brand Header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-white/10 px-4 ${
          isCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <NavLink to="/dashboard" onClick={onCloseMobile} className="focus:outline-none">
          <Logo collapsed={isCollapsed} light />
        </NavLink>

        {/* Desktop collapse toggle */}
        {!isCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Expand button when collapsed */}
      {isCollapsed && (
        <div className="hidden lg:flex justify-center border-b border-white/10 py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                  isCollapsed ? 'justify-center' : ''
                } ${
                  isActive
                    ? 'bg-[#123D35] text-white shadow-[inset_3px_0_0_#C6A66B]'
                    : 'text-white/72 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#C6A66B]'
                        : 'text-white/65 group-hover:text-white'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}

                  {/* Tooltip when collapsed */}
                  {isCollapsed && (
                    <span className="pointer-events-none fixed left-[78px] z-50 hidden rounded-lg border border-white/10 bg-[#0B2C26] px-2.5 py-1.5 text-xs font-medium text-white shadow-lg whitespace-nowrap group-hover:block">
                      {item.label}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="shrink-0 border-t border-white/10 p-3">
        <div
          className={`flex items-center gap-3 rounded-xl bg-white/5 p-2.5 ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#C6A66B] text-xs font-bold text-[#0B2C26]"
            title={`${currentUser?.name || 'Account'} (${roleLabel})`}
          >
            {getInitials(currentUser?.name)}
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {currentUser?.name || 'Account'}
              </p>
              <p className="truncate text-[11px] text-[#C6A66B]">
                {roleLabel}
              </p>
              <p className="truncate text-[10px] text-white/60">
                {groupName || 'Group details unavailable'}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onRequestLogout}
          title={isCollapsed ? 'Logout' : undefined}
          className={`mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-white/70 transition-colors hover:bg-[#C85C55]/20 hover:text-white ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-30 hidden lg:block transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B2C26]/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-[264px] max-w-[85vw] shadow-2xl">
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}

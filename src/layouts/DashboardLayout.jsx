import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { GlobalQuickModals } from '../components/modals/GlobalQuickModals';
import { ConfirmDialog } from '../components/ui/Modal';
import { useSHG } from '../context/SHGContext';
import { useAuth } from '../context/AuthContext';
import { getAdminDashboard } from '../services/dashboardService';
import { getApiErrorMessage } from '../utils/apiErrorMessage';

export function DashboardLayout() {
  const { operationsVersion } = useSHG();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [group, setGroup] = useState(null);
  const [groupError, setGroupError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getAdminDashboard({}, { signal: controller.signal })
      .then((dashboard) => {
        setGroup(dashboard.group);
        setGroupError('');
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setGroupError(getApiErrorMessage(error, 'Could not load group identity.'));
        }
      });
    return () => controller.abort();
  }, [operationsVersion]);

  const handleLogout = async () => {
    setLogoutConfirmOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F6F4ED] text-[#26352F]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onRequestLogout={() => setLogoutConfirmOpen(true)}
        groupName={group?.name || ''}
      />

      <div
        className={`flex min-h-screen flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[252px]'
        }`}
      >
        <Topbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onRequestLogout={() => setLogoutConfirmOpen(true)}
          groupName={group?.name || ''}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1440px]">
            <Outlet context={{ group, groupError }} />
          </div>
        </main>
      </div>

      <GlobalQuickModals />

      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        title="Sign Out of SHGConnect"
        message={`Are you sure you want to sign out from ${group?.name || 'your group'}?`}
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
      />
    </div>
  );
}

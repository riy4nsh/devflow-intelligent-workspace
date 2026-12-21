import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorSmartphone,
  Moon,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { isGlobalAdmin } from '@devflow/shared';
import { Avatar, SuperAdminBadge } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';

export function AppShell() {
  const { user, logout, logoutAll } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ...(isGlobalAdmin(user?.globalRole)
      ? [{ to: '/admin/users', label: 'User Directory', icon: Users }]
      : []),
  ];

  const handleLogout = async () => {
    navigate('/login', { replace: true });
    await logout();
  };

  const handleLogoutAll = async () => {
    navigate('/login', { replace: true });
    await logoutAll();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200/90 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-6 dark:border-slate-800">
        <Link
          to="/dashboard"
          className="flex items-center transition-opacity hover:opacity-85"
          aria-label="Dashboard"
        >
          <img
            src="https://www.frigga.cloud/frigga-logo-blue-full-cropped.svg"
            alt="Frigga"
            className="h-6 w-auto select-none object-contain dark:brightness-110"
          />
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/80 shadow-xs dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30'
                    : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {user && (
        <div className="shrink-0 border-t border-slate-200/80 p-3 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3 shadow-sm dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center gap-2.5">
              <div className="relative shrink-0">
                <Avatar
                  name={user.name}
                  avatarId={user.avatarId}
                  email={user.email}
                  color={user.avatarColor}
                  roleLabel={user.globalRole === 'admin' ? 'Super Admin' : 'Member'}
                  size="md"
                />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold leading-tight text-slate-900 dark:text-slate-100">
                  {user.name}
                </p>
                <p className="mt-0.5 truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-[1fr_auto] gap-1.5 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/70">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>Sign out</span>
              </button>
              <button
                type="button"
                onClick={handleLogoutAll}
                title="Revoke all active sessions across devices"
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200/90 bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <MonitorSmartphone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>All devices</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-slate-50 dark:bg-slate-950">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 h-full w-64 max-w-[80vw]">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Software Delivery &amp; Collaboration
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>Light</span>
                </>
              )}
            </button>
            {user &&
              (user.globalRole === 'admin' ? (
                <SuperAdminBadge variant="header" />
              ) : (
                <span
                  title="Workspace Member"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50/90 px-3 text-xs font-semibold tracking-tight text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200"
                >
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Member</span>
                </span>
              ))}
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

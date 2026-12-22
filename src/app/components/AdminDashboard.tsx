import React, { useState } from 'react';

import { Button } from './ui/button';

import { LogOut, Menu, X } from "./brand/icons";
import { FetchLine } from "./brand/Loader";
import { NavHandle, NavList, useNavCollapsed, type NavGroup } from "./brand/SideNav";
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo, LogoMark } from './Logo';
import { useAuth } from '../context/AuthContext';
import { levelLabel, useAdminPermissions } from '../lib/adminLevel';
import { isOn, type Feature } from '../lib/features';

interface AdminDashboardProps {
  onLogout: () => void;
}

const ALL_NAV: (Omit<NavGroup, 'items'> & { items: (NavGroup['items'][number] & { feature?: Feature })[] })[] = [
  {
    label: 'Overview',
    items: [
      { path: '/admin', label: 'Dashboard', icon: 'dashboard' },
      { path: '/admin/analytics', label: 'Analytics', icon: 'results' },
    ],
  },
  {
    label: 'Hiring',
    items: [
      { path: '/admin/users', label: 'Candidates', icon: 'team' },
      { path: '/admin/jobs', label: 'Jobs', icon: 'jobs' },
      { path: '/admin/interviews', label: 'Interviews', icon: 'calendar', feature: 'interviews' },
      { path: '/admin/employees', label: 'Employees', icon: 'company', feature: 'employees' },
      { path: '/admin/questions', label: 'Questions', icon: 'test' },
    ],
  },
  {
    label: 'Records',
    items: [
      { path: '/admin/training', label: 'Training', icon: 'course', feature: 'training' },
      { path: '/admin/certificates', label: 'Certificates', icon: 'certificate', feature: 'certificates' },
      { path: '/admin/payments', label: 'Payments', icon: 'subscription', feature: 'payments' },
    ],
  },
];
// Links to screens whose backend is not built yet are left out, and so is a group left empty.
const NAV: NavGroup[] = ALL_NAV
  .map((g) => ({ ...g, items: g.items.filter((i) => !i.feature || isOn(i.feature)).map(({ feature: _feature, ...i }) => i) }))
  .filter((g) => g.items.length);
// Settings sits apart, at the foot of the column.
const FOOT: NavGroup[] = [{ items: [{ path: '/admin/settings', label: 'Settings', icon: 'settings' }] }];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { user } = useAuth();
  const { level } = useAdminPermissions();
  const name = user?.full_name?.trim() || 'Admin';
  const [collapsed, toggleCollapsed] = useNavCollapsed();

  // The longest link that starts the address. "/admin" starts every address,
  // so it only counts when it is the whole of it.
  const active = [...NAV, ...FOOT].flatMap((g) => g.items)
    .filter((i) => location.pathname.replace(/\/$/, '') === i.path || (i.path !== '/admin' && location.pathname.startsWith(`${i.path}/`)))
    .sort((x, y) => y.path.length - x.path.length)[0]?.path ?? null;

  const go = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  // The drawer on a phone is always open to its full width.
  const sidebar = (folded: boolean) => (
    <div className="flex flex-col h-full w-full gap-5 bg-white border-r border-border px-3 py-5">
      {/* Brand: the logo alone, on the margin; the symbol when the column is folded */}
      <div className="flex items-start px-3 pt-1 h-8 shrink-0 overflow-hidden">
        {folded ? <LogoMark className="h-6 shrink-0" /> : <Logo className="h-7" />}
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden ml-auto text-muted-foreground hover:text-foreground-secondary"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <NavList label="Admin" groups={NAV} active={active} collapsed={folded} onGo={go} away="down" />
      </div>

      <div className="mt-auto shrink-0">
        <NavList label="Settings" groups={FOOT} active={active} collapsed={folded} onGo={go} away="up" />
      </div>

      {/* Foot: who is signed in, and the way out */}
      <div className="border-t border-border pt-3 shrink-0">
        <div className={`flex gap-3 ${folded ? 'flex-col items-center' : 'items-center px-1'}`}>
          <div className="w-9 h-9 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">
            {name.split(/\s+/).map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          {!folded && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-sm font-semibold text-foreground truncate">{name}</p>
              <p className="text-xs text-muted-foreground truncate">{levelLabel(level)}{level === 'viewer' ? ', read only' : ''}</p>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={onLogout}
            className="shrink-0 text-muted-foreground hover:text-foreground"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="wv-frame min-h-screen bg-background font-sans text-foreground" data-collapsed={collapsed || undefined}>
      <FetchLine />
      {/* Desktop sidebar (fixed) */}
      <aside className="wv-frame__side hidden lg:block fixed inset-y-0 left-0 z-30">
        {sidebar(collapsed)}
        <NavHandle collapsed={collapsed} onToggle={toggleCollapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-commit/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 z-50 w-64 animate-in slide-in-from-left duration-200">
            {sidebar(false)}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="wv-frame__main min-w-0">
        {/* Mobile top bar */}
        <header className="lg:hidden h-14 bg-white/80 backdrop-blur-xl border-b border-border text-foreground flex items-center gap-3 px-4 sticky top-0 z-20">
          <button onClick={() => setMobileOpen(true)} className="text-muted-foreground hover:text-foreground" aria-label="Open menu">
            <Menu className="w-5 h-5" />
          </button>
          <Logo markClass="w-6 h-6" textClass="text-sm" />
          <button onClick={onLogout} className="ml-auto text-muted-foreground hover:text-foreground" aria-label="Log out">
            <LogOut className="w-5 h-5" />
          </button>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="">
            <Outlet />
            <p className="mt-10 flex items-center justify-between gap-4 border-t border-border pt-3 text-label tracking-label uppercase font-semibold text-muted-foreground">
              <span>Workervet admin</span>
              {import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true' && <span>Sample data</span>}
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};

// --- Shared stat card (used across modules) ---

export const StatCard: React.FC<{
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  description?: string;
  trend?: string;
  trendUp?: boolean;
  plate?: boolean;
}> = ({ title, value, description, trend, plate }) => (
  <div className={plate
    ? "rounded-card bg-plate text-plate-foreground p-6"
    : "rounded-card bg-card p-6 shadow-resting"}>
    <p className={`text-label tracking-label uppercase font-semibold ${plate ? "text-(--wv-carbon)" : "text-muted-foreground"}`}>{title}</p>
    <h3 className="font-display font-extrabold text-2xl xl:text-3xl tracking-display mt-3 break-words">{value}</h3>
    <p className={`text-sm mt-1 ${plate ? "text-(--wv-carbon)" : "text-muted-foreground"}`}>
      {trend ? trend : description}
    </p>
  </div>
);

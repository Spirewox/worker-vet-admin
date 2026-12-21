import React, { useState } from 'react';

import { Button } from './ui/button';

import {
  Users,
  FileText,
  LogOut,
  Briefcase,
  LayoutGrid,
  Settings,
  GraduationCap,
  Award,
  Wallet,
  Menu,
  X,
} from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from './Logo';

interface AdminDashboardProps {
  onLogout: () => void;
}

const NAV_ITEMS: { path: string; label: string; icon: React.ReactNode }[] = [
  { path: '/admin', label: 'Dashboard', icon: <LayoutGrid className="w-4 h-4" /> },
  { path: '/admin/users', label: 'Candidates', icon: <Users className="w-4 h-4" /> },
  { path: '/admin/questions', label: 'Questions', icon: <FileText className="w-4 h-4" /> },
  { path: '/admin/jobs', label: 'Jobs', icon: <Briefcase className="w-4 h-4" /> },
  { path: '/admin/training', label: 'Training', icon: <GraduationCap className="w-4 h-4" /> },
  { path: '/admin/certificates', label: 'Certificates', icon: <Award className="w-4 h-4" /> },
  { path: '/admin/payments', label: 'Payments', icon: <Wallet className="w-4 h-4" /> },
  { path: '/admin/settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const go = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const SidebarBody = (
    <div className="flex flex-col h-full w-64 gap-5 bg-white border-r border-border px-3 py-5">
      {/* Brand: the logo alone, on the margin */}
      <div className="flex items-start px-3 pt-1 shrink-0">
        <Logo markClass="w-7 h-7" textClass="text-base" />
        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden ml-auto text-muted-foreground hover:text-foreground-secondary"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto" aria-label="Admin">
        <p className="px-3 pb-2 text-label tracking-label font-semibold uppercase text-muted-foreground">Admin</p>
        <div className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.path}
              onClick={() => go(item.path)}
              aria-current={isActive(item.path) ? 'page' : undefined}
              className={`w-full flex items-center gap-3 min-h-11 px-3 rounded-control text-[15px] font-semibold transition-colors ${
                isActive(item.path)
                  ? 'bg-accent text-foreground shadow-[inset_3px_0_0_var(--wv-action)]'
                  : 'text-foreground-secondary hover:bg-muted hover:text-foreground'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Foot: who is signed in, and the way out */}
      <div className="mt-auto border-t border-border pt-3 px-1 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">
            AD
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-sm font-semibold text-foreground truncate">Administrator</p>
            <p className="text-xs text-muted-foreground truncate">Full access</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onLogout}
            className="shrink-0 text-muted-foreground hover:text-foreground"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      {/* Desktop sidebar (fixed) */}
      <aside className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:z-30">
        {SidebarBody}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-commit/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 z-50 animate-in slide-in-from-left duration-200">
            {SidebarBody}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="md:pl-64 min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden h-14 bg-white/80 backdrop-blur-xl border-b border-border text-foreground flex items-center justify-between px-4 sticky top-0 z-20">
          <button onClick={() => setMobileOpen(true)} className="text-muted-foreground hover:text-foreground">
            <Menu className="w-5 h-5" />
          </button>
          <Logo markClass="w-6 h-6" textClass="text-sm" />
          <button onClick={onLogout} className="text-muted-foreground hover:text-foreground">
            <LogOut className="w-5 h-5" />
          </button>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <Outlet />
            <p className="mt-10 flex items-center justify-between gap-4 border-t border-border pt-3 text-label tracking-label uppercase font-semibold text-muted-foreground">
              <span>Workervet admin</span>
              <span>Sample data</span>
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

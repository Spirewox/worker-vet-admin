import React from 'react';

import { Button } from './ui/button';
import { 
  Card, 
  CardContent 
} from './ui/card';

import { 
  Users, 
  FileText, 
  LogOut,
  Shield,
  Briefcase,
  LayoutGrid,
  UserCog,
  Settings,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { levelLabel, useAdminPermissions } from '../lib/adminLevel';

interface AdminDashboardProps {
  onLogout: () => void;
}

type NavItem = { to: string; label: string; short: string; icon: React.ComponentType<{ className?: string }>; end?: boolean; ownerOnly?: boolean };

// Daily hiring work first; account set-up after the divider.
const PRIMARY_NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', short: 'Home', icon: LayoutGrid, end: true },
  { to: '/admin/users', label: 'Candidates', short: 'Candidates', icon: Users },
  { to: '/admin/jobs', label: 'Job Board', short: 'Jobs', icon: Briefcase },
  { to: '/admin/questions', label: 'Question Bank', short: 'Questions', icon: FileText },
];
const SECONDARY_NAV: NavItem[] = [
  { to: '/admin/admins', label: 'Admins', short: 'Admins', icon: UserCog, ownerOnly: true },
  { to: '/admin/settings', label: 'Settings', short: 'Settings', icon: Settings },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const { user } = useAuth();
  const displayName = user?.full_name?.trim() || 'Administrator';
  const { level } = useAdminPermissions();
  // Admin management is owner-only; recruiters and viewers do not see it.
  const visible = (items: NavItem[]) => items.filter(item => !item.ownerOnly || level === 'owner');
  const primaryNav = visible(PRIMARY_NAV);
  const secondaryNav = visible(SECONDARY_NAV);
  const allNav = [...primaryNav, ...secondaryNav];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <header className="bg-slate-950 text-slate-50 shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <NavLink to="/admin" end className="flex items-center gap-2 shrink-0" aria-label="Workervet Admin home">
              <div className="bg-blue-600 p-1.5 rounded-md shadow-lg shadow-blue-900/50">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-lg tracking-tight hidden sm:block">
                Workervet
                <span className="text-slate-500 font-normal">Admin</span>
              </span>
            </NavLink>

            {/* Desktop nav */}
            <nav aria-label="Admin sections" className="hidden lg:flex items-center gap-1">
              {primaryNav.map(item => <TopLink key={item.to} item={item} />)}
              <span className="mx-2 h-5 w-px bg-slate-800" aria-hidden />
              {secondaryNav.map(item => <TopLink key={item.to} item={item} compact />)}
            </nav>
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:flex lg:hidden xl:flex flex-col items-end min-w-0 leading-tight">
              <span className="text-sm text-slate-200 truncate max-w-48" title={user?.email}>{displayName}</span>
              <span className="text-[11px] text-slate-500">{levelLabel(level)}{level === 'viewer' ? ' · read-only' : ''}</span>
            </div>
            <div className="h-6 w-px bg-slate-800 hidden sm:block lg:hidden xl:block" aria-hidden></div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onLogout}
              className="text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>

        {/* Phones & tablets: every section visible at once (no hidden sideways scrolling). */}
        <nav aria-label="Admin sections" className="lg:hidden border-t border-slate-800/80">
          <ul
            className="max-w-7xl mx-auto grid px-1"
            style={{ gridTemplateColumns: `repeat(${allNav.length}, minmax(0, 1fr))` }}
          >
            {allNav.map(item => (
              <li key={item.to} className="min-w-0">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex flex-col items-center gap-0.5 px-0.5 py-2 text-[10px] sm:text-[11px] tracking-tight sm:tracking-normal font-medium transition-colors ${
                      isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : ''}`} />
                      <span className="max-w-full truncate">{item.short}</span>
                      {isActive && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-blue-500" aria-hidden />}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {/* Routed Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

/** Real link (open in new tab works; aria-current set by NavLink). */
/** `compact`: icon only between lg and xl, where the full row would not fit. */
const TopLink = ({ item, compact }: { item: NavItem; compact?: boolean }) => (
  <NavLink
    to={item.to}
    end={item.end}
    title={item.label}
    className={({ isActive }) =>
      `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
        isActive ? 'bg-white/10 text-white shadow-[inset_0_-2px_0_0_rgb(59,130,246)]' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
      }`
    }
  >
    <item.icon className="w-4 h-4 opacity-80" />
    <span className={compact ? "sr-only xl:not-sr-only" : undefined}>{item.label}</span>
  </NavLink>
);

// --- Modules ---


export const StatCard: React.FC<{ 
  title: string; 
  value: string | number; 
  icon: React.ReactNode; 
  description?: string;
  trend?: string;
  trendUp?: boolean;
}> = ({ title, value, icon, description, trend, trendUp }) => (
  <Card>
    <CardContent className="p-6">
      <div className="flex justify-between items-start">
        <div>
           <p className="text-sm font-medium text-slate-500">{title}</p>
           <h3 className="text-2xl font-bold text-slate-900 mt-1">{value}</h3>
        </div>
        <div className="p-2 bg-slate-100 rounded-lg">
           {icon}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between">
         {description && <p className="text-xs text-slate-400">{description}</p>}
         {trend && (
           <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${trendUp ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
             {trend}
           </span>
         )}
      </div>
    </CardContent>
  </Card>
);




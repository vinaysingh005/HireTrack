import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Bell,
  LogOut,
  Menu,
  X,
  LayoutDashboard,
  UserCheck,
  Sparkles,
  FileText,
  Bookmark,
  ClipboardList,
  Settings,
  Building2,
  PlusCircle,
  Users,
  BarChart3,
  ShieldCheck,
  FolderKanban,
  Activity,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../api/client.js';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    if (!user) {
      setUnreadCount(0);
      return;
    }
    const loadUnread = () => {
      apiRequest('/notifications?limit=1')
        .then((d) => {
          if (active) setUnreadCount(d.unreadCount || 0);
        })
        .catch(() => {});
    };
    loadUnread();
    window.addEventListener('notifications:updated', loadUnread);
    return () => {
      active = false;
      window.removeEventListener('notifications:updated', loadUnread);
    };
  }, [user, location.pathname]);

  const dashboardPath = user ? `/${user.role}/dashboard` : '/login';
  const notificationsPath = user ? `/${user.role}/notifications` : '/login';

  const handleLogout = async () => {
    navigate('/', { replace: true });
    await logout();
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">HireTrack</span>
              <span className="ml-1.5 hidden rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-600 sm:inline">
                Smart ATS
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <NavLink to="/jobs" className={({ isActive }) => (isActive ? 'text-indigo-600 font-semibold' : 'hover:text-slate-900')}>
              Jobs
            </NavLink>
            <NavLink to="/internships" className={({ isActive }) => (isActive ? 'text-indigo-600 font-semibold' : 'hover:text-slate-900')}>
              Internships
            </NavLink>
            <NavLink to="/companies" className={({ isActive }) => (isActive ? 'text-indigo-600 font-semibold' : 'hover:text-slate-900')}>
              Companies
            </NavLink>
            <NavLink to="/about" className={({ isActive }) => (isActive ? 'text-indigo-600 font-semibold' : 'hover:text-slate-900')}>
              About
            </NavLink>
            <NavLink to="/help" className={({ isActive }) => (isActive ? 'text-indigo-600 font-semibold' : 'hover:text-slate-900')}>
              Help &amp; FAQ
            </NavLink>
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link
                to={notificationsPath}
                className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                title="Notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link to={dashboardPath} className="btn-primary py-2">
                <LayoutDashboard className="h-4 w-4" />
                <span className="capitalize">{user.role} Panel</span>
              </Link>
              <button onClick={handleLogout} className="btn-secondary py-2" title="Sign out" aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary py-2">
                Sign In
              </Link>
              <Link to="/register" className="btn-primary py-2">
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="rounded-xl border border-slate-200 p-2 text-slate-600 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link to="/jobs" onClick={() => setMobileOpen(false)}>Browse Jobs</Link>
            <Link to="/internships" onClick={() => setMobileOpen(false)}>Browse Internships</Link>
            <Link to="/companies" onClick={() => setMobileOpen(false)}>Companies</Link>
            <Link to="/about" onClick={() => setMobileOpen(false)}>About Us</Link>
            <Link to="/help" onClick={() => setMobileOpen(false)}>Help &amp; FAQ</Link>
            <Link to="/contact" onClick={() => setMobileOpen(false)}>Contact Us</Link>
            <div className="border-t border-slate-100 pt-3 flex gap-2">
              {user ? (
                <>
                  <Link to={dashboardPath} onClick={() => setMobileOpen(false)} className="btn-primary flex-1">
                    {user.role} Panel
                  </Link>
                  <button onClick={handleLogout} className="btn-secondary">Logout</button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary flex-1">Sign In</Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary flex-1">Register</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

const ROLE_NAVS = {
  student: [
    { to: '/student/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/student/profile', label: 'My Profile', icon: UserCheck },
    { to: '/student/resumes', label: 'Resumes', icon: FileText },
    { to: '/student/applications', label: 'Applications', icon: ClipboardList },
    { to: '/student/saved', label: 'Saved Jobs', icon: Bookmark },
    { to: '/student/ai-coach', label: 'AI Career Coach', icon: Sparkles },
    { to: '/student/notifications', label: 'Notifications', icon: Bell },
    { to: '/student/settings', label: 'Account & Privacy', icon: Settings },
  ],
  recruiter: [
    { to: '/recruiter/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/recruiter/company', label: 'Company Profile', icon: Building2 },
    { to: '/recruiter/post-job', label: 'Post Opening', icon: PlusCircle },
    { to: '/recruiter/jobs', label: 'Manage Openings', icon: Briefcase },
    { to: '/recruiter/applicants', label: 'Applicants', icon: Users },
    { to: '/recruiter/analytics', label: 'Analytics & Export', icon: BarChart3 },
    { to: '/recruiter/notifications', label: 'Notifications', icon: Bell },
  ],
  admin: [
    { to: '/admin/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
    { to: '/admin/users', label: 'User Management', icon: Users },
    { to: '/admin/companies', label: 'Company Verification', icon: ShieldCheck },
    { to: '/admin/jobs', label: 'Job Moderation', icon: Briefcase },
    { to: '/admin/platform', label: 'Platform & Support', icon: FolderKanban },
    { to: '/admin/reports', label: 'Reports & Export', icon: BarChart3 },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: Activity },
  ],
};

export function DashboardShell({ role, title, subtitle, actions, children }) {
  const { user } = useAuth();
  const navItems = ROLE_NAVS[role] || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6 lg:flex-row">
        <aside className="no-print w-full shrink-0 lg:w-64">
          <div className="card p-3">
            <div className="mb-3 rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">{role} Workspace</p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-900">{user?.name}</p>
              <p className="truncate text-xs text-slate-500">{user?.email}</p>
            </div>
            <nav className="flex gap-1 overflow-x-auto lg:flex-col">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="no-print mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Briefcase className="h-4 w-4" />
            </div>
            <span className="text-base font-extrabold text-slate-900">HireTrack</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Smart Internship &amp; Job Recruitment Portal connecting students, verified companies, and campus administrators with transparent AI skill insights.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Explore</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><Link to="/jobs" className="hover:text-indigo-600">Browse All Jobs</Link></li>
            <li><Link to="/internships" className="hover:text-indigo-600">Browse Internships</Link></li>
            <li><Link to="/companies" className="hover:text-indigo-600">Company Directory</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Support</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><Link to="/about" className="hover:text-indigo-600">About Us</Link></li>
            <li><Link to="/help" className="hover:text-indigo-600">Help &amp; FAQ</Link></li>
            <li><Link to="/contact" className="hover:text-indigo-600">Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Legal &amp; Portals</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><Link to="/terms" className="hover:text-indigo-600">Terms &amp; Conditions</Link></li>
            <li><Link to="/privacy" className="hover:text-indigo-600">Privacy Policy</Link></li>
            <li><Link to="/login" className="hover:text-indigo-600">Student / Recruiter / Admin Login</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} HireTrack — Smart Internship &amp; Job Recruitment Portal. AI provides advisory insights only; recruiters make all final hiring decisions.
      </div>
    </footer>
  );
}

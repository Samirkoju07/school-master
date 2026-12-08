'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/auth';
import {
  LayoutDashboard,
  Users,
  ArrowUpRight,
  GraduationCap,
  School,
  Wallet,
  ClipboardList,
  Calendar,
  BookOpen,
  Book,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  FileText,
  Sparkles,
  Network,
  Paintbrush,
  Award,
  IdCard,
  Building2,
} from 'lucide-react';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Students', href: '/students', icon: Users },
  { name: 'Parents', href: '/parents', icon: Users },
  { name: 'Staff', href: '/staff', icon: GraduationCap },
  { name: 'Classes', href: '/classes', icon: School },
  { name: 'Sessions', href: '/academic-sessions', icon: Calendar },
  { name: 'Promotions', href: '/promotion', icon: ArrowUpRight },
  { name: 'Subjects', href: '/subjects', icon: Book },
  { name: 'Finance', href: '/finance', icon: Wallet },
  { name: 'Timetable', href: '/timetable', icon: Calendar },
  { name: 'Assignments', href: '/assignments', icon: BookOpen },
  { name: 'Exams', href: '/exams', icon: FileText },
  { name: 'Results', href: '/results', icon: Award },
  { name: 'Reports', href: '/reports', icon: ClipboardList },
  { name: 'Notices', href: '/notices', icon: Bell },
  { name: 'AI Planner', href: '/ai', icon: Sparkles },
  { name: 'Workflows', href: '/workflows', icon: Network },
  { name: 'Branding', href: '/settings/branding', icon: Paintbrush },
  { name: 'ID Cards', href: '/id-cards', icon: IdCard },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, fetchUser, logout } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [tokenExists, setTokenExists] = useState(false);
  const isPlatformRoute = pathname === '/platform' || pathname.startsWith('/platform/');
  const isPlatformOnlyUser = Boolean(user?.is_superadmin && !user.tenant_id);
  const requiresPlatformRedirect = isPlatformOnlyUser && !pathname.startsWith('/platform');

  useEffect(() => {
    // Re-hydrate user state if token exists but no user in store
    const token = localStorage.getItem('token');
    if (token) {
      setTokenExists(true);
      if (!isAuthenticated) {
        fetchUser();
      }
    } else if (!isLoading) {
      router.push('/login');
    }
  }, [isAuthenticated, fetchUser, router, isLoading]);

  useEffect(() => {
    if (requiresPlatformRedirect) {
      router.replace('/platform');
    }
  }, [requiresPlatformRedirect, router]);

  useEffect(() => {
    if (isPlatformRoute && isAuthenticated && !isLoading && user?.is_superadmin !== true) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isLoading, isPlatformRoute, router, user?.is_superadmin]);

  if (isLoading || (!isAuthenticated && tokenExists)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (isPlatformRoute && isAuthenticated && user?.is_superadmin !== true) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <p role="status" className="text-sm text-gray-600 dark:text-gray-400">
          Redirecting to your dashboard...
        </p>
      </div>
    );
  }

  if (requiresPlatformRedirect) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <p role="status" className="text-sm text-gray-600 dark:text-gray-400">
          Opening the super-admin console...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) return null; // Wait for redirect

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-900/80 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`print:hidden fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:inset-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-full flex flex-col">
          {/* Logo */}
          <div className="h-16 flex items-center px-6 border-b border-gray-200 dark:border-gray-700">
            <div className="h-8 w-8 bg-indigo-600 rounded-lg flex items-center justify-center rotate-12">
              <span className="text-white font-bold text-lg -rotate-12">E</span>
            </div>
            <span className="ml-3 text-xl font-bold text-gray-900 dark:text-white">EduOS</span>
            <button
              onClick={() => setSidebarOpen(false)}
              className="ml-auto lg:hidden text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {user?.is_superadmin && (
              <div className="mb-3 pb-3 border-b border-indigo-100 dark:border-indigo-900/50">
                <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                  SaaS Control
                </div>
                <Link
                  href="/platform"
                  className={`group flex items-center px-3 py-2.5 text-sm font-semibold rounded-xl transition ${
                    pathname.startsWith('/platform')
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md'
                      : 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
                  }`}
                >
                  <Building2
                    className={`mr-3 h-5 w-5 shrink-0 ${
                      pathname.startsWith('/platform') ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'
                    }`}
                  />
                  <span>SaaS Platform</span>
                  <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-white/20 text-white">
                    Super
                  </span>
                </Link>
              </div>
            )}

            {!isPlatformOnlyUser && navigation.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`group flex items-center px-3 py-2.5 text-sm font-medium rounded-xl transition-colors ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  <item.icon
                    className={`mr-3 h-5 w-5 shrink-0 ${
                      isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 group-hover:text-gray-500 dark:group-hover:text-gray-300'
                    }`}
                  />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* User Profile */}
          <div className="p-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center">
              <div className="h-9 w-9 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold uppercase">
                {user?.first_name?.[0] || 'A'}
              </div>
              <div className="ml-3 flex-1 overflow-hidden">
                <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                  {user?.first_name} {user?.last_name}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
              </div>
              <button
                onClick={handleLogout}
                className="ml-2 p-2 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible">
        {/* Mobile top bar */}
        <div className="print:hidden lg:hidden h-16 flex items-center justify-between px-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <Menu className="h-6 w-6" />
          </button>
          <span className="text-lg font-bold text-gray-900 dark:text-white">EduOS</span>
          <div className="h-8 w-8"></div> {/* Spacer for centering */}
        </div>

        <main className="flex-1 overflow-y-auto print:overflow-visible">
          <div className="p-6 lg:p-8 print:p-0 max-w-7xl print:max-w-none mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}

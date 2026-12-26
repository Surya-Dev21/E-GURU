import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin = Boolean(user?.isAdmin);
  const isPrincipal = Boolean(user?.isPrincipal);

  const toggleCollapse = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    try {
      localStorage.setItem('sidebar_collapsed', String(next));
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  };

  // Tutup drawer saat pindah halaman
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Tutup drawer dengan Escape & kunci scroll body saat mobile drawer terbuka
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const navGroups = [
    {
      title: 'Utama',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
        { to: '/assessments', label: 'Daftar Penilaian', icon: ClipboardList, show: true },
      ],
    },
    {
      title: 'Manajemen',
      items: [
        { to: '/teachers', label: 'Data Guru', icon: Users, show: isAdmin },
        { to: '/periods', label: 'Periode', icon: Calendar, show: isAdmin },
        { to: '/instruments', label: 'Instrumen', icon: FileSpreadsheet, show: isAdmin },
      ],
    },
    {
      title: 'Sistem',
      items: [{ to: '/settings', label: 'Pengaturan & Akun', icon: Settings, show: isAdmin }],
    },
  ];

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/login');
  };

  const getUserInitials = (name) => {
    if (!name) return 'EG';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const roleText =
    [isAdmin && 'Admin', isPrincipal && 'Kepala Sekolah'].filter(Boolean).join(' · ') ||
    'Pengguna';

  const NavContent = ({ isMobile = false }) => {
    const compact = isCollapsed && !isMobile;

    return (
      <div className="flex h-full flex-col bg-slate-900 text-slate-100 transition-all duration-300">
        {/* Brand Header */}
        <div
          className={`flex items-center border-b border-slate-800 px-4 py-4 ${
            compact ? 'flex-col gap-3' : 'justify-between'
          }`}
        >
          {!compact ? (
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20">
                <Award className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-white">E-GURU</h1>
                <p className="truncate text-[11px] text-slate-400">Penilaian Kinerja Guru</p>
              </div>
            </div>
          ) : (
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20"
              title="E-GURU"
            >
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
          )}

          {!isMobile && (
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label={compact ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              title={compact ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              className="hidden h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:bg-slate-700 hover:text-white md:flex"
            >
              {compact ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav aria-label="Menu utama" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => item.show);
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title} className="space-y-1">
                {!compact && group.title && (
                  <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.title}
                  </div>
                )}
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    location.pathname === item.to ||
                    location.pathname.startsWith(`${item.to}/`);

                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => isMobile && setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      title={compact ? item.label : undefined}
                      className={`group relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                        active
                          ? 'bg-blue-600 font-semibold text-white shadow-md shadow-blue-600/30'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      } ${compact ? 'justify-center px-2' : ''}`}
                    >
                      <Icon
                        className={`h-5 w-5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                          active ? 'text-white' : 'text-slate-400 group-hover:text-blue-400'
                        }`}
                        aria-hidden="true"
                      />
                      {!compact && <span className="truncate">{item.label}</span>}
                      {active && !compact && (
                        <span
                          className="absolute right-3 h-1.5 w-1.5 rounded-full bg-white"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="border-t border-slate-800 bg-slate-950/40 p-3">
          <div
            className={`mb-3 flex items-center gap-3 rounded-xl border border-slate-800/80 bg-slate-800/50 p-2 ${
              compact ? 'justify-center p-1.5' : ''
            }`}
          >
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 text-xs font-bold text-white shadow">
              {getUserInitials(user?.name)}
            </div>
            {!compact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-200">
                  {user?.name || user?.username}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Shield className="h-3 w-3 shrink-0 text-blue-400" aria-hidden="true" />
                  <span className="truncate text-[10px] text-slate-400">{roleText}</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title={compact ? 'Keluar' : undefined}
            className={`flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-400 transition-all hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 ${
              compact ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            {!compact && <span>Keluar</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside
        className={`hidden flex-shrink-0 flex-col border-r border-slate-200 transition-all duration-300 md:sticky md:top-0 md:flex md:h-screen ${
          isCollapsed ? 'md:w-20' : 'md:w-64'
        }`}
      >
        <NavContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi mobile"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex h-full w-72 max-w-[82vw] flex-col bg-slate-900 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <NavContent isMobile />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 shadow-sm md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Award className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-base font-bold text-slate-900">E-GURU</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-slate-700 transition-colors hover:bg-slate-100"
            aria-label="Buka menu"
            aria-expanded={mobileOpen}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
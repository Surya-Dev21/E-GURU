import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { Menu, X, LayoutDashboard, ClipboardList, Users, Calendar, FileSpreadsheet, Settings, LogOut } from 'lucide-react';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin = user?.isAdmin;
  const isPrincipal = user?.isPrincipal;

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/assessments', label: 'Daftar Penilaian', icon: ClipboardList, show: true },
    { to: '/teachers', label: 'Data Guru', icon: Users, show: isAdmin },
    { to: '/periods', label: 'Periode', icon: Calendar, show: isAdmin },
    { to: '/instruments', label: 'Instrumen', icon: FileSpreadsheet, show: isAdmin },
    { to: '/settings', label: 'Pengaturan & Akun', icon: Settings, show: isAdmin },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const NavContent = () => (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#E5E7EB] px-6 py-5">
        <h1 className="text-lg font-semibold text-[#1E3A5F]">E-GURU</h1>
        <p className="text-xs text-gray-500 mt-1">Penilaian Kinerja Guru</p>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.filter(item => item.show).map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to || location.pathname.startsWith(item.to + '/');
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#E5E7EB] p-4">
        <div className="mb-3 px-2">
          <p className="text-sm font-semibold text-[#111827] truncate">{user?.name}</p>
          <p className="text-xs text-gray-500">
            {[isAdmin && 'Admin', isPrincipal && 'Kepala Sekolah'].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50/50 flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-shrink-0 md:flex-col border-r border-[#E5E7EB] bg-white">
        <NavContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 flex w-64 flex-col bg-white h-full">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 p-1 text-gray-500"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
            <NavContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex items-center justify-between border-b border-[#E5E7EB] bg-white px-4 py-3 md:hidden">
          <span className="text-base font-semibold text-[#1E3A5F]">E-GURU</span>
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-gray-700 hover:bg-gray-100"
            aria-label="Buka menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

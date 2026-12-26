import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

const HIGHLIGHTS = [
  {
    id: 'evaluation',
    title: 'Penilaian terstruktur',
    description: 'Aspek, indikator, dan rubrik skor 1–4 yang konsisten di setiap periode.',
  },
  {
    id: 'report',
    title: 'Laporan siap cetak',
    description: 'Rekap nilai dan dokumen laporan otomatis dari data yang telah difinalisasi.',
  },
  {
    id: 'security',
    title: 'Aman dan akurat',
    description: 'Hak akses per peran, sesi terenkripsi, serta riwayat perubahan tercatat.',
  },
];

function BrandMark({ className = '' }) {
  return (
    <span
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${className}`}
      aria-hidden="true"
    >
      <GraduationCap className="h-6 w-6" strokeWidth={1.8} />
    </span>
  );
}

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const errorRef = useRef(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  const focusField = (field) => {
    requestAnimationFrame(() => {
      (field === 'username' ? usernameRef : passwordRef).current?.focus();
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice('');

    const result = loginSchema.safeParse({ username, password });

    if (!result.success) {
      const nextFieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (field && !nextFieldErrors[field]) {
          nextFieldErrors[field] = issue.message;
        }
      }
      setFieldErrors(nextFieldErrors);
      setError('Mohon lengkapi username dan password sebelum melanjutkan.');
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setFieldErrors({});
    setError('');
    setLoading(true);
    try {
      await login(result.data.username, result.data.password);
      navigate('/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          'Login gagal. Periksa kembali username dan password Anda.'
      );
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  };

  const hasFieldErrors = Boolean(fieldErrors.username || fieldErrors.password);
  const inputStateClass = (hasError) =>
    hasError
      ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/15'
      : 'border-slate-300 focus:border-primary-hover focus:ring-primary-hover/15';

  return (
    <div className="flex min-h-[100dvh] bg-surface-bg font-sans">
      {/* Panel Kiri: Branding & Informasi (Desktop) */}
      <div className="relative hidden lg:flex lg:w-1/2 flex-col justify-between overflow-hidden bg-primary px-10 py-10 text-white xl:px-16 xl:py-12">
        {/* Pola geometris halus (dekoratif) */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.08]" aria-hidden="true">
          <svg
            className="h-full w-full"
            viewBox="0 0 600 800"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
          >
            <defs>
              <pattern id="eguru-grid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M48 0H0V48" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="600" height="800" fill="url(#eguru-grid)" />
            <circle cx="520" cy="120" r="180" stroke="white" strokeWidth="1" />
            <circle cx="520" cy="120" r="120" stroke="white" strokeWidth="1" />
            <circle cx="40" cy="720" r="220" stroke="white" strokeWidth="1" />
          </svg>
        </div>

        {/* Logo Atas */}
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="border border-white/20 bg-white/10" />
          <div>
            <p className="text-lg font-semibold leading-6 tracking-wide">E-GURU</p>
            <p className="text-xs text-blue-100">Penilaian Kinerja Guru SMK Pembangunan Bandung Barat</p>
          </div>
        </div>

        {/* Konten Utama Kiri */}
        <div className="relative z-10 max-w-lg space-y-8">
          <div className="space-y-4">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight xl:text-[36px]">
              Penilaian kinerja guru yang tertata, transparan, dan siap dilaporkan.
            </h2>
            <p className="text-sm leading-relaxed text-blue-100">
              Kelola instrumen, catat capaian setiap guru, dan hasilkan laporan resmi dalam satu
              alur kerja yang aman.
            </p>
          </div>

          <ul className="space-y-3">
            {HIGHLIGHTS.map(({ id, title, description }) => (
              <li
                key={id}
                className="flex items-start gap-3 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-3"
              >
                <span
                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-white"
                  aria-hidden="true"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-blue-100">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer Kiri */}
        <p className="relative z-10 text-xs text-blue-100">
          &copy; {new Date().getFullYear()} E-GURU. Hak cipta dilindungi.
        </p>
      </div>

      {/* Panel Kanan: Form Login */}
      <div className="flex w-full items-center justify-center px-5 py-8 sm:px-8 lg:w-1/2 lg:px-10">
        <div className="w-full max-w-[440px]">
          {/* Header Mobile Only */}
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <BrandMark className="mb-3 bg-primary text-white shadow-sm" />
            <p className="text-xl font-semibold text-primary">E-GURU</p>
            <p className="mt-1 text-sm text-content-muted">
              Aplikasi Penilaian Kinerja Guru
            </p>
          </div>

          {/* Kartu Form */}
          <div className="rounded-xl border border-surface-border bg-surface p-6 shadow-sm sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-content-main text-center">
                Selamat Datang
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-content-muted align-center text-center">
                Masuk menggunakan akun Anda untuk mengakses sistem penilaian.
              </p>
            </div>

            {/* Ringkasan Galat */}
            {error && (
              <div
                ref={errorRef}
                role="alert"
                tabIndex={-1}
                aria-labelledby="login-error-title"
                className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 focus:outline-none focus:ring-2 focus:ring-status-danger"
              >
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-status-danger"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p id="login-error-title" className="font-semibold">
                    {hasFieldErrors ? 'Periksa isian Anda' : 'Tidak dapat masuk'}
                  </p>
                  <p className="mt-0.5 leading-5">{error}</p>
                  {hasFieldErrors && (
                    <ul className="mt-1 space-y-0.5">
                      {fieldErrors.username && (
                        <li>
                          <button
                            type="button"
                            onClick={() => focusField('username')}
                            className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 hover:text-red-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger"
                          >
                            {fieldErrors.username}
                          </button>
                        </li>
                      )}
                      {fieldErrors.password && (
                        <li>
                          <button
                            type="button"
                            onClick={() => focusField('password')}
                            className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 hover:text-red-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger"
                          >
                            {fieldErrors.password}
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* Pemberitahuan Bantuan */}
            {notice && (
              <div
                role="status"
                className="mb-5 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-primary"
              >
                <Info
                  className="mt-0.5 h-5 w-5 shrink-0 text-primary-hover"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <p className="flex-1 leading-5">{notice}</p>
                <button
                  type="button"
                  onClick={() => setNotice('')}
                  aria-label="Tutup pemberitahuan"
                  className="-mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary transition-colors duration-200 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
                >
                  <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate aria-busy={loading} className="space-y-5">
              {/* Input Username */}
              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-sm font-semibold text-content-main"
                >
                  Username
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-content-muted"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <input
                    ref={usernameRef}
                    id="username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (fieldErrors.username) {
                        setFieldErrors((prev) => ({ ...prev, username: undefined }));
                      }
                    }}
                    disabled={loading}
                    aria-invalid={Boolean(fieldErrors.username)}
                    aria-describedby={fieldErrors.username ? 'username-error' : undefined}
                    placeholder="Masukkan username Anda"
                    className={`min-h-[48px] w-full rounded-lg border bg-surface pl-11 pr-4 text-sm text-content-main placeholder:text-content-muted transition-colors duration-200 hover:border-slate-400 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-surface-bg disabled:text-content-muted ${inputStateClass(Boolean(fieldErrors.username))}`}
                  />
                </div>
                {fieldErrors.username && (
                  <p id="username-error" className="mt-1.5 text-xs font-medium text-status-danger">
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              {/* Input Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-sm font-semibold text-content-main"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-content-muted"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <input
                    ref={passwordRef}
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    disabled={loading}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    placeholder="Masukkan password Anda"
                    className={`min-h-[48px] w-full rounded-lg border bg-surface pl-11 pr-12 text-sm text-content-main placeholder:text-content-muted transition-colors duration-200 hover:border-slate-400 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-surface-bg disabled:text-content-muted ${inputStateClass(Boolean(fieldErrors.password))}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={loading}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    aria-pressed={showPassword}
                    aria-controls="password"
                    title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute inset-y-0 right-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-content-muted transition-colors duration-200 hover:bg-surface-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-2 disabled:cursor-not-allowed"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" className="mt-1.5 text-xs font-medium text-status-danger">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Bantuan Password */}
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setFieldErrors({});
                    setNotice('Silakan hubungi admin sekolah untuk melakukan reset password.');
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-primary transition-colors duration-200 hover:text-primary-hover hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-2"
                >
                  Lupa password?
                </button>
              </div>

              {/* Tombol Submit */}
              <button
                type="submit"
                disabled={loading}
                aria-busy={loading}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover active:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-2 disabled:cursor-wait disabled:bg-primary-light disabled:shadow-none"
              >
                {loading ? (
                  <>
                    <Loader2
                      className="h-[18px] w-[18px] animate-spin motion-reduce:animate-none"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke Dashboard</span>
                    <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center gap-2 border-t border-surface-border pt-5 text-xs leading-5 text-content-muted">
              <Lock className="h-4 w-4 shrink-0 text-content-muted" strokeWidth={1.8} aria-hidden="true" />
              <span>Hanya akun terdaftar yang dapat mengakses sistem ini.</span>
            </div>
          </div>

          {/* Footer Mobile */}
          <p className="mt-6 text-center text-xs text-content-muted lg:hidden">
            &copy; {new Date().getFullYear()} E-GURU. Aplikasi Penilaian Kinerja Guru.
          </p>
        </div>
      </div>
    </div>
  );
}
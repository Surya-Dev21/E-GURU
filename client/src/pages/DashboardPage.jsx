import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  RefreshCw,
  TrendingUp,
  Users,
  Activity,
  School,
  FileText,
  Sparkles,
} from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../features/auth/AuthContext';

const PREDICATE_STYLES = {
  'Sangat Baik': {
    bar: 'bg-status-success',
    badge: 'bg-green-50 text-green-700 border-green-200',
  },
  Baik: {
    bar: 'bg-primary-hover',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  Cukup: {
    bar: 'bg-status-warning',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  Kurang: {
    bar: 'bg-status-danger',
    badge: 'bg-red-50 text-red-700 border-red-200',
  },
};

const EMPLOYMENT_COLORS = [
  'bg-blue-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-purple-500',
  'bg-indigo-500',
];

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat dashboard">
      <div className="h-32 w-full rounded-2xl bg-slate-200" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-surface-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="h-9 w-9 rounded-lg bg-slate-200" />
            </div>
            <div className="mt-4 h-8 w-14 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-28 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-xl border border-surface-border bg-surface p-6" />
        <div className="h-64 rounded-xl border border-surface-border bg-surface p-6" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.error?.message ||
          'Gagal memuat data dashboard. Periksa koneksi Anda lalu coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-surface p-8 text-center shadow-sm">
        <AlertCircle className="mx-auto h-10 w-10 text-status-danger" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-content-main">
          Gagal Memuat Dashboard
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-content-muted">
          {error || 'Data dashboard tidak tersedia.'}
        </p>
        <button
          type="button"
          onClick={fetchDashboard}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-2"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Muat Ulang
        </button>
      </div>
    );
  }

  const {
    activePeriod,
    totalTeachers = 0,
    assessmentStats = {},
    scoreStats,
    employmentStatusCounts = {},
    recentAuditLogs = [],
    schoolSettings = {},
  } = data;

  const canSeeScores = Boolean(user?.isPrincipal);
  const isAdmin = Boolean(user?.isAdmin);

  const belumCount = assessmentStats.belum ?? 0;
  const draftCount = assessmentStats.draft ?? 0;
  const finalCount = assessmentStats.final ?? 0;

  const progressPercent =
    totalTeachers > 0 ? Math.round((finalCount / totalTeachers) * 100) : 0;

  const schoolName = schoolSettings.school_name || 'E-GURU SMAN / SMK';
  const schoolCity = schoolSettings.city || '';

  // Time-based greeting
  const hour = new Date().getHours();
  const greeting =
    hour < 11
      ? 'Selamat Pagi'
      : hour < 15
      ? 'Selamat Siang'
      : hour < 18
      ? 'Selamat Sore'
      : 'Selamat Malam';

  const statCards = [
    {
      label: 'Total Guru Aktif',
      value: totalTeachers,
      subtext: 'Terdaftar pada sistem',
      icon: Users,
      iconClass: 'bg-primary/10 text-primary',
      to: isAdmin ? '/teachers' : '/assessments',
    },
    {
      label: 'Belum Dinilai',
      value: belumCount,
      subtext: totalTeachers > 0 ? `${Math.round((belumCount / totalTeachers) * 100)}% dari guru` : '0%',
      icon: Clock,
      iconClass: 'bg-slate-100 text-content-muted',
      to: '/assessments',
    },
    {
      label: 'Draf Penilaian',
      value: draftCount,
      subtext: 'Menunggu finalisasi',
      icon: FileEdit,
      iconClass: 'bg-amber-50 text-status-warning',
      to: '/assessments',
    },
    {
      label: 'Selesai (Final)',
      value: finalCount,
      subtext: `${progressPercent}% selesai`,
      icon: CheckCircle2,
      iconClass: 'bg-green-50 text-status-success',
      to: '/assessments',
    },
  ];

  const predicatesEntries = Object.entries(scoreStats?.predicatesDistribution || {});
  const totalPredicates = predicatesEntries.reduce((sum, [, count]) => sum + Number(count || 0), 0);
  const employmentEntries = Object.entries(employmentStatusCounts);

  return (
    <div className="space-y-6 font-sans">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-primary-hover to-blue-700 p-6 text-white shadow-md sm:p-8">
        <div className="absolute -right-10 -bottom-10 h-64 w-64 rounded-full bg-white/10 blur-2xl pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-sm">
              <span>{schoolName}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {greeting}, {user?.name || 'Pengguna'}!
            </h1>
            <p className="text-sm text-blue-100/90 max-w-xl">
              Sistem Penilaian Kinerja Guru aktif untuk memonitor, mengevaluasi, dan mencetak laporan portofolio kinerja pendidik dengan standar akurat.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-3 shrink-0">
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-white/15 text-xs">
              <Calendar className="h-4 w-4 text-blue-200 shrink-0" aria-hidden="true" />
              <div>
                <span className="text-blue-200 block text-[10px] uppercase tracking-wider">Periode Aktif</span>
                <span className="font-semibold">
                  {activePeriod
                    ? `${activePeriod.schoolYear} — ${new Date(activePeriod.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
                    : 'Belum ada periode aktif'}
                </span>
              </div>
            </div>
            <Link
              to="/assessments"
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-primary shadow transition-all hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              Kelola Penilaian
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Action Bar for Admin */}
      {isAdmin && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link
            to="/teachers"
            className="group flex items-center gap-3 rounded-xl border border-surface-border bg-surface p-4 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-110">
              <Users className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-content-main truncate">Data Guru</p>
              <p className="text-xs text-content-muted">Tambah & Import Guru</p>
            </div>
          </Link>

          <Link
            to="/periods"
            className="group flex items-center gap-3 rounded-xl border border-surface-border bg-surface p-4 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-status-success transition-transform group-hover:scale-110">
              <Calendar className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-content-main truncate">Periode</p>
              <p className="text-xs text-content-muted">Buka / Tutup Periode</p>
            </div>
          </Link>

          <Link
            to="/instruments"
            className="group flex items-center gap-3 rounded-xl border border-surface-border bg-surface p-4 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-status-warning transition-transform group-hover:scale-110">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-content-main truncate">Instrumen</p>
              <p className="text-xs text-content-muted">Aspek & Bobot Rubrik</p>
            </div>
          </Link>

          <Link
            to="/settings"
            className="group flex items-center gap-3 rounded-xl border border-surface-border bg-surface p-4 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 transition-transform group-hover:scale-110">
              <School className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-content-main truncate">Pengaturan</p>
              <p className="text-xs text-content-muted">Kelola Akun</p>
            </div>
          </Link>
        </div>
      )}

      {/* Progres Keseluruhan Periode */}
      <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-content-main flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
              Progres Penyelesaian Penilaian Periode Ini
            </h2>
            <p className="text-xs text-content-muted mt-0.5">
              {finalCount} dari {totalTeachers} guru telah difinalisasi dan terkunci
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">
              {progressPercent}% Selesai
            </span>
          </div>
        </div>
        <div
          className="mt-4 h-3 w-full overflow-hidden rounded-full bg-surface-muted"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progres penyelesaian penilaian"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-blue-500 transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </section>

      {/* Kartu Statistik */}
      <section
        aria-label="Ringkasan statistik penilaian"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {statCards.map(({ label, value, subtext, icon: Icon, iconClass, to }) => (
          <Link
            key={label}
            to={to}
            className="group rounded-xl border border-surface-border bg-surface p-5 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-content-muted group-hover:text-primary transition-colors">
                {label}
              </p>
              <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconClass} transition-transform group-hover:scale-110`}>
                <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-content-main">{value}</p>
            <p className="mt-1 flex items-center justify-between text-xs text-content-muted">
              <span>{subtext}</span>
              <span className="text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                Lihat <ArrowRight className="h-3 w-3" />
              </span>
            </p>
          </Link>
        ))}
      </section>

      {/* Khusus Kepala Sekolah: Ringkasan Nilai & Sebaran Predikat */}
      {canSeeScores && scoreStats && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Ringkasan Nilai Final */}
          <div className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-content-main">
                  Ringkasan Nilai Final
                </h2>
                <p className="text-xs text-content-muted">
                  Akumulasi dari penilaian yang telah dikunci
                </p>
              </div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <TrendingUp className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-surface-border bg-surface-bg p-4">
                <p className="text-xs font-medium text-content-muted">Rata-rata Nilai Akhir</p>
                <p className="mt-1.5 text-2xl font-bold text-primary">
                  {scoreStats.averageScore != null
                    ? Number(scoreStats.averageScore).toFixed(2)
                    : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-surface-border bg-surface-bg p-4">
                <p className="text-xs font-medium text-content-muted">Total Dinilai Final</p>
                <p className="mt-1.5 text-2xl font-bold text-content-main">
                  {scoreStats.totalAssessed ?? 0}{' '}
                  <span className="text-sm font-medium text-content-muted">guru</span>
                </p>
              </div>
            </div>
          </div>

          {/* Sebaran Predikat */}
          <div className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-content-main">
                  Sebaran Predikat Kinerja
                </h2>
                <p className="text-xs text-content-muted">
                  Distribusi capaian kinerja guru
                </p>
              </div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Award className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {predicatesEntries.map(([pred, count]) => {
                const numericCount = Number(count || 0);
                const pct =
                  totalPredicates > 0 ? Math.round((numericCount / totalPredicates) * 100) : 0;
                const style = PREDICATE_STYLES[pred] || {
                  bar: 'bg-primary',
                  badge: 'bg-surface-muted text-content-main border-surface-border',
                };

                return (
                  <div key={pred} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`inline-flex rounded-md border px-2 py-0.5 font-semibold ${style.badge}`}>
                        {pred}
                      </span>
                      <span className="text-content-muted">
                        <strong className="font-semibold text-content-main">{numericCount}</strong> guru ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                        style={{ width: `${pct}%` }}
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${pred}: ${numericCount} guru`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Grid: Distribusi Status Kepegawaian & Aktivitas Terbaru (Log Audit) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Distribusi Kepegawaian */}
        <div className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-content-main">
                Distribusi Status Kepegawaian Guru
              </h2>
              <p className="text-xs text-content-muted">
                Komposisi status kepegawaian guru aktif di sekolah
              </p>
            </div>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
          </div>

          <div className="mt-5 space-y-3.5">
            {employmentEntries.length === 0 ? (
              <p className="text-sm text-content-muted py-6 text-center">Belum ada data guru terdaftar.</p>
            ) : (
              employmentEntries.map(([status, count], idx) => {
                const numericCount = Number(count || 0);
                const pct = totalTeachers > 0 ? Math.round((numericCount / totalTeachers) * 100) : 0;
                const colorClass = EMPLOYMENT_COLORS[idx % EMPLOYMENT_COLORS.length];

                return (
                  <div key={status} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-content-main">{status}</span>
                      <span className="text-content-muted">
                        <strong className="font-semibold text-content-main">{numericCount}</strong> guru ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={`h-full rounded-full ${colorClass} transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Aktivitas Terbaru / Log Audit */}
        <div className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-content-main">
                Aktivitas Sistem Terbaru
              </h2>
              <p className="text-xs text-content-muted">
                Jejak audit aktivitas penting dalam aplikasi
              </p>
            </div>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Activity className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {recentAuditLogs.length === 0 ? (
              <p className="text-sm text-content-muted py-6 text-center">Belum ada catatan aktivitas.</p>
            ) : (
              recentAuditLogs.map((log) => {
                const timeAgo = new Date(log.createdAt).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                });
                return (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 rounded-lg border border-surface-border bg-surface-bg p-3 text-xs"
                  >
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-[10px]">
                      {log.action.substring(0, 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-content-main">
                          {log.user?.name || 'Sistem'}
                        </span>
                        <span className="text-[10px] text-content-muted">{timeAgo}</span>
                      </div>
                      <p className="mt-0.5 text-content-muted truncate">
                        <strong className="text-content-main">{log.action}</strong> pada {log.subjectType} #{log.subjectId}
                        {log.reason ? ` — ${log.reason}` : ''}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

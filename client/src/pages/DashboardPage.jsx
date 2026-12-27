import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  FileText,
  RefreshCw,
  School,
  TrendingUp,
  Users,
} from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../features/auth/AuthContext';

const PREDICATE_STYLES = {
  'Sangat Baik': {
    bar: 'bg-status-success',
    badge: 'border-green-200 bg-green-50 text-green-700',
  },
  Baik: {
    bar: 'bg-primary-hover',
    badge: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  Cukup: {
    bar: 'bg-status-warning',
    badge: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  Kurang: {
    bar: 'bg-status-danger',
    badge: 'border-red-200 bg-red-50 text-red-700',
  },
};

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat dashboard">
      <div className="h-36 w-full rounded-2xl bg-slate-200" />
      <div className="h-24 w-full rounded-xl border border-surface-border bg-surface p-5" />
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
        <div className="h-52 rounded-xl border border-surface-border bg-surface p-6" />
        <div className="h-52 rounded-xl border border-surface-border bg-surface p-6" />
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
      subtext:
        totalTeachers > 0
          ? `${Math.round((belumCount / totalTeachers) * 100)}% dari total guru`
          : '0%',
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
  const totalPredicates = predicatesEntries.reduce(
    (sum, [, count]) => sum + Number(count || 0),
    0
  );

  const adminQuickLinks = [
    {
      to: '/teachers',
      title: 'Data Guru',
      desc: 'Tambah & import guru',
      icon: Users,
      iconClass: 'bg-primary/10 text-primary',
    },
    {
      to: '/periods',
      title: 'Periode',
      desc: 'Buka / tutup periode',
      icon: Calendar,
      iconClass: 'bg-emerald-50 text-status-success',
    },
    {
      to: '/instruments',
      title: 'Instrumen',
      desc: 'Aspek & bobot rubrik',
      icon: FileText,
      iconClass: 'bg-amber-50 text-status-warning',
    },
    {
      to: '/settings',
      title: 'Pengaturan',
      desc: 'Kelola sekolah & akun',
      icon: School,
      iconClass: 'bg-purple-50 text-purple-600',
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-primary-hover to-blue-700 p-6 text-white shadow-md sm:p-8">
        <div
          className="pointer-events-none absolute -bottom-10 -right-10 h-64 w-64 rounded-full bg-white/10 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-sm">
              <span>{schoolName}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {greeting}, {user?.name || 'Pengguna'}!
            </h1>
            <p className="max-w-xl text-sm text-blue-100/90">
              Sistem Penilaian Kinerja Guru aktif untuk memonitor, mengevaluasi, dan mencetak
              laporan portofolio kinerja pendidik dengan standar akurat.
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:items-end">
            <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs backdrop-blur-sm">
              <Calendar className="h-4 w-4 shrink-0 text-blue-200" aria-hidden="true" />
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-blue-200">
                  Periode Aktif
                </span>
                <span className="font-semibold">
                  {activePeriod
                    ? `${activePeriod.schoolYear} — ${new Date(activePeriod.date).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}`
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
      </section>

      {/* Progres Penyelesaian Periode */}
      <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-content-main">
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
              Progres Penyelesaian Penilaian Periode Ini
            </h2>
            <p className="mt-0.5 text-xs text-content-muted">
              {finalCount} dari {totalTeachers} guru telah difinalisasi dan terkunci
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {progressPercent}% Selesai
          </span>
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
              <p className="text-sm font-medium text-content-muted transition-colors group-hover:text-primary">
                {label}
              </p>
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-110 ${iconClass}`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-content-main">{value}</p>
            <p className="mt-1 flex items-center justify-between text-xs text-content-muted">
              <span>{subtext}</span>
              <span className="flex items-center gap-0.5 font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                Lihat <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </p>
          </Link>
        ))}
      </section>

      {/* Khusus Kepala Sekolah: Ringkasan Nilai & Sebaran Predikat */}
      {canSeeScores && scoreStats && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
              {predicatesEntries.length === 0 ? (
                <p className="py-6 text-center text-sm text-content-muted">
                  Belum ada data predikat final.
                </p>
              ) : (
                predicatesEntries.map(([pred, count]) => {
                  const numericCount = Number(count || 0);
                  const pct =
                    totalPredicates > 0
                      ? Math.round((numericCount / totalPredicates) * 100)
                      : 0;
                  const style = PREDICATE_STYLES[pred] || {
                    bar: 'bg-primary',
                    badge: 'border-surface-border bg-surface-muted text-content-main',
                  };

                  return (
                    <div key={pred} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 font-semibold ${style.badge}`}
                        >
                          {pred}
                        </span>
                        <span className="text-content-muted">
                          <strong className="font-semibold text-content-main">
                            {numericCount}
                          </strong>{' '}
                          guru ({pct}%)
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
                })
              )}
            </div>
          </div>
        </section>
      )}

      {/* Akses Cepat Admin */}
      {isAdmin && (
        <section aria-label="Akses cepat admin" className="space-y-3">
          <h2 className="text-sm font-semibold text-content-muted">Akses Cepat</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {adminQuickLinks.map(({ to, title, desc, icon: Icon, iconClass }) => (
              <Link
                key={to}
                to={to}
                className="group flex items-center gap-3.5 rounded-xl border border-surface-border bg-surface p-4 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-110 ${iconClass}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-content-main group-hover:text-primary transition-colors">
                    {title}
                  </p>
                  <p className="truncate text-xs text-content-muted">{desc}</p>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-content-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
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

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat dashboard">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-lg bg-slate-200" />
          <div className="h-4 w-64 max-w-full rounded bg-slate-200" />
        </div>
        <div className="h-11 w-44 rounded-lg bg-slate-200" />
      </div>

      <div className="h-20 w-full rounded-xl border border-surface-border bg-surface p-5" />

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

  const { activePeriod, totalTeachers = 0, assessmentStats = {}, scoreStats } = data;
  const canSeeScores = Boolean(user?.isPrincipal);

  const belumCount = assessmentStats.belum ?? 0;
  const draftCount = assessmentStats.draft ?? 0;
  const finalCount = assessmentStats.final ?? 0;

  const progressPercent =
    totalTeachers > 0 ? Math.round((finalCount / totalTeachers) * 100) : 0;

  const statCards = [
    {
      label: 'Total Guru Aktif',
      value: totalTeachers,
      subtext: 'Terdaftar pada periode ini',
      icon: Users,
      iconClass: 'bg-primary/10 text-primary',
    },
    {
      label: 'Belum Dinilai',
      value: belumCount,
      subtext: totalTeachers > 0 ? `${Math.round((belumCount / totalTeachers) * 100)}% dari total guru` : 'Belum ada data',
      icon: Clock,
      iconClass: 'bg-surface-muted text-content-muted',
    },
    {
      label: 'Draf',
      value: draftCount,
      subtext: 'Menunggu finalisasi',
      icon: FileEdit,
      iconClass: 'bg-amber-50 text-status-warning',
    },
    {
      label: 'Final',
      value: finalCount,
      subtext: `${progressPercent}% selesai dinilai`,
      icon: CheckCircle2,
      iconClass: 'bg-green-50 text-status-success',
    },
  ];

  const predicatesEntries = Object.entries(scoreStats?.predicatesDistribution || {});
  const totalPredicates = predicatesEntries.reduce((sum, [, count]) => sum + Number(count || 0), 0);

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content-main">Dashboard</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-content-muted">
            <Calendar className="h-4 w-4 shrink-0 text-content-muted" aria-hidden="true" />
            {activePeriod ? (
              <span>
                Periode aktif:{' '}
                <strong className="font-semibold text-primary">
                  {activePeriod.schoolYear} — Semester {activePeriod.semester}
                </strong>
              </span>
            ) : (
              <span>Belum ada periode penilaian yang aktif.</span>
            )}
          </p>
        </div>

        <Link
          to="/assessments"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-2"
        >
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          Daftar Penilaian
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </header>

      {/* Progres Keseluruhan Periode */}
      <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-content-main">
              Progres Penyelesaian Penilaian
            </h2>
            <p className="text-xs text-content-muted">
              {finalCount} dari {totalTeachers} guru telah difinalisasi
            </p>
          </div>
          <span className="text-lg font-bold text-primary">{progressPercent}%</span>
        </div>
        <div
          className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progres penyelesaian penilaian"
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </section>

      {/* Kartu Statistik */}
      <section
        aria-label="Ringkasan statistik penilaian"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {statCards.map(({ label, value, subtext, icon: Icon, iconClass }) => (
          <div
            key={label}
            className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm transition-colors duration-200 hover:border-slate-300"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-content-muted">{label}</p>
              <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconClass}`}>
                <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-content-main">{value}</p>
            <p className="mt-1 text-xs text-content-muted">{subtext}</p>
          </div>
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
                  Sebaran Predikat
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
    </div>
  );
}
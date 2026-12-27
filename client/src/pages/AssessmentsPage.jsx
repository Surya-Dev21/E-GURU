import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../features/auth/AuthContext';

const STATUS_META = {
  belum: {
    label: 'Belum',
    icon: Clock,
    badgeClass: 'bg-surface-muted text-content-muted border-surface-border',
  },
  draft: {
    label: 'Draf',
    icon: FileEdit,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  final: {
    label: 'Final',
    icon: CheckCircle2,
    badgeClass: 'bg-green-50 text-green-800 border-green-200',
  },
};

function AssessmentsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat daftar penilaian">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-slate-200" />
          <div className="h-4 w-64 max-w-full rounded bg-slate-200" />
        </div>
        <div className="h-11 w-56 rounded-lg bg-slate-200" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-slate-200" />
        ))}
      </div>
      <div className="rounded-xl border border-surface-border bg-surface p-4 space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 w-full rounded-lg bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

export default function AssessmentsPage() {
  const { user } = useAuth();
  const [periods, setPeriods] = useState([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [teachers, setTeachers] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [fetchingAssessments, setFetchingAssessments] = useState(false);
  const [error, setError] = useState('');

  const canSeeScores = Boolean(user?.isPrincipal);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, tRes] = await Promise.all([api.get('/periods'), api.get('/teachers')]);
      const periodList = pRes.data.periods || [];
      setPeriods(periodList);
      setTeachers(tRes.data.teachers || []);
      const openP = periodList.find((p) => p.status === 'open') || periodList[0];
      if (openP) setSelectedPeriodId(String(openP.id));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Gagal memuat data periode dan guru.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (!selectedPeriodId) return;
    let cancelled = false;
    setFetchingAssessments(true);
    setError('');
    api
      .get('/assessments', { params: { periodId: selectedPeriodId } })
      .then((res) => {
        if (!cancelled) setAssessments(res.data.assessments || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.error?.message || 'Gagal memuat daftar penilaian.');
        }
      })
      .finally(() => {
        if (!cancelled) setFetchingAssessments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPeriodId]);

  const allRows = useMemo(() => {
    const activeTeachers = teachers.filter((t) => t.isActive);
    const map = new Map(assessments.map((a) => [a.teacherId, a]));

    return activeTeachers.map((t) => {
      const assessment = map.get(t.id);
      return {
        teacher: t,
        assessment,
        status: assessment ? assessment.status : 'belum',
      };
    });
  }, [teachers, assessments]);

  const counts = useMemo(() => {
    const c = { all: allRows.length, belum: 0, draft: 0, final: 0 };
    allRows.forEach((r) => {
      if (c[r.status] !== undefined) c[r.status] += 1;
    });
    return c;
  }, [allRows]);

  const progressPercent =
    counts.all > 0 ? Math.round((counts.final / counts.all) * 100) : 0;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      const matchSearch =
        !q ||
        r.teacher.name.toLowerCase().includes(q) ||
        r.teacher.subject.toLowerCase().includes(q) ||
        (r.teacher.employeeNumber || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'all' || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [allRows, search, statusFilter]);

  if (loading) return <AssessmentsSkeleton />;

  const selectedPeriod = periods.find((p) => String(p.id) === String(selectedPeriodId));

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content-main">
            Daftar Penilaian
          </h1>
          <p className="mt-1 text-sm text-content-muted">
            Pilih periode dan guru untuk mengisi, melanjutkan, atau melihat hasil penilaian.
          </p>
        </div>

        <div className="relative w-full sm:w-auto">
          <Calendar
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted"
            aria-hidden="true"
          />
          <select
            value={selectedPeriodId}
            onChange={(e) => setSelectedPeriodId(e.target.value)}
            aria-label="Pilih periode penilaian"
            className="min-h-[44px] w-full sm:w-auto rounded-lg border border-slate-300 bg-surface pl-10 pr-8 text-sm font-medium text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.schoolYear} — {new Date(p.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} ({p.status})
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Alert Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={loadInitial}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold hover:bg-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Muat Ulang
          </button>
        </div>
      )}

      {/* Ringkasan Statistik Mini */}
      {selectedPeriod && (
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
              <div>
                <p className="text-xs font-medium text-content-muted">Total Guru</p>
                <p className="mt-0.5 text-xl font-bold text-content-main">{counts.all}</p>
              </div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
              <div>
                <p className="text-xs font-medium text-content-muted">Belum Dinilai</p>
                <p className="mt-0.5 text-xl font-bold text-content-main">{counts.belum}</p>
              </div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-content-muted">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
              <div>
                <p className="text-xs font-medium text-content-muted">Draf</p>
                <p className="mt-0.5 text-xl font-bold text-status-warning">{counts.draft}</p>
              </div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-status-warning">
                <FileEdit className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
              <div>
                <p className="text-xs font-medium text-content-muted">Final</p>
                <p className="mt-0.5 text-xl font-bold text-status-success">{counts.final}</p>
              </div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-status-success">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface px-4 py-3 shadow-sm">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-content-muted">
                Progres finalisasi periode {selectedPeriod.schoolYear} ({new Date(selectedPeriod.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })})
              </span>
              <span className="font-bold text-primary">{progressPercent}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
        </section>
      )}

      {/* Toolbar Pencarian & Filter Tab Status */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Cari nama, NIP, atau mapel..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface pl-10 pr-9 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-content-muted hover:bg-surface-muted"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-lg border border-surface-border bg-surface p-1">
          {[
            { id: 'all', label: 'Semua', count: counts.all },
            { id: 'belum', label: 'Belum', count: counts.belum },
            { id: 'draft', label: 'Draf', count: counts.draft },
            { id: 'final', label: 'Final', count: counts.final },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors duration-150 ${
                  active
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-content-muted hover:text-content-main'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    active ? 'bg-white/20 text-white' : 'bg-surface-muted text-content-muted'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Konten Tabel / Kartu */}
      {fetchingAssessments ? (
        <div className="animate-pulse rounded-xl border border-surface-border bg-surface p-4 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 w-full rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface p-10 text-center">
          <ClipboardCheck className="mx-auto h-10 w-10 text-content-muted" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-content-main">
            Tidak ada data guru yang sesuai
          </h2>
          <p className="mt-1 text-sm text-content-muted">
            Coba ubah kata kunci pencarian atau pilih tab status lainnya.
          </p>
          {(search || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
              }}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-surface-border px-4 text-sm font-semibold text-primary hover:bg-surface-muted"
            >
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Tabel Desktop */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-surface-border bg-surface shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-surface-border bg-surface-bg text-xs font-semibold uppercase tracking-wide text-content-muted">
                  <tr>
                    <th className="px-5 py-3.5">Nama Guru</th>
                    <th className="px-5 py-3.5">NIP/NIY</th>
                    <th className="px-5 py-3.5">Mata Pelajaran</th>
                    <th className="px-5 py-3.5">Status</th>
                    {canSeeScores && <th className="px-5 py-3.5 text-right">Nilai Akhir</th>}
                    {canSeeScores && <th className="px-5 py-3.5 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {filteredRows.map(({ teacher, assessment, status }) => (
                    <tr
                      key={teacher.id}
                      className="transition-colors duration-150 hover:bg-surface-bg/70"
                    >
                      <td className="px-5 py-3.5 font-semibold text-content-main">
                        {teacher.name}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-content-muted">
                        {teacher.employeeNumber || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-content-muted">{teacher.subject}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={status} />
                      </td>
                      {canSeeScores && (
                        <td className="px-5 py-3.5 text-right font-bold text-content-main">
                          {assessment?.finalScore != null
                            ? Number(assessment.finalScore).toFixed(2)
                            : '—'}
                        </td>
                      )}
                      {canSeeScores && (
                        <td className="px-5 py-3.5 text-right">
                          <ActionLink
                            teacherId={teacher.id}
                            periodId={selectedPeriodId}
                            status={status}
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Kartu Mobile */}
          <div className="md:hidden space-y-3">
            {filteredRows.map(({ teacher, assessment, status }) => (
              <div
                key={teacher.id}
                className="rounded-xl border border-surface-border bg-surface p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-content-main">{teacher.name}</p>
                    <p className="mt-0.5 text-xs text-content-muted">
                      {teacher.subject} · {teacher.employeeNumber || 'Tanpa NIP/NIY'}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>
                {canSeeScores && (
                  <div className="flex items-center justify-between border-t border-surface-border pt-3">
                    <span className="text-xs text-content-muted">
                      Nilai Akhir:{' '}
                      <strong className="text-sm font-bold text-primary">
                        {assessment?.finalScore != null
                          ? Number(assessment.finalScore).toFixed(2)
                          : '—'}
                      </strong>
                    </span>
                    <ActionLink
                      teacherId={teacher.id}
                      periodId={selectedPeriodId}
                      status={status}
                      mobile
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const config = STATUS_META[status] || STATUS_META.belum;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.badgeClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {config.label}
    </span>
  );
}

function ActionLink({ teacherId, periodId, status, mobile = false }) {
  const to =
    status === 'final'
      ? `/assessments/result/${teacherId}?periodId=${periodId}`
      : `/assessments/form/${teacherId}?periodId=${periodId}`;

  const label =
    status === 'final' ? 'Lihat Hasil' : status === 'draft' ? 'Lanjutkan' : 'Isi Penilaian';

  const variantClass =
    status === 'final'
      ? 'border border-surface-border bg-surface text-primary hover:bg-surface-muted'
      : status === 'draft'
      ? 'bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100'
      : 'bg-primary text-white hover:bg-primary-hover';

  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors duration-150 ${
        mobile ? 'min-h-[44px]' : 'min-h-[36px]'
      } ${variantClass}`}
    >
      {label}
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Link>
  );
}
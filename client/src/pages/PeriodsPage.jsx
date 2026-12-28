import { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import {
  AlertCircle,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Loader2,
  Lock,
  PlayCircle,
  Plus,
  Search,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../lib/api';
import Modal from '../components/Modal';

const periodSchema = z.object({
  schoolYear: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, 'Gunakan format tahun ajaran YYYY/YYYY (contoh: 2026/2027).'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal penilaian wajib diisi.'),
  instrumentId: z.coerce.number().min(1, 'Instrumen penilaian wajib dipilih.'),
  status: z.enum(['draft', 'open', 'closed']).default('draft'),
});

const STATUS_META = {
  open: {
    label: 'Aktif',
    icon: PlayCircle,
    badgeClass: 'border-green-200 bg-green-50 text-green-700',
    cardAccent: 'border-l-4 border-l-status-success',
  },
  draft: {
    label: 'Draf',
    icon: Clock,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    cardAccent: 'border-l-4 border-l-status-warning',
  },
  closed: {
    label: 'Ditutup',
    icon: Lock,
    badgeClass: 'border-surface-border bg-surface-muted text-content-muted',
    cardAccent: '',
  },
};

function PeriodsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat data periode">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-slate-200" />
          <div className="h-4 w-64 max-w-full rounded bg-slate-200" />
        </div>
        <div className="h-11 w-36 rounded-lg bg-slate-200" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-slate-200" />
        ))}
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl border border-surface-border bg-surface p-5" />
        ))}
      </div>
    </div>
  );
}

export default function PeriodsPage() {
  const [periods, setPeriods] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [toast, setToast] = useState(null);

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [form, setForm] = useState({
    schoolYear: '2026/2027',
    date: new Date().toISOString().split('T')[0],
    instrumentId: '',
    status: 'draft',
  });

  const [confirmAction, setConfirmAction] = useState(null); // { period, newStatus }
  const [updatingId, setUpdatingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, iRes] = await Promise.all([api.get('/periods'), api.get('/instruments')]);
      setPeriods(pRes.data.periods || []);
      setInstruments(iRes.data.instruments || []);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Gagal memuat data periode.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: periods.length, open: 0, draft: 0, closed: 0 };
    periods.forEach((p) => {
      if (c[p.status] !== undefined) c[p.status] += 1;
    });
    return c;
  }, [periods]);

  const filteredPeriods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periods.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        (p.schoolYear || '').toLowerCase().includes(q) ||
        (p.instrument?.name || '').toLowerCase().includes(q)
      );
    });
  }, [periods, statusFilter, search]);

  const openCreateModal = () => {
    const activeInst = instruments.find((i) => i.status === 'active') || instruments[0];
    setForm({
      schoolYear: '2026/2027',
      date: new Date().toISOString().split('T')[0],
      instrumentId: activeInst?.id || '',
      status: 'draft',
    });
    setFieldErrors({});
    setModalError('');
    setModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setModalError('');

    const parsed = periodSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await api.post('/periods', parsed.data);
      setModalOpen(false);
      showToast('success', `Periode ${parsed.data.schoolYear} (${parsed.data.date}) berhasil dibuat.`);
      await load();
    } catch (err) {
      setModalError(err.response?.data?.error?.message || 'Gagal membuat periode.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmChangeStatus = async () => {
    if (!confirmAction) return;
    const { period, newStatus } = confirmAction;
    setConfirmAction(null);
    setUpdatingId(period.id);
    setError('');
    try {
      await api.put(`/periods/${period.id}`, {
        schoolYear: period.schoolYear,
        date: new Date(period.date).toISOString().split('T')[0],
        instrumentId: period.instrumentId,
        status: newStatus,
      });
      showToast(
        'success',
        `Periode ${period.schoolYear} kini berstatus ${
          STATUS_META[newStatus]?.label || newStatus
        }.`
      );
      await load();
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal mengubah status periode.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDownloadRecap = async (period) => {
    if (downloadingId) return;
    setDownloadingId(period.id);
    try {
      const res = await api.get(`/periods/${period.id}/recap-excel`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      const disp = res.headers['content-disposition'] || '';
      const match = disp.match(/filename="?([^"]+)"?/);
      link.setAttribute('download', match ? match[1] : `Rekap_Penilaian_${period.id}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('success', `Rekap Excel periode ${period.schoolYear} berhasil diunduh.`);
    } catch (err) {
      showToast('error', await getErrorMessage(err, 'Gagal mengunduh rekap Excel.'));
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) return <PeriodsSkeleton />;

  return (
    <div className="space-y-6 font-sans">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed right-4 top-4 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-status-success" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-status-danger" aria-hidden="true" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="ml-1 rounded p-0.5 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content-main">
            Periode Penilaian
          </h1>
          <p className="mt-1 text-sm text-content-muted">
            Kelola tahun ajaran, tanggal penilaian, serta status pembukaan dan penutupan penilaian.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Periode
        </button>
      </header>

      {/* Alert Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-status-danger" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Tutup pesan error"
            className="rounded p-0.5 hover:bg-red-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Ringkasan Statistik Mini */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-content-muted">Total Periode</p>
            <p className="mt-0.5 text-xl font-bold text-content-main">{counts.all}</p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CalendarRange className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-content-muted">Aktif (Dibuka)</p>
            <p className="mt-0.5 text-xl font-bold text-status-success">{counts.open}</p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-status-success">
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-content-muted">Draf</p>
            <p className="mt-0.5 text-xl font-bold text-status-warning">{counts.draft}</p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-status-warning">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-content-muted">Ditutup</p>
            <p className="mt-0.5 text-xl font-bold text-content-muted">{counts.closed}</p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-content-muted">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </section>

      {/* Toolbar Pencarian & Filter Tab Status */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-lg border border-surface-border bg-surface p-1 w-fit">
          {[
            { id: 'all', label: 'Semua', count: counts.all },
            { id: 'open', label: 'Aktif', count: counts.open },
            { id: 'draft', label: 'Draf', count: counts.draft },
            { id: 'closed', label: 'Ditutup', count: counts.closed },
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

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari tahun ajaran atau instrumen..."
            className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-surface pl-10 pr-9 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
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
      </div>

      {/* Daftar Periode */}
      {filteredPeriods.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface p-10 text-center">
          <Calendar className="mx-auto h-10 w-10 text-content-muted" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-content-main">
            {periods.length === 0
              ? 'Belum ada periode penilaian'
              : 'Tidak ada periode yang sesuai filter'}
          </h2>
          <p className="mt-1 text-sm text-content-muted">
            {periods.length === 0
              ? 'Buat periode baru untuk mulai membuka penilaian kinerja guru.'
              : 'Coba ubah kata kunci pencarian atau pilih tab status lain.'}
          </p>
          {periods.length === 0 ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Buat Periode
            </button>
          ) : (
            (search || statusFilter !== 'all') && (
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
            )
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPeriods.map((p) => {
            const meta = STATUS_META[p.status] || STATUS_META.draft;
            const StatusIcon = meta.icon;
            const isUpdating = updatingId === p.id;
            const isDownloading = downloadingId === p.id;

            return (
              <div
                key={p.id}
                className={`flex flex-col gap-4 rounded-xl border border-surface-border bg-surface p-5 shadow-sm transition-all duration-150 hover:border-slate-300 hover:shadow-md sm:flex-row sm:items-center sm:justify-between ${meta.cardAccent}`}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      p.status === 'open'
                        ? 'bg-green-50 text-status-success'
                        : p.status === 'closed'
                        ? 'bg-surface-muted text-content-muted'
                        : 'bg-amber-50 text-status-warning'
                    }`}
                  >
                    <Calendar className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold text-content-main">
                        {p.schoolYear} —{' '}
                        {new Date(p.date).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-content-muted">
                      <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Instrumen:{' '}
                        <strong className="font-medium text-content-main">
                          {p.instrument?.name || '—'}
                        </strong>
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => handleDownloadRecap(p)}
                    className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-4 text-sm font-semibold text-content-main transition-colors duration-200 hover:bg-surface-muted disabled:opacity-60"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                    {isDownloading ? 'Mengunduh...' : 'Unduh Rekap Excel'}
                  </button>
                  {p.status !== 'open' && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setConfirmAction({ period: p, newStatus: 'open' })}
                      className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60"
                    >
                      {isUpdating ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <PlayCircle className="h-4 w-4" aria-hidden="true" />
                      )}
                      Buka Periode
                    </button>
                  )}
                  {p.status === 'open' && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setConfirmAction({ period: p, newStatus: 'closed' })}
                      className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-4 text-sm font-semibold text-content-main transition-colors duration-200 hover:border-red-200 hover:bg-red-50 hover:text-status-danger disabled:opacity-60"
                    >
                      {isUpdating ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      )}
                      Tutup Periode
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Buat Periode Baru */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Buat Periode Baru"
        titleId="create-period-title"
        closeDisabled={submitting}
      >
        {modalError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" aria-hidden="true" />
            <span>{modalError}</span>
          </div>
        )}

        <form onSubmit={handleCreate} noValidate className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Tahun Ajaran
            </label>
            <input
              placeholder="2026/2027"
              value={form.schoolYear}
              onChange={(e) => {
                setForm({ ...form, schoolYear: e.target.value });
                if (fieldErrors.schoolYear) {
                  setFieldErrors((prev) => ({ ...prev, schoolYear: undefined }));
                }
              }}
              className={`min-h-[44px] w-full rounded-lg border px-3.5 text-sm text-content-main placeholder:text-content-muted focus:outline-none focus:ring-2 ${
                fieldErrors.schoolYear
                  ? 'border-status-danger focus:ring-status-danger/15'
                  : 'border-slate-300 focus:border-primary-hover focus:ring-primary-hover/15'
              }`}
            />
            {fieldErrors.schoolYear && (
              <p className="mt-1 text-xs font-medium text-status-danger">
                {fieldErrors.schoolYear}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Tanggal Penilaian
            </label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => {
                setForm({ ...form, date: e.target.value });
                if (fieldErrors.date) {
                  setFieldErrors((prev) => ({ ...prev, date: undefined }));
                }
              }}
              className={`min-h-[44px] w-full rounded-lg border px-3.5 text-sm text-content-main focus:outline-none focus:ring-2 ${
                fieldErrors.date
                  ? 'border-status-danger focus:ring-status-danger/15'
                  : 'border-slate-300 focus:border-primary-hover focus:ring-primary-hover/15'
              }`}
            />
            {fieldErrors.date && (
              <p className="mt-1 text-xs font-medium text-status-danger">{fieldErrors.date}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Instrumen Penilaian
            </label>
            <select
              value={form.instrumentId}
              onChange={(e) => {
                setForm({ ...form, instrumentId: e.target.value });
                if (fieldErrors.instrumentId) {
                  setFieldErrors((prev) => ({ ...prev, instrumentId: undefined }));
                }
              }}
              className={`min-h-[44px] w-full rounded-lg border bg-surface px-3.5 text-sm text-content-main focus:outline-none focus:ring-2 ${
                fieldErrors.instrumentId
                  ? 'border-status-danger focus:ring-status-danger/15'
                  : 'border-slate-300 focus:border-primary-hover focus:ring-primary-hover/15'
              }`}
            >
              <option value="">Pilih instrumen...</option>
              {instruments.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.status})
                </option>
              ))}
            </select>
            {fieldErrors.instrumentId && (
              <p className="mt-1 text-xs font-medium text-status-danger">
                {fieldErrors.instrumentId}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-surface-border px-4 text-sm font-semibold text-content-main hover:bg-surface-muted disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Buka / Tutup Periode */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        titleId="confirm-period-title"
        className="space-y-4"
      >
        {confirmAction && (
          <>
            <div className="flex items-start gap-3">
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  confirmAction.newStatus === 'open'
                    ? 'bg-green-50 text-status-success'
                    : 'bg-red-50 text-status-danger'
                }`}
              >
                {confirmAction.newStatus === 'open' ? (
                  <PlayCircle className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <div>
                <h2 id="confirm-period-title" className="text-lg font-semibold text-content-main">
                  {confirmAction.newStatus === 'open' ? 'Buka Periode?' : 'Tutup Periode?'}
                </h2>
                <p className="mt-1 text-sm text-content-muted">
                  {confirmAction.newStatus === 'open'
                    ? `Periode ${confirmAction.period.schoolYear} akan dibuka sehingga Kepala Sekolah dapat mengisi dan memfinalisasi penilaian.`
                    : `Periode ${confirmAction.period.schoolYear} akan ditutup dan menolak seluruh perubahan atau pembuatan nilai baru.`}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-surface-border px-4 text-sm font-semibold text-content-main hover:bg-surface-muted"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmChangeStatus}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 text-sm font-semibold text-white transition-colors ${
                  confirmAction.newStatus === 'open'
                    ? 'bg-primary hover:bg-primary-hover'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {confirmAction.newStatus === 'open' ? 'Ya, Buka Periode' : 'Ya, Tutup Periode'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
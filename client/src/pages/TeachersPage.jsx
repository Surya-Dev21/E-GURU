import { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import api from '../lib/api';
import Modal from '../components/Modal';
import AlertDialog from '../components/AlertDialog';

const teacherSchema = z.object({
  name: z.string().trim().min(1, 'Nama lengkap wajib diisi.'),
  employeeNumber: z.string().trim().optional().nullable(),
  subject: z.string().trim().min(1, 'Mata pelajaran wajib diisi.'),
  employmentStatus: z.enum(['Sertifikasi', 'Honorer', 'ASN', 'Non-ASN']),
  isActive: z.boolean(),
});

const EMPLOYMENT_STATUSES = ['Sertifikasi', 'Honorer', 'ASN', 'Non-ASN'];

const INITIAL_FORM = {
  name: '',
  employeeNumber: '',
  subject: '',
  employmentStatus: 'Sertifikasi',
  isActive: true,
};

function TableSkeleton() {
  return (
    <div
      className="animate-pulse rounded-xl border border-surface-border bg-surface p-4 space-y-3"
      aria-busy="true"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-12 w-full rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [toast, setToast] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [employmentFilter, setEmploymentFilter] = useState('all');

  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3000);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/teachers');
      setTeachers(res.data.teachers || []);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Gagal memuat data guru.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setFieldErrors({});
    setModalError('');
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      name: t.name || '',
      employeeNumber: t.employeeNumber || '',
      subject: t.subject || '',
      employmentStatus: t.employmentStatus || 'Sertifikasi',
      isActive: Boolean(t.isActive),
    });
    setFieldErrors({});
    setModalError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    const parsed = teacherSchema.safeParse({
      ...form,
      employeeNumber: form.employeeNumber?.trim() || null,
    });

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
      if (editing) {
        await api.put(`/teachers/${editing.id}`, parsed.data);
        showToast('success', `Data guru "${parsed.data.name}" berhasil diperbarui.`);
      } else {
        await api.post('/teachers', parsed.data);
        showToast('success', `Guru "${parsed.data.name}" berhasil ditambahkan.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setModalError(err.response?.data?.error?.message || 'Gagal menyimpan data guru.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = (t) => {
    setDeleteTarget(t);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/teachers/${deleteTarget.id}`);
      showToast('success', `Guru "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal menghapus guru.';
      showToast('error', msg);
    } finally {
      setDeleting(false);
    }
  };

  const parsedImportPreview = useMemo(() => {
    const lines = importText.trim().split('\n').filter(Boolean);
    return lines
      .map((line) => {
        const [name, employeeNumber, subject, employmentStatus] = line
          .split(',')
          .map((s) => s.trim());
        return {
          name,
          employeeNumber: employeeNumber || null,
          subject,
          employmentStatus:
            EMPLOYMENT_STATUSES.find(
              (s) => s.toLowerCase() === (employmentStatus || '').toLowerCase()
            ) || 'Sertifikasi',
        };
      })
      .filter((t) => t.name && t.subject);
  }, [importText]);

  const handleImport = async () => {
    setError('');
    if (parsedImportPreview.length === 0) {
      setError('Format CSV tidak valid. Gunakan format: Nama, NIP, Mapel, Status per baris.');
      return;
    }

    setImporting(true);
    try {
      const res = await api.post('/teachers/import', { teachers: parsedImportPreview });
      setShowImport(false);
      setImportText('');
      showToast(
        'success',
        res.data.message || `${parsedImportPreview.length} data guru berhasil diimpor.`
      );
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Gagal mengimpor data guru.');
    } finally {
      setImporting(false);
    }
  };

  const stats = useMemo(() => {
    const active = teachers.filter((t) => t.isActive).length;
    return { total: teachers.length, active, inactive: teachers.length - active };
  }, [teachers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && t.isActive) ||
        (statusFilter === 'inactive' && !t.isActive);
      if (!matchesStatus) return false;

      const matchesEmployment =
        employmentFilter === 'all' || t.employmentStatus === employmentFilter;
      if (!matchesEmployment) return false;

      if (!q) return true;
      return (
        t.name?.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q) ||
        (t.employeeNumber || '').toLowerCase().includes(q)
      );
    });
  }, [teachers, search, statusFilter, employmentFilter]);

  const hasActiveFilter = Boolean(search || statusFilter !== 'all' || employmentFilter !== 'all');

  return (
    <div className="space-y-6 font-sans">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed right-4 top-4 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg transition-all ${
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
          <span>{toast.message}</span>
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
          <h1 className="text-2xl font-bold tracking-tight text-content-main">Data Guru</h1>
          <p className="mt-1 text-sm text-content-muted">
            Kelola daftar guru aktif dan nonaktif untuk penilaian kinerja.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowImport((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-4 text-sm font-semibold text-content-main transition-colors duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
          >
            <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
            {showImport ? 'Tutup Impor' : 'Impor CSV'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Guru
          </button>
        </div>
      </header>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-content-muted">Total Guru</p>
            <p className="mt-0.5 text-xl font-bold text-content-main">{stats.total}</p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-content-muted">Guru Aktif</p>
            <p className="mt-0.5 text-xl font-bold text-status-success">{stats.active}</p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-status-success">
            <UserCheck className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-content-muted">Nonaktif</p>
            <p className="mt-0.5 text-xl font-bold text-content-muted">{stats.inactive}</p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-content-muted">
            <UserX className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Alert Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" aria-hidden="true" />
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

      {/* Panel Impor CSV */}
      {showImport && (
        <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-content-main">Impor Guru dari CSV</h2>
              <p className="mt-0.5 text-xs text-content-muted">
                Satu baris satu guru dengan format:{' '}
                <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-content-main">
                  Nama, NIP/NUPTK, Mata Pelajaran, Status
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              aria-label="Tutup panel impor"
              className="rounded-lg p-1.5 text-content-muted hover:bg-surface-muted"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <textarea
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            disabled={importing}
            className="w-full rounded-lg border border-slate-300 bg-surface-bg p-3 font-mono text-xs text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            placeholder={
              'Budi Santoso, 198501012010011001, Matematika, Sertifikasi\nSiti Aminah, , Bahasa Indonesia, Honorer'
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-content-muted">
              {importText.trim() ? (
                <>
                  Terdeteksi{' '}
                  <strong className="text-primary">{parsedImportPreview.length}</strong> baris data
                  valid
                </>
              ) : (
                'Tempel data CSV di atas untuk melihat jumlah baris valid.'
              )}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setImportText('')}
                disabled={importing || !importText}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-surface-border px-4 text-sm font-medium text-content-muted hover:bg-surface-muted disabled:opacity-50"
              >
                Bersihkan
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={importing || parsedImportPreview.length === 0}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60"
              >
                {importing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-4 w-4" aria-hidden="true" />
                )}
                {importing ? 'Mengimpor...' : 'Proses Impor'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Toolbar Pencarian & Filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <div className="relative w-full sm:max-w-xs">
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

          <select
            value={employmentFilter}
            onChange={(e) => setEmploymentFilter(e.target.value)}
            aria-label="Filter status kepegawaian"
            className="min-h-[44px] w-full sm:w-auto rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
          >
            <option value="all">Semua Kepegawaian</option>
            {EMPLOYMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex w-fit rounded-lg border border-surface-border bg-surface p-1">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'active', label: 'Aktif' },
            { id: 'inactive', label: 'Nonaktif' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] rounded-md px-3.5 text-xs font-semibold transition-colors duration-150 ${
                statusFilter === tab.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-content-muted hover:text-content-main'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Konten Data */}
      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-content-muted" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-content-main">
            {teachers.length === 0 ? 'Belum ada data guru' : 'Guru tidak ditemukan'}
          </h3>
          <p className="mt-1 text-sm text-content-muted">
            {teachers.length === 0
              ? 'Tambahkan data guru pertama atau gunakan fitur Impor CSV.'
              : 'Coba ubah kata kunci pencarian atau filter status.'}
          </p>
          {teachers.length === 0 ? (
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Guru
            </button>
          ) : (
            hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setEmploymentFilter('all');
                }}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-surface-border px-4 text-sm font-semibold text-primary hover:bg-surface-muted"
              >
                Reset Filter
              </button>
            )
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
                    <th className="px-5 py-3.5">Nama</th>
                    <th className="px-5 py-3.5">NIP/NUPTK</th>
                    <th className="px-5 py-3.5">Mata Pelajaran</th>
                    <th className="px-5 py-3.5">Kepegawaian</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {filtered.map((t) => (
                    <tr
                      key={t.id}
                      className="transition-colors duration-150 hover:bg-surface-bg/70"
                    >
                      <td className="px-5 py-3.5 font-semibold text-content-main">{t.name}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-content-muted">
                        {t.employeeNumber || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-content-muted">{t.subject}</td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex rounded-md border border-surface-border bg-surface-bg px-2 py-0.5 text-xs font-medium text-content-main">
                          {t.employmentStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            t.isActive
                              ? 'border-green-200 bg-green-50 text-green-700'
                              : 'border-surface-border bg-surface-muted text-content-muted'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              t.isActive ? 'bg-status-success' : 'bg-slate-400'
                            }`}
                          />
                          {t.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-surface-muted hover:text-primary-hover"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(t)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-status-danger transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Daftar Kartu Mobile */}
          <div className="md:hidden space-y-3">
            {filtered.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-surface-border bg-surface p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-content-main">{t.name}</p>
                    <p className="mt-0.5 text-xs text-content-muted">
                      {t.subject} · {t.employmentStatus}
                    </p>
                    {t.employeeNumber && (
                      <p className="mt-0.5 font-mono text-[11px] text-content-muted">
                        NIP/NUPTK: {t.employeeNumber}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      t.isActive
                        ? 'border-green-200 bg-green-50 text-green-700'
                        : 'border-surface-border bg-surface-muted text-content-muted'
                    }`}
                  >
                    {t.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <div className="flex gap-2 border-t border-surface-border pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(t)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-surface-border text-sm font-semibold text-primary hover:bg-surface-muted"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteClick(t)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-200 text-sm font-semibold text-status-danger hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Modal Tambah / Ubah Guru */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Data Guru' : 'Tambah Guru'}
        titleId="teacher-modal-title"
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

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Nama Lengkap
            </label>
            <input
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
              }}
              placeholder="Contoh: Budi Santoso, S.Pd"
              className={`min-h-[44px] w-full rounded-lg border px-3.5 text-sm text-content-main placeholder:text-content-muted focus:outline-none focus:ring-2 ${
                fieldErrors.name
                  ? 'border-status-danger focus:ring-status-danger/15'
                  : 'border-slate-300 focus:border-primary-hover focus:ring-primary-hover/15'
              }`}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs font-medium text-status-danger">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              NIP/NUPTK <span className="font-normal text-content-muted">(opsional)</span>
            </label>
            <input
              value={form.employeeNumber}
              onChange={(e) => setForm({ ...form, employeeNumber: e.target.value })}
              placeholder="Nomor induk pegawai"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Mata Pelajaran
            </label>
            <input
              value={form.subject}
              onChange={(e) => {
                setForm({ ...form, subject: e.target.value });
                if (fieldErrors.subject) setFieldErrors((p) => ({ ...p, subject: undefined }));
              }}
              placeholder="Contoh: Matematika"
              className={`min-h-[44px] w-full rounded-lg border px-3.5 text-sm text-content-main placeholder:text-content-muted focus:outline-none focus:ring-2 ${
                fieldErrors.subject
                  ? 'border-status-danger focus:ring-status-danger/15'
                  : 'border-slate-300 focus:border-primary-hover focus:ring-primary-hover/15'
              }`}
            />
            {fieldErrors.subject && (
              <p className="mt-1 text-xs font-medium text-status-danger">
                {fieldErrors.subject}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Status Kepegawaian
            </label>
            <select
              value={form.employmentStatus}
              onChange={(e) => setForm({ ...form, employmentStatus: e.target.value })}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            >
              {EMPLOYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-surface-border bg-surface-bg px-3.5 text-sm font-medium text-content-main">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-hover"
            />
            Guru Aktif
          </label>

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

      {/* AlertDialog Konfirmasi Hapus Guru */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        variant="danger"
        title="Hapus Guru?"
        message={`Tindakan ini akan menghapus data guru "${deleteTarget?.name}" beserta riwayat terkait secara permanen.`}
        showCancel={true}
        cancelText="Batal"
        confirmText={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
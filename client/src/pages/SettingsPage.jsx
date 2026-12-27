import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Save,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import api from '../lib/api';
import Modal from '../components/Modal';
import AlertDialog from '../components/AlertDialog';

function SettingsSkeleton() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Memuat pengaturan">
      <div className="space-y-2">
        <div className="h-7 w-52 rounded-lg bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
      </div>
      <div className="h-80 rounded-xl border border-surface-border bg-surface p-6" />
      <div className="h-64 rounded-xl border border-surface-border bg-surface p-6" />
    </div>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    school_name: '',
    school_address: '',
    city: '',
    principal_name: '',
    principal_nip: '',
    supervisor_name: '',
    chairman_name: '',
  });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [savingUser, setSavingUser] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [userFormError, setUserFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [userForm, setUserForm] = useState({
    name: '',
    username: '',
    password: '',
    isAdmin: true,
    isPrincipal: false,
    isActive: true,
  });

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
      const [sRes, uRes] = await Promise.all([api.get('/settings'), api.get('/users')]);
      setSettings((prev) => ({ ...prev, ...(sRes.data.settings || {}) }));
      setUsers(uRes.data.users || []);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Gagal memuat pengaturan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setError('');
    setSavingSettings(true);
    try {
      await api.put('/settings', { settings });
      showToast('success', 'Pengaturan sekolah berhasil disimpan.');
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal menyimpan pengaturan.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setSavingSettings(false);
    }
  };

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      name: '',
      username: '',
      password: '',
      isAdmin: true,
      isPrincipal: false,
      isActive: true,
    });
    setShowPassword(false);
    setUserFormError('');
    setModalOpen(true);
  };

  const openEditUser = (u) => {
    setEditingUser(u);
    setUserForm({
      name: u.name,
      username: u.username,
      password: '',
      isAdmin: Boolean(u.isAdmin),
      isPrincipal: Boolean(u.isPrincipal),
      isActive: Boolean(u.isActive),
    });
    setShowPassword(false);
    setUserFormError('');
    setModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setUserFormError('');

    if (!userForm.name.trim() || !userForm.username.trim()) {
      setUserFormError('Nama dan username wajib diisi.');
      return;
    }
    if (!editingUser && !userForm.password.trim()) {
      setUserFormError('Password wajib diisi untuk akun baru.');
      return;
    }
    if (!userForm.isAdmin && !userForm.isPrincipal) {
      setUserFormError('Pilih minimal satu peran (Admin atau Kepala Sekolah).');
      return;
    }

    setSavingUser(true);
    try {
      if (editingUser) {
        const payload = {
          ...userForm,
          name: userForm.name.trim(),
          username: userForm.username.trim(),
        };
        if (!payload.password) delete payload.password;
        await api.put(`/users/${editingUser.id}`, payload);
        showToast('success', `Akun "${payload.name}" berhasil diperbarui.`);
      } else {
        await api.post('/users', {
          ...userForm,
          name: userForm.name.trim(),
          username: userForm.username.trim(),
        });
        showToast('success', `Akun "${userForm.name.trim()}" berhasil ditambahkan.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setUserFormError(err.response?.data?.error?.message || 'Gagal menyimpan akun pengguna.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      showToast('success', `Akun "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal menghapus akun pengguna.';
      showToast('error', msg);
    }
  };

  if (loading) return <SettingsSkeleton />;

  return (
    <div className="space-y-8 font-sans">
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
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-content-main">
          Pengaturan & Akun
        </h1>
        <p className="mt-1 text-sm text-content-muted">
          Kelola identitas sekolah, dan akun pengguna aplikasi.
        </p>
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

      {/* Form Identitas Sekolah & Penanda Tangan */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 border-b border-surface-border pb-3.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-content-main">
              Identitas Sekolah & Penanda Tangan
            </h2>
            <p className="text-xs text-content-muted">
              Data ini otomatis digunakan pada kop dan kolom tanda tangan laporan DOCX.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Nama Sekolah
            </label>
            <input
              value={settings.school_name || ''}
              onChange={(e) => setSettings({ ...settings, school_name: e.target.value })}
              placeholder="Contoh: SMK Pembangunan Bandung Barat"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">Kota/Kabupaten</label>
            <input
              value={settings.city || ''}
              onChange={(e) => setSettings({ ...settings, city: e.target.value })}
              placeholder="Contoh: Bandung Barat"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Alamat Sekolah
            </label>
            <input
              value={settings.school_address || ''}
              onChange={(e) => setSettings({ ...settings, school_address: e.target.value })}
              placeholder="Jalan, nomor, kecamatan, kode pos..."
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Nama Kepala Sekolah
            </label>
            <input
              value={settings.principal_name || ''}
              onChange={(e) => setSettings({ ...settings, principal_name: e.target.value })}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              NUPTK Kepala Sekolah
            </label>
            <input
              value={settings.principal_nip || ''}
              onChange={(e) => setSettings({ ...settings, principal_nip: e.target.value })}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 font-mono text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Nama Pembina Yayasan
            </label>
            <input
              value={settings.supervisor_name || ''}
              onChange={(e) => setSettings({ ...settings, supervisor_name: e.target.value })}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-content-main">
              Nama Ketua Yayasan
            </label>
            <input
              value={settings.chairman_name || ''}
              onChange={(e) => setSettings({ ...settings, chairman_name: e.target.value })}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60"
          >
            {savingSettings ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {savingSettings ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>

      {/* Manajemen Akun Pengguna */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-content-main">Akun Pengguna</h2>
              <p className="text-xs text-content-muted">{users.length} akun terdaftar</p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateUser}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Tambah Akun
          </button>
        </div>

        {/* Tabel Desktop */}
        <div className="hidden md:block overflow-hidden rounded-xl border border-surface-border bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-surface-border bg-surface-bg text-xs font-semibold uppercase tracking-wide text-content-muted">
                <tr>
                  <th className="px-5 py-3.5">Nama</th>
                  <th className="px-5 py-3.5">Username</th>
                  <th className="px-5 py-3.5">Peran</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-bg/70">
                    <td className="px-5 py-3.5 font-semibold text-content-main">{u.name}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-content-muted">
                      {u.username}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {u.isAdmin && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-primary">
                            <Shield className="h-3 w-3" aria-hidden="true" />
                            Admin
                          </span>
                        )}
                        {u.isPrincipal && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            <UserCheck className="h-3 w-3" aria-hidden="true" />
                            Kepala Sekolah
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          u.isActive
                            ? 'border-green-200 bg-green-50 text-green-700'
                            : 'border-surface-border bg-surface-muted text-content-muted'
                        }`}
                      >
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-surface-border px-3 text-xs font-semibold text-primary transition-colors hover:bg-surface-muted"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(u)}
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

        {/* Kartu Mobile */}
        <div className="md:hidden space-y-3">
          {users.map((u) => (
            <div
              key={u.id}
              className="rounded-xl border border-surface-border bg-surface p-4 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-content-main">{u.name}</p>
                  <p className="font-mono text-xs text-content-muted">@{u.username}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    u.isActive
                      ? 'border-green-200 bg-green-50 text-green-700'
                      : 'border-surface-border bg-surface-muted text-content-muted'
                  }`}
                >
                  {u.isActive ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {u.isAdmin && (
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      Admin
                    </span>
                  )}
                  {u.isPrincipal && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      Kepala Sekolah
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditUser(u)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-surface-border px-3.5 text-xs font-semibold text-primary hover:bg-surface-muted"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(u)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 px-3.5 text-xs font-semibold text-status-danger hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Modal Tambah / Ubah Akun */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? 'Ubah Akun Pengguna' : 'Tambah Akun Baru'}
        titleId="user-modal-title"
        closeDisabled={savingUser}
      >
            {userFormError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" aria-hidden="true" />
                <span>{userFormError}</span>
              </div>
            )}

            <form onSubmit={handleSaveUser} noValidate className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-content-main">
                  Nama Lengkap
                </label>
                <input
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-content-main">
                  Username
                </label>
                <input
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-content-main">
                  Password{' '}
                  {editingUser && (
                    <span className="font-normal text-content-muted">
                      (kosongkan jika tidak diubah)
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface pl-3.5 pr-11 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-content-muted hover:bg-surface-muted"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-bg p-3.5 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-content-muted">
                  Peran & Status
                </p>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-content-main">
                    <input
                      type="checkbox"
                      checked={userForm.isAdmin}
                      onChange={(e) => setUserForm({ ...userForm, isAdmin: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-hover"
                    />
                    Admin
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-content-main">
                    <input
                      type="checkbox"
                      checked={userForm.isPrincipal}
                      onChange={(e) => setUserForm({ ...userForm, isPrincipal: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-hover"
                    />
                    Kepala Sekolah
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-content-main">
                    <input
                      type="checkbox"
                      checked={userForm.isActive}
                      onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-hover"
                    />
                    Aktif
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={savingUser}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-surface-border px-4 text-sm font-semibold text-content-main hover:bg-surface-muted disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingUser && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {savingUser ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
      </Modal>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        variant="danger"
        title="Hapus Akun Pengguna?"
        message={`Tindakan ini akan menghapus akun "${deleteTarget?.name}" secara permanen.`}
        showCancel={true}
        cancelText="Batal"
        confirmText="Ya, Hapus"
        onConfirm={handleDeleteUser}
      />
    </div>
  );
}
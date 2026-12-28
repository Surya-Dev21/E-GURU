import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  Info,
  Layers,
  Loader2,
  Plus,
  Save,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import api from '../lib/api';
import AlertDialog from '../components/AlertDialog';

const emptyAspect = () => ({
  name: '',
  weight: 0,
  indicators: [{ name: '', rubric: { 1: '', 2: '', 3: '', 4: '' } }],
});

const RUBRIC_LABELS = {
  1: { label: 'Skor 1 · Kurang', border: 'border-red-200 focus:border-status-danger focus:ring-status-danger/15' },
  2: { label: 'Skor 2 · Cukup', border: 'border-amber-200 focus:border-status-warning focus:ring-status-warning/15' },
  3: { label: 'Skor 3 · Baik', border: 'border-blue-200 focus:border-primary-hover focus:ring-primary-hover/15' },
  4: { label: 'Skor 4 · Sangat Baik', border: 'border-green-200 focus:border-status-success focus:ring-status-success/15' },
};

const STATUS_BADGE = {
  active: 'border-green-200 bg-green-50 text-green-700',
  draft: 'border-amber-200 bg-amber-50 text-amber-800',
  archived: 'border-surface-border bg-surface-muted text-content-muted',
};

function InstrumentsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse pb-24" aria-busy="true" aria-label="Memuat instrumen">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-lg bg-slate-200" />
          <div className="h-4 w-72 max-w-full rounded bg-slate-200" />
        </div>
        <div className="h-11 w-40 rounded-lg bg-slate-200" />
      </div>
      <div className="h-24 rounded-xl bg-slate-200" />
      <div className="h-44 rounded-xl bg-slate-200" />
      <div className="h-64 rounded-xl bg-slate-200" />
    </div>
  );
}

export default function InstrumentsPage() {
  const [instruments, setInstruments] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    predicateThresholds: { sangatBaik: 87.5, baik: 62.5, cukup: 37.5 },
    aspects: [],
  });
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [expandedAspects, setExpandedAspects] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [saving, setSaving] = useState(false);
  const [statusAction, setStatusAction] = useState(null); // { type, instrument }
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  }, []);

  const buildFormFromInstrument = (inst) => ({
    name: inst.name,
    predicateThresholds: inst.predicateThresholds || {
      sangatBaik: 87.5,
      baik: 62.5,
      cukup: 37.5,
    },
    aspects: (inst.aspects || []).map((a) => ({
      id: a.id,
      name: a.name,
      weight: a.weight,
      sortOrder: a.sortOrder,
      indicators: (a.indicators || []).map((ind) => ({
        id: ind.id,
        name: ind.name,
        rubric: typeof ind.rubric === 'string' ? JSON.parse(ind.rubric) : ind.rubric,
        sortOrder: ind.sortOrder,
      })),
    })),
  });

  const selectInstrument = useCallback((inst) => {
    const nextForm = buildFormFromInstrument(inst);
    setSelectedId(inst.id);
    setForm(nextForm);
    setInitialSnapshot(JSON.stringify(nextForm));
    // Buka aspek pertama secara default agar rapi
    const initialExpanded = {};
    nextForm.aspects.forEach((_, idx) => {
      initialExpanded[idx] = idx === 0;
    });
    setExpandedAspects(initialExpanded);
    setError('');
  }, []);

  const load = useCallback(
    (selectId = null) => {
      setLoading(true);
      api
        .get('/instruments')
        .then((res) => {
          const list = res.data.instruments || [];
          setInstruments(list);
          const target =
            (selectId ? list.find((i) => i.id === selectId) : list.find((i) => i.status === 'active')) ||
            list[0];
          if (target) selectInstrument(target);
        })
        .catch((err) => setError(err.response?.data?.error?.message || 'Gagal memuat instrumen.'))
        .finally(() => setLoading(false));
    },
    [selectInstrument]
  );

  useEffect(() => {
    load();
  }, [load]);

  const isDirty = useMemo(() => {
    if (!initialSnapshot) return false;
    return JSON.stringify(form) !== initialSnapshot;
  }, [form, initialSnapshot]);

  const selectedInstrument = useMemo(
    () => instruments.find((i) => i.id === selectedId) || null,
    [instruments, selectedId]
  );

  const totalWeight = useMemo(
    () => form.aspects.reduce((sum, a) => sum + Number(a.weight || 0), 0),
    [form.aspects]
  );

  const totalIndicators = useMemo(
    () => form.aspects.reduce((sum, a) => sum + a.indicators.length, 0),
    [form.aspects]
  );

  const thresholdWarning = useMemo(() => {
    const sb = Number(form.predicateThresholds.sangatBaik);
    const b = Number(form.predicateThresholds.baik);
    const c = Number(form.predicateThresholds.cukup);
    if (sb <= b || b <= c) {
      return 'Urutan batas predikat harus menurun: Sangat Baik > Baik > Cukup.';
    }
    return '';
  }, [form.predicateThresholds]);

  const toggleAspect = (idx) => {
    setExpandedAspects((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const setAllAspectsExpanded = (expand) => {
    const next = {};
    form.aspects.forEach((_, idx) => {
      next[idx] = expand;
    });
    setExpandedAspects(next);
  };

  const updateAspect = (idx, field, value) => {
    setForm((prev) => {
      const aspects = [...prev.aspects];
      aspects[idx] = { ...aspects[idx], [field]: value };
      return { ...prev, aspects };
    });
  };

  const addAspect = () => {
    const newIdx = form.aspects.length;
    setForm((prev) => ({ ...prev, aspects: [...prev.aspects, emptyAspect()] }));
    setExpandedAspects((prev) => ({ ...prev, [newIdx]: true }));
  };

  const removeAspect = (idx) => {
    setForm((prev) => ({ ...prev, aspects: prev.aspects.filter((_, i) => i !== idx) }));
  };

  const updateIndicator = (aspIdx, indIdx, field, value) => {
    setForm((prev) => {
      const aspects = [...prev.aspects];
      const indicators = [...aspects[aspIdx].indicators];
      indicators[indIdx] = { ...indicators[indIdx], [field]: value };
      aspects[aspIdx] = { ...aspects[aspIdx], indicators };
      return { ...prev, aspects };
    });
  };

  const updateRubric = (aspIdx, indIdx, score, value) => {
    setForm((prev) => {
      const aspects = [...prev.aspects];
      const indicators = [...aspects[aspIdx].indicators];
      indicators[indIdx] = {
        ...indicators[indIdx],
        rubric: { ...indicators[indIdx].rubric, [score]: value },
      };
      aspects[aspIdx] = { ...aspects[aspIdx], indicators };
      return { ...prev, aspects };
    });
  };

  const addIndicator = (aspIdx) => {
    setForm((prev) => {
      const aspects = [...prev.aspects];
      aspects[aspIdx] = {
        ...aspects[aspIdx],
        indicators: [
          ...aspects[aspIdx].indicators,
          { name: '', rubric: { 1: '', 2: '', 3: '', 4: '' } },
        ],
      };
      return { ...prev, aspects };
    });
    setExpandedAspects((prev) => ({ ...prev, [aspIdx]: true }));
  };

  const duplicateIndicator = (aspIdx, indIdx) => {
    setForm((prev) => {
      const aspects = [...prev.aspects];
      const source = aspects[aspIdx].indicators[indIdx];
      const copy = {
        name: `${source.name} (Salinan)`,
        rubric: { ...source.rubric },
      };
      const indicators = [...aspects[aspIdx].indicators];
      indicators.splice(indIdx + 1, 0, copy);
      aspects[aspIdx] = { ...aspects[aspIdx], indicators };
      return { ...prev, aspects };
    });
  };

  const removeIndicator = (aspIdx, indIdx) => {
    setForm((prev) => {
      const aspects = [...prev.aspects];
      aspects[aspIdx] = {
        ...aspects[aspIdx],
        indicators: aspects[aspIdx].indicators.filter((_, i) => i !== indIdx),
      };
      return { ...prev, aspects };
    });
  };

  const handleSave = async () => {
    setError('');
    if (!form.name.trim()) {
      setError('Nama instrumen wajib diisi.');
      return;
    }
    if (thresholdWarning) {
      setError(thresholdWarning);
      return;
    }
    if (totalWeight !== 100) {
      setError(`Total bobot aspek harus tepat 100%. Saat ini: ${totalWeight}%`);
      return;
    }
    await performSave();
  };

  const performSave = async () => {
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        predicateThresholds: {
          sangatBaik: Number(form.predicateThresholds.sangatBaik),
          baik: Number(form.predicateThresholds.baik),
          cukup: Number(form.predicateThresholds.cukup),
        },
        aspects: form.aspects.map((a, idx) => ({
          id: a.id,
          name: a.name,
          weight: Number(a.weight),
          sortOrder: idx + 1,
          indicators: a.indicators.map((ind, indIdx) => ({
            id: ind.id,
            name: ind.name,
            rubric: ind.rubric,
            sortOrder: indIdx + 1,
          })),
        })),
      };

      if (selectedId) {
        await api.put(`/instruments/${selectedId}`, payload);
        showToast('success', 'Instrumen berhasil diperbarui.');
        load(selectedId);
      } else {
        const res = await api.post('/instruments', payload);
        showToast('success', 'Instrumen baru berhasil dibuat (Draf). Aktifkan bila siap dipakai.');
        load(res.data.instrument?.id);
      }
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal menyimpan instrumen.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async () => {
    if (!statusAction) return;
    const { type, instrument } = statusAction;
    setStatusSubmitting(true);
    try {
      if (type === 'delete') {
        const res = await api.delete(`/instruments/${instrument.id}`);
        showToast('success', res.data.message || 'Instrumen draf berhasil dihapus.');
        setSelectedId(null);
        setStatusAction(null);
        load();
      } else {
        const status = type === 'activate' ? 'active' : 'archived';
        const res = await api.patch(`/instruments/${instrument.id}/status`, { status });
        showToast('success', res.data.message || 'Status instrumen berhasil diubah.');
        setStatusAction(null);
        load(res.data.instrument?.id || instrument.id);
      }
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal memperbarui status instrumen.';
      setError(msg);
      showToast('error', msg);
      setStatusAction(null);
    } finally {
      setStatusSubmitting(false);
    }
  };

  const handleNewInstrument = () => {
    const newForm = {
      name: 'Instrumen Baru',
      predicateThresholds: { sangatBaik: 87.5, baik: 62.5, cukup: 37.5 },
      aspects: [emptyAspect()],
    };
    setSelectedId(null);
    setForm(newForm);
    setInitialSnapshot('');
    setExpandedAspects({ 0: true });
    setError('');
  };

  if (loading) return <InstrumentsSkeleton />;

  const weightPercentClamped = Math.min(100, Math.max(0, totalWeight));
  const weightBarColor =
    totalWeight === 100
      ? 'bg-status-success'
      : totalWeight > 100
      ? 'bg-status-danger'
      : 'bg-status-warning';

  const allExpanded =
    form.aspects.length > 0 && form.aspects.every((_, idx) => Boolean(expandedAspects[idx]));

  return (
    <div className="space-y-6 pb-28 font-sans">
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
            Instrumen Penilaian
          </h1>
          <p className="mt-1 text-sm text-content-muted">
            Kelola aspek, bobot (total 100%), batas predikat, dan rubrik indikator skor 1–4.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNewInstrument}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-4 text-sm font-semibold text-primary shadow-sm transition-colors duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Instrumen Baru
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

      {/* Pemilih Instrumen */}
      <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 max-w-lg">
            <label
              htmlFor="select-instrument"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-content-main"
            >
              <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
              Pilih Instrumen
            </label>
            <select
              id="select-instrument"
              value={selectedId || ''}
              onChange={(e) => {
                const found = instruments.find((i) => i.id === Number(e.target.value));
                if (found) selectInstrument(found);
              }}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            >
              {!selectedId && <option value="">— Mode Buat Instrumen Baru —</option>}
              {instruments.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} — {i.status}
                </option>
              ))}
            </select>
          </div>

          {selectedInstrument ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${
                  STATUS_BADGE[selectedInstrument.status] || STATUS_BADGE.archived
                }`}
              >
                {selectedInstrument.status}
              </span>
              {selectedInstrument._count?.periods > 0 && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-content-muted">
                  Dipakai {selectedInstrument._count.periods} periode
                </span>
              )}

              {selectedInstrument.status !== 'active' && (
                <button
                  type="button"
                  onClick={() => setStatusAction({ type: 'activate', instrument: selectedInstrument })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-status-success px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Aktifkan
                </button>
              )}
              {selectedInstrument.status !== 'archived' && (
                <button
                  type="button"
                  onClick={() => setStatusAction({ type: 'archive', instrument: selectedInstrument })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-surface-border px-3.5 text-xs font-semibold text-content-main transition-colors hover:bg-surface-muted"
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  Arsipkan
                </button>
              )}
              {selectedInstrument.status === 'draft' && (selectedInstrument._count?.periods || 0) === 0 && (
                <button
                  type="button"
                  onClick={() => setStatusAction({ type: 'delete', instrument: selectedInstrument })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 px-3.5 text-xs font-semibold text-status-danger transition-colors hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Hapus Draf
                </button>
              )}
            </div>
          ) : (
            <span className="inline-flex w-fit rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">
              Draf Baru
            </span>
          )}
        </div>

        {selectedInstrument && (selectedInstrument._count?.periods || 0) > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <span>
              Instrumen ini sudah dipakai di <strong>{selectedInstrument._count.periods}</strong> periode.
              Perubahan akan langsung diterapkan pada instrumen ini. Laporan penilaian final yang sudah ada tetap memakai data snapshot.
            </span>
          </div>
        )}
      </section>

      {/* Identitas Instrumen & Batas Predikat */}
      <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-surface-border pb-3">
          <Sliders className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-content-main">
            Identitas & Batas Predikat
          </h2>
        </div>

        <div>
          <label
            htmlFor="instrument-name"
            className="mb-1.5 block text-sm font-semibold text-content-main"
          >
            Nama Instrumen
          </label>
          <input
            id="instrument-name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Contoh: Instrumen Penilaian Kinerja Guru"
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-green-200 bg-green-50/40 p-3">
            <label className="mb-1 block text-xs font-semibold text-green-800">
              Batas Sangat Baik (≥)
            </label>
            <input
              type="number"
              step="0.01"
              value={form.predicateThresholds.sangatBaik}
              onChange={(e) =>
                setForm({
                  ...form,
                  predicateThresholds: { ...form.predicateThresholds, sangatBaik: e.target.value },
                })
              }
              className="min-h-[40px] w-full rounded-lg border border-green-200 bg-surface px-3 text-sm font-semibold text-content-main focus:border-status-success focus:outline-none focus:ring-2 focus:ring-status-success/15"
            />
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3">
            <label className="mb-1 block text-xs font-semibold text-blue-800">
              Batas Baik (≥)
            </label>
            <input
              type="number"
              step="0.01"
              value={form.predicateThresholds.baik}
              onChange={(e) =>
                setForm({
                  ...form,
                  predicateThresholds: { ...form.predicateThresholds, baik: e.target.value },
                })
              }
              className="min-h-[40px] w-full rounded-lg border border-blue-200 bg-surface px-3 text-sm font-semibold text-content-main focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
            />
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
            <label className="mb-1 block text-xs font-semibold text-amber-800">
              Batas Cukup (≥)
            </label>
            <input
              type="number"
              step="0.01"
              value={form.predicateThresholds.cukup}
              onChange={(e) =>
                setForm({
                  ...form,
                  predicateThresholds: { ...form.predicateThresholds, cukup: e.target.value },
                })
              }
              className="min-h-[40px] w-full rounded-lg border border-amber-200 bg-surface px-3 text-sm font-semibold text-content-main focus:border-status-warning focus:outline-none focus:ring-2 focus:ring-status-warning/15"
            />
          </div>
        </div>

        {thresholdWarning && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-status-danger">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {thresholdWarning}
          </p>
        )}
      </section>

      {/* Header Aspek & Progress Bobot */}
      <section className="rounded-xl border border-surface-border bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-content-main">Aspek dan Indikator</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {form.aspects.length > 0 && (
              <button
                type="button"
                onClick={() => setAllAspectsExpanded(!allExpanded)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-surface-border px-2.5 text-xs font-semibold text-content-muted transition-colors hover:bg-surface-muted hover:text-content-main"
              >
                {allExpanded ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Tutup Semua
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    Buka Semua
                  </>
                )}
              </button>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                totalWeight === 100
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : totalWeight > 100
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {totalWeight === 100 ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Total Bobot: {totalWeight}% {totalWeight === 100 ? '(Pas)' : '(Harus 100%)'}
            </span>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className={`h-full rounded-full transition-all duration-300 ${weightBarColor}`}
            style={{ width: `${weightPercentClamped}%` }}
            role="progressbar"
            aria-valuenow={totalWeight}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
      </section>

      {/* Daftar Kartu Aspek (Accordion) */}
      <div className="space-y-4">
        {form.aspects.map((aspect, aspIdx) => {
          const isOpen = Boolean(expandedAspects[aspIdx]);

          return (
            <section
              key={aspIdx}
              className="overflow-hidden rounded-xl border border-surface-border bg-surface shadow-sm"
            >
              {/* Header Accordion */}
              <div className="flex items-center justify-between gap-3 bg-surface-bg/70 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => toggleAspect(aspIdx)}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-white">
                    {aspIdx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-content-main">
                      {aspect.name || `Aspek ${aspIdx + 1} (Belum diberi nama)`}
                    </p>
                    <p className="text-xs text-content-muted">
                      Bobot <strong className="text-primary">{aspect.weight || 0}%</strong> ·{' '}
                      {aspect.indicators.length} indikator
                    </p>
                  </div>
                  <span className="rounded-md p-1 text-content-muted">
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                </button>
              </div>

              {/* Body Accordion */}
              {isOpen && (
                <div className="space-y-5 border-t border-surface-border p-5 sm:p-6">
                  <div className="flex flex-col gap-3 border-b border-surface-border pb-4 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-content-muted">
                        Nama Aspek
                      </label>
                      <input
                        value={aspect.name}
                        onChange={(e) => updateAspect(aspIdx, 'name', e.target.value)}
                        placeholder="Contoh: Kompetensi Pedagogik"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm font-medium text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
                      />
                    </div>
                    <div className="w-full sm:w-32">
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-content-muted">
                        Bobot (%)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={aspect.weight}
                        onChange={(e) => updateAspect(aspIdx, 'weight', Number(e.target.value))}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-surface px-3.5 text-sm font-bold text-primary focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAspect(aspIdx)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3.5 text-xs font-semibold text-status-danger transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Hapus Aspek
                    </button>
                  </div>

                  {/* Indikator */}
                  <div className="space-y-4 pl-0 sm:border-l-2 sm:border-surface-border sm:pl-5">
                    {aspect.indicators.map((ind, indIdx) => (
                      <div
                        key={indIdx}
                        className="rounded-lg border border-surface-border bg-surface-bg p-4 space-y-3"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <span className="shrink-0 text-xs font-bold text-primary">
                            {aspIdx + 1}.{indIdx + 1}
                          </span>
                          <input
                            value={ind.name}
                            onChange={(e) => updateIndicator(aspIdx, indIdx, 'name', e.target.value)}
                            placeholder={`Nama indikator ${indIdx + 1}`}
                            className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-surface px-3 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15"
                          />
                          <div className="flex items-center gap-1 self-end sm:self-auto">
                            <button
                              type="button"
                              onClick={() => duplicateIndicator(aspIdx, indIdx)}
                              title="Duplikat indikator"
                              aria-label={`Duplikat indikator ${indIdx + 1}`}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-surface-border bg-surface px-2.5 text-xs font-semibold text-content-muted hover:bg-surface-muted hover:text-content-main"
                            >
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="sm:hidden">Salin</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeIndicator(aspIdx, indIdx)}
                              aria-label={`Hapus indikator ${indIdx + 1}`}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-status-danger hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {[1, 2, 3, 4].map((score) => (
                            <div key={score}>
                              <label className="mb-1 block text-[11px] font-semibold text-content-muted">
                                {RUBRIC_LABELS[score].label}
                              </label>
                              <input
                                value={ind.rubric?.[score] || ''}
                                onChange={(e) => updateRubric(aspIdx, indIdx, score, e.target.value)}
                                placeholder={`Deskripsi rubrik skor ${score}...`}
                                className={`min-h-[38px] w-full rounded-lg border bg-surface px-3 text-xs text-content-main placeholder:text-content-muted focus:outline-none focus:ring-2 ${RUBRIC_LABELS[score].border}`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => addIndicator(aspIdx)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primary transition-colors hover:bg-surface-muted hover:text-primary-hover"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Tambah Indikator
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}

        <button
          type="button"
          onClick={addAspect}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-surface-border bg-surface text-sm font-semibold text-primary transition-colors hover:border-primary/40 hover:bg-surface-muted"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Aspek Penilaian
        </button>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-surface-border bg-surface/95 px-4 py-3 backdrop-blur-sm shadow-lg md:left-64">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm">
            <span className="text-content-muted">
              <strong className="text-content-main">{form.aspects.length}</strong> aspek ·{' '}
              <strong className="text-content-main">{totalIndicators}</strong> indikator
            </span>
            <span
              className={`font-bold ${
                totalWeight === 100 ? 'text-status-success' : 'text-status-danger'
              }`}
            >
              Total bobot: {totalWeight}%
            </span>
            {isDirty && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
                Belum disimpan
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={saving || totalWeight !== 100 || Boolean(thresholdWarning)}
            onClick={handleSave}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {saving ? 'Menyimpan...' : 'Simpan Instrumen'}
          </button>
        </div>
      </div>

      {/* Dialog Konfirmasi */}
      <AlertDialog
        open={!!statusAction}
        onClose={() => !statusSubmitting && setStatusAction(null)}
        title={
          statusAction?.type === 'activate'
            ? 'Aktifkan Instrumen'
            : statusAction?.type === 'archive'
            ? 'Arsipkan Instrumen'
            : 'Hapus Instrumen Draf'
        }
        message={
          statusAction?.type === 'activate'
            ? `Aktifkan "${statusAction.instrument?.name}"? Instrumen aktif lain akan otomatis diarsipkan. Periode yang sudah berjalan tetap memakai instrumen lamanya.`
            : statusAction?.type === 'archive'
            ? `Arsipkan "${statusAction.instrument?.name}"? Instrumen arsip tidak bisa dipilih untuk periode baru, tetapi data periode lama tetap aman.`
            : `Hapus draf "${statusAction?.instrument?.name}"? Tindakan ini tidak dapat dibatalkan.`
        }
        variant={statusAction?.type === 'delete' ? 'danger' : 'info'}
        confirmText={
          statusSubmitting
            ? 'Memproses...'
            : statusAction?.type === 'activate'
            ? 'Aktifkan'
            : statusAction?.type === 'archive'
            ? 'Arsipkan'
            : 'Hapus'
        }
        cancelText="Batal"
        showCancel
        onConfirm={handleStatusAction}
      />
    </div>
  );
}
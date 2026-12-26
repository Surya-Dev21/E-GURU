import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Lock,
  Save,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import api from '../lib/api';

const SCORE_OPTIONS = [
  {
    value: 1,
    shortLabel: 'Kurang',
    activeClass: 'border-status-danger bg-status-danger text-white ring-status-danger/20',
    rubricHighlight: 'bg-red-50 text-red-800 border-red-200',
  },
  {
    value: 2,
    shortLabel: 'Cukup',
    activeClass: 'border-status-warning bg-status-warning text-white ring-status-warning/20',
    rubricHighlight: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    value: 3,
    shortLabel: 'Baik',
    activeClass: 'border-primary-hover bg-primary-hover text-white ring-primary-hover/20',
    rubricHighlight: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  {
    value: 4,
    shortLabel: 'Sangat Baik',
    activeClass: 'border-status-success bg-status-success text-white ring-status-success/20',
    rubricHighlight: 'bg-green-50 text-green-800 border-green-200',
  },
];

const PREDICATE_BADGE = {
  'Sangat Baik': 'border-green-200 bg-green-50 text-green-700',
  Baik: 'border-blue-200 bg-blue-50 text-blue-700',
  Cukup: 'border-amber-200 bg-amber-50 text-amber-700',
  Kurang: 'border-red-200 bg-red-50 text-red-700',
};

function FormSkeleton() {
  return (
    <div className="space-y-6 animate-pulse pb-28" aria-busy="true" aria-label="Memuat form penilaian">
      <div className="space-y-2">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="h-7 w-64 rounded-lg bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 w-36 shrink-0 rounded-lg bg-slate-200" />
        ))}
      </div>
      {[1, 2].map((i) => (
        <div key={i} className="rounded-xl border border-surface-border bg-surface p-6 space-y-5">
          <div className="h-5 w-52 rounded bg-slate-200" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((j) => (
              <div key={j} className="h-12 rounded-lg bg-slate-100" />
            ))}
          </div>
          <div className="h-20 w-full rounded-lg bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export default function AssessmentFormPage() {
  const { teacherId } = useParams();
  const [searchParams] = useSearchParams();
  const periodId = searchParams.get('periodId');
  const navigate = useNavigate();

  const [period, setPeriod] = useState(null);
  const [teacher, setTeacher] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [scores, setScores] = useState({});
  const [aspectNotes, setAspectNotes] = useState({});
  const [notes, setNotes] = useState('');
  const [recommendation, setRecommendation] = useState('');

  const [activeAspectId, setActiveAspectId] = useState('all'); // 'all' | aspect.id
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);

  const hasUnsavedRef = useRef(false);
  useEffect(() => {
    hasUnsavedRef.current = dirty;
  }, [dirty]);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (hasUnsavedRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const [periodsRes, teachersRes, assessRes] = await Promise.all([
          api.get('/periods'),
          api.get('/teachers'),
          api.get('/assessments', { params: { periodId, teacherId } }),
        ]);

        const p = (periodsRes.data.periods || []).find((item) => String(item.id) === String(periodId));
        const t = (teachersRes.data.teachers || []).find((item) => String(item.id) === String(teacherId));

        if (!p) {
          setError('Periode tidak ditemukan.');
          setLoading(false);
          return;
        }

        const instRes = await api.get('/instruments');
        const inst = (instRes.data.instruments || []).find((i) => i.id === p.instrumentId);

        setPeriod({ ...p, instrument: inst });
        setTeacher(t);

        const existing = (assessRes.data.assessments || [])[0];
        if (existing) {
          const detailRes = await api.get(`/assessments/${existing.id}`);
          const full = detailRes.data.assessment;
          setAssessment(full);

          const scoreMap = {};
          (full.scores || []).forEach((s) => {
            scoreMap[s.indicatorId] = s.score;
          });
          setScores(scoreMap);

          const noteMap = {};
          (full.aspectNotes || []).forEach((n) => {
            noteMap[n.aspectId] = n.note || '';
          });
          setAspectNotes(noteMap);

          setNotes(full.notes || '');
          setRecommendation(full.recommendation || '');
        }
      } catch (err) {
        setError(err.response?.data?.error?.message || 'Gagal memuat data penilaian.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [periodId, teacherId]);

  const indicators = useMemo(() => {
    if (!period?.instrument?.aspects) return [];
    const list = [];
    period.instrument.aspects.forEach((asp) => {
      asp.indicators.forEach((ind) => list.push(ind));
    });
    return list;
  }, [period]);

  const filledCount = useMemo(() => {
    return indicators.filter((ind) => {
      const val = scores[ind.id];
      return val >= 1 && val <= 4;
    }).length;
  }, [indicators, scores]);

  const progressPercent =
    indicators.length > 0 ? Math.round((filledCount / indicators.length) * 100) : 0;

  const aspectProgress = useMemo(() => {
    const map = {};
    (period?.instrument?.aspects || []).forEach((asp) => {
      const total = asp.indicators.length;
      const done = asp.indicators.filter((ind) => scores[ind.id] >= 1 && scores[ind.id] <= 4).length;
      map[asp.id] = { done, total, complete: total > 0 && done === total };
    });
    return map;
  }, [period, scores]);

  const previewScore = useMemo(() => {
    if (!period?.instrument?.aspects || indicators.length === 0) return null;
    let totalWeighted = 0;
    period.instrument.aspects.forEach((asp) => {
      const inds = asp.indicators;
      const total = inds.reduce((sum, ind) => sum + (Number(scores[ind.id]) || 0), 0);
      const max = inds.length * 4;
      const aspectScore = max > 0 ? (total / max) * 100 : 0;
      totalWeighted += aspectScore * (asp.weight / 100);
    });
    const finalScore = Number(totalWeighted.toFixed(2));
    const thresholds = period.instrument.predicateThresholds || {
      sangatBaik: 87.5,
      baik: 62.5,
      cukup: 37.5,
    };
    let predicate = 'Kurang';
    if (finalScore >= thresholds.sangatBaik) predicate = 'Sangat Baik';
    else if (finalScore >= thresholds.baik) predicate = 'Baik';
    else if (finalScore >= thresholds.cukup) predicate = 'Cukup';
    return { finalScore, predicate };
  }, [period, scores, indicators]);

  const setScore = (indicatorId, value) => {
    setScores((prev) => ({ ...prev, [indicatorId]: value }));
    setDirty(true);
    setError('');
  };

  const setAspectNote = (aspectId, value) => {
    setAspectNotes((prev) => ({ ...prev, [aspectId]: value }));
    setDirty(true);
  };

  const buildPayload = useCallback(() => {
    const scorePayload = {};
    Object.entries(scores).forEach(([indId, val]) => {
      if (val >= 1 && val <= 4) scorePayload[indId] = Number(val);
    });
    return {
      scores: scorePayload,
      aspectNotes: Object.fromEntries(Object.entries(aspectNotes).map(([k, v]) => [k, v || null])),
      notes: notes || null,
      recommendation: recommendation || null,
    };
  }, [scores, aspectNotes, notes, recommendation]);

  const saveDraft = useCallback(
    async (silent = false) => {
      if (silent) setAutoSaving(true);
      else setSaving(true);
      setError('');
      try {
        const res = await api.put(`/assessments/${periodId}/${teacherId}`, buildPayload());
        setAssessment(res.data.assessment);
        setDirty(false);
        if (!silent) showToast('success', 'Draf penilaian berhasil disimpan.');
        return true;
      } catch (err) {
        const msg = err.response?.data?.error?.message || 'Gagal menyimpan draf.';
        setError(msg);
        if (!silent) showToast('error', msg);
        return false;
      } finally {
        if (silent) setAutoSaving(false);
        else setSaving(false);
      }
    },
    [buildPayload, periodId, teacherId, showToast]
  );

  // Auto-save setiap 30 detik jika ada perubahan
  useEffect(() => {
    if (!dirty || !period || period.status === 'closed') return;
    const timer = setInterval(() => {
      saveDraft(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [dirty, period, saveDraft]);

  const openFinalizeConfirm = () => {
    if (filledCount < indicators.length) {
      const msg = `Finalisasi belum dapat dilakukan. Masih ada ${
        indicators.length - filledCount
      } indikator yang belum diisi.`;
      setError(msg);
      showToast('error', msg);
      return;
    }
    setError('');
    setShowFinalizeModal(true);
  };

  const confirmFinalize = async () => {
    setShowFinalizeModal(false);
    const ok = await saveDraft(true);
    if (!ok) return;

    setSaving(true);
    setError('');
    try {
      let currentId = assessment?.id;
      if (!currentId) {
        const listRes = await api.get('/assessments', { params: { periodId, teacherId } });
        currentId = (listRes.data.assessments || [])[0]?.id;
      }
      if (!currentId) {
        setError('Gagal menemukan ID penilaian setelah simpan draf.');
        setSaving(false);
        return;
      }
      await api.post(`/assessments/${currentId}/finalize`);
      setDirty(false);
      navigate(`/assessments/result/${teacherId}?periodId=${periodId}`);
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal memfinalisasi penilaian.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FormSkeleton />;

  if (error && !period) {
    return (
      <div className="rounded-xl border border-red-200 bg-surface p-6 text-center">
        <AlertCircle className="mx-auto h-9 w-9 text-status-danger" aria-hidden="true" />
        <p className="mt-2 text-sm font-medium text-red-700">{error}</p>
        <Link
          to="/assessments"
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Daftar
        </Link>
      </div>
    );
  }

  if (!period || !teacher || !period.instrument) {
    return (
      <div className="rounded-xl border border-red-200 bg-surface p-6 text-sm text-red-700">
        Data periode, guru, atau instrumen tidak ditemukan.
      </div>
    );
  }

  const isClosed = period.status === 'closed';
  const aspects = period.instrument.aspects || [];
  const visibleAspects =
    activeAspectId === 'all'
      ? aspects
      : aspects.filter((asp) => String(asp.id) === String(activeAspectId));

  return (
    <div className="space-y-6 pb-32 font-sans">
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

      {/* Header Identitas Guru */}
      <header className="space-y-3">
        <Link
          to="/assessments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-hover hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke daftar penilaian
        </Link>

        <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <User className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-content-main">
                {teacher.name}
              </h1>
              <p className="mt-0.5 text-sm text-content-muted">
                {teacher.subject} · {teacher.employeeNumber || 'Tanpa NIP/NIY'} ·{' '}
                <span className="font-medium text-primary">
                  {period.schoolYear} ({period.semester})
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {dirty && !isClosed && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                <span className="h-1.5 w-1.5 rounded-full bg-status-warning" />
                Belum disimpan
              </span>
            )}
            {autoSaving && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface-bg px-3 py-1 text-xs font-medium text-content-muted">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                Menyimpan...
              </span>
            )}
            {assessment?.status === 'final' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Final
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Banner Periode Ditutup */}
      {isClosed && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" aria-hidden="true" />
          <span>Periode penilaian ini sudah ditutup. Seluruh skor dan catatan bersifat baca-saja.</span>
        </div>
      )}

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

      {/* Tab Filter Aspek */}
      <nav aria-label="Navigasi aspek penilaian" className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveAspectId('all')}
          className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors duration-200 ${
            activeAspectId === 'all'
              ? 'border-primary bg-primary text-white shadow-sm'
              : 'border-surface-border bg-surface text-content-main hover:bg-surface-muted'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          Semua Aspek
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeAspectId === 'all' ? 'bg-white/20 text-white' : 'bg-surface-muted text-content-muted'
            }`}
          >
            {filledCount}/{indicators.length}
          </span>
        </button>

        {aspects.map((asp, idx) => {
          const prog = aspectProgress[asp.id] || { done: 0, total: 0, complete: false };
          const active = String(activeAspectId) === String(asp.id);
          return (
            <button
              key={asp.id}
              type="button"
              onClick={() => setActiveAspectId(asp.id)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors duration-200 ${
                active
                  ? 'border-primary bg-primary text-white shadow-sm'
                  : 'border-surface-border bg-surface text-content-main hover:bg-surface-muted'
              }`}
            >
              <span>
                {idx + 1}. {asp.name}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                  active
                    ? 'bg-white/20 text-white'
                    : prog.complete
                    ? 'bg-green-50 text-green-700'
                    : 'bg-surface-muted text-content-muted'
                }`}
              >
                {prog.complete && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                {prog.done}/{prog.total}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Daftar Section Aspek */}
      <div className="space-y-6">
        {visibleAspects.map((aspect) => {
          const idx = aspects.findIndex((a) => a.id === aspect.id);
          const prog = aspectProgress[aspect.id] || { done: 0, total: 0, complete: false };

          return (
            <section
              key={aspect.id}
              className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6 space-y-6"
            >
              {/* Header Aspek */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border pb-4">
                <div>
                  <h2 className="text-base font-semibold text-content-main">
                    {idx + 1}. {aspect.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-content-muted">
                    {prog.done} dari {prog.total} indikator terisi
                  </p>
                </div>
                <span className="inline-flex items-center rounded-md border border-surface-border bg-surface-bg px-2.5 py-1 text-xs font-semibold text-primary">
                  Bobot {aspect.weight}%
                </span>
              </div>

              {/* Indikator & Tombol Skor */}
              <div className="divide-y divide-surface-border">
                {aspect.indicators.map((ind, indIdx) => {
                  const currentVal = scores[ind.id];
                  const rubric =
                    typeof ind.rubric === 'string' ? JSON.parse(ind.rubric) : ind.rubric;

                  return (
                    <div key={ind.id} className={indIdx === 0 ? 'pb-6 space-y-3' : 'py-6 space-y-3'}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold text-content-main">
                          {idx + 1}.{indIdx + 1} {ind.name}
                        </p>
                        {currentVal ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-status-success mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <span className="shrink-0 rounded bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-content-muted">
                            Wajib
                          </span>
                        )}
                      </div>

                      {/* 4 Tombol Skor Besar (>= 44px) */}
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {SCORE_OPTIONS.map((opt) => {
                          const active = currentVal === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={isClosed}
                              onClick={() => setScore(ind.id, opt.value)}
                              aria-pressed={active}
                              className={`min-h-[48px] rounded-lg border px-3 py-2 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                                active
                                  ? `${opt.activeClass} ring-2 shadow-sm`
                                  : 'border-surface-border bg-surface text-content-main hover:border-slate-300 hover:bg-surface-bg'
                              }`}
                            >
                              {opt.value} · {opt.shortLabel}
                            </button>
                          );
                        })}
                      </div>

                      {/* Rubrik Otomatis */}
                      <div className="rounded-lg bg-surface-muted p-3 text-xs space-y-1.5">
                        {SCORE_OPTIONS.map((opt) => {
                          const isSelected = currentVal === opt.value;
                          return (
                            <p
                              key={opt.value}
                              className={`rounded-md px-2 py-1 leading-relaxed transition-colors ${
                                isSelected
                                  ? `border font-medium ${opt.rubricHighlight}`
                                  : 'text-content-muted'
                              }`}
                            >
                              <span className="font-semibold">{opt.value} ({opt.shortLabel}):</span>{' '}
                              {rubric?.[String(opt.value)] || '—'}
                            </p>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Catatan Per Aspek */}
              <div className="border-t border-surface-border pt-4">
                <label
                  htmlFor={`note-${aspect.id}`}
                  className="mb-1.5 block text-sm font-semibold text-content-main"
                >
                  Catatan Aspek {aspect.name}{' '}
                  <span className="font-normal text-content-muted">(opsional)</span>
                </label>
                <textarea
                  id={`note-${aspect.id}`}
                  rows={2}
                  disabled={isClosed}
                  value={aspectNotes[aspect.id] || ''}
                  onChange={(e) => setAspectNote(aspect.id, e.target.value)}
                  placeholder="Tuliskan catatan atau temuan khusus untuk aspek ini..."
                  className="w-full rounded-lg border border-slate-300 bg-surface px-3.5 py-2.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15 disabled:bg-surface-bg"
                />
              </div>
            </section>
          );
        })}

        {/* Catatan Umum & Rekomendasi */}
        <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6 space-y-4">
          <h2 className="border-b border-surface-border pb-3 text-base font-semibold text-content-main">
            Catatan Umum dan Rekomendasi
          </h2>
          <div>
            <label
              htmlFor="general-notes"
              className="mb-1.5 block text-sm font-semibold text-content-main"
            >
              Catatan Umum
            </label>
            <textarea
              id="general-notes"
              rows={3}
              disabled={isClosed}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setDirty(true);
              }}
              placeholder="Catatan umum hasil penilaian kinerja guru..."
              className="w-full rounded-lg border border-slate-300 bg-surface px-3.5 py-2.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15 disabled:bg-surface-bg"
            />
          </div>
          <div>
            <label
              htmlFor="recommendation"
              className="mb-1.5 block text-sm font-semibold text-content-main"
            >
              Rekomendasi
            </label>
            <textarea
              id="recommendation"
              rows={3}
              disabled={isClosed}
              value={recommendation}
              onChange={(e) => {
                setRecommendation(e.target.value);
                setDirty(true);
              }}
              placeholder="Rekomendasi pengembangan atau tindak lanjut..."
              className="w-full rounded-lg border border-slate-300 bg-surface px-3.5 py-2.5 text-sm text-content-main placeholder:text-content-muted focus:border-primary-hover focus:outline-none focus:ring-2 focus:ring-primary-hover/15 disabled:bg-surface-bg"
            />
          </div>
        </section>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-surface-border bg-surface/95 backdrop-blur-sm shadow-lg">
        {/* Progress Bar Tipis di Atas Sticky Bar */}
        <div className="h-1 w-full bg-surface-muted">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="font-semibold text-content-main">
              {filledCount} dari {indicators.length} indikator terisi
            </span>
            {previewScore && (
              <span className="inline-flex items-center gap-2 text-content-muted">
                <span>
                  Skor sementara:{' '}
                  <strong className="font-bold text-primary">{previewScore.finalScore}</strong>
                </span>
                <span
                  className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                    PREDICATE_BADGE[previewScore.predicate] ||
                    'border-surface-border bg-surface-muted text-content-main'
                  }`}
                >
                  {previewScore.predicate}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving || isClosed}
              onClick={() => saveDraft(false)}
              className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-4 text-sm font-semibold text-content-main transition-colors duration-200 hover:bg-surface-muted disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4 text-primary" aria-hidden="true" />
              )}
              {saving ? 'Menyimpan...' : 'Simpan Draf'}
            </button>

            {assessment?.status !== 'final' && (
              <button
                type="button"
                disabled={saving || isClosed}
                onClick={openFinalizeConfirm}
                className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover disabled:opacity-50"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                Finalisasi
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal Konfirmasi Finalisasi */}
      {showFinalizeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="finalize-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-surface-border bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="finalize-modal-title" className="text-lg font-semibold text-content-main">
                  Finalisasi Penilaian?
                </h2>
                <p className="mt-1 text-sm text-content-muted">
                  Setelah difinalisasi, penilaian untuk <strong>{teacher.name}</strong> akan
                  terkunci dan hanya dapat dibuka kembali dengan alasan resmi.
                </p>
              </div>
            </div>

            {previewScore && (
              <div className="flex items-center justify-between rounded-lg border border-surface-border bg-surface-bg px-4 py-3 text-sm">
                <span className="text-content-muted">Skor Akhir Sementara</span>
                <span className="inline-flex items-center gap-2">
                  <strong className="text-lg font-bold text-primary">
                    {previewScore.finalScore}
                  </strong>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                      PREDICATE_BADGE[previewScore.predicate] ||
                      'border-surface-border bg-surface-muted text-content-main'
                    }`}
                  >
                    {previewScore.predicate}
                  </span>
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFinalizeModal(false)}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-surface-border px-4 text-sm font-semibold text-content-main hover:bg-surface-muted"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmFinalize}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Ya, Finalisasi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
import { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  FileText,
  Loader2,
  Lock,
  MessageSquare,
  RotateCcw,
  User,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../lib/api';
import Modal from '../components/Modal';

const PREDICATE_STYLES = {
  'Sangat Baik': 'border-green-200 bg-green-50 text-green-700',
  Baik: 'border-blue-200 bg-blue-50 text-blue-700',
  Cukup: 'border-amber-200 bg-amber-50 text-amber-700',
  Kurang: 'border-red-200 bg-red-50 text-red-700',
};

function ResultSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat hasil penilaian">
      <div className="space-y-2">
        <div className="h-4 w-36 rounded bg-slate-200" />
        <div className="h-20 w-full rounded-xl bg-slate-200" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl bg-slate-200" />
        ))}
      </div>
      <div className="h-56 w-full rounded-xl bg-slate-200" />
      <div className="h-40 w-full rounded-xl bg-slate-200" />
    </div>
  );
}

export default function AssessmentResultPage() {
  const { teacherId } = useParams();
  const [searchParams] = useSearchParams();
  const periodId = searchParams.get('periodId');
  const navigate = useNavigate();

  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [reopenError, setReopenError] = useState('');
  const [showReopen, setShowReopen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [reopening, setReopening] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/assessments', { params: { periodId, teacherId } });
        const existing = (res.data.assessments || [])[0];
        if (!existing) {
          setError('Penilaian belum ada untuk guru dan periode ini.');
          return;
        }
        const detail = await api.get(`/assessments/${existing.id}`);
        setAssessment(detail.data.assessment);
      } catch (err) {
        setError(err.response?.data?.error?.message || 'Gagal memuat hasil penilaian.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [periodId, teacherId]);

  const handleDownload = async () => {
    setDownloading(true);
    setError('');
    try {
      const res = await api.get(`/assessments/${assessment.id}/report`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      const disp = res.headers['content-disposition'] || '';
      const match = disp.match(/filename="?([^"]+)"?/);
      link.setAttribute('download', match ? match[1] : 'Laporan_Penilaian.docx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(await getErrorMessage(err, 'Gagal mengunduh laporan DOCX.'));
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadExcel = async () => {
    setDownloadingExcel(true);
    setError('');
    try {
      const res = await api.get(`/assessments/${assessment.id}/report-excel`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      const disp = res.headers['content-disposition'] || '';
      const match = disp.match(/filename="?([^"]+)"?/);
      link.setAttribute('download', match ? match[1] : 'Laporan_Penilaian.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(await getErrorMessage(err, 'Gagal mengunduh laporan Excel.'));
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handleReopen = async (e) => {
    e.preventDefault();
    const trimmed = reopenReason.trim();
    if (trimmed.length < 5) {
      setReopenError('Alasan buka kembali minimal 5 karakter.');
      return;
    }
    setReopenError('');
    setReopening(true);
    setError('');
    try {
      await api.post(`/assessments/${assessment.id}/reopen`, { reason: trimmed });
      setShowReopen(false);
      navigate(`/assessments/form/${teacherId}?periodId=${periodId}`);
    } catch (err) {
      const msg = err.response?.data?.error?.message || 'Gagal membuka kembali penilaian.';
      setReopenError(msg);
      setError(msg);
    } finally {
      setReopening(false);
    }
  };

  if (loading) return <ResultSkeleton />;

  if (error && !assessment) {
    return (
      <div className="rounded-xl border border-red-200 bg-surface p-8 text-center shadow-sm">
        <AlertCircle className="mx-auto h-10 w-10 text-status-danger" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium text-red-700">{error}</p>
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

  if (!assessment) return null;

  const isFinal = assessment.status === 'final';
  const snapshotAspects = assessment.snapshot?.aspects || [];
  const scoreMap = new Map((assessment.scores || []).map((s) => [s.indicatorId, s.score]));
  const predicateStyle =
    PREDICATE_STYLES[assessment.predicate] ||
    'border-surface-border bg-surface-muted text-content-main';

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <header className="space-y-3">
        <Link
          to="/assessments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-hover hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke daftar penilaian
        </Link>

        <div className="flex flex-col gap-4 rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <User className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-content-main">
                Hasil Penilaian — {assessment.teacher?.name}
              </h1>
              <p className="mt-0.5 text-sm text-content-muted">
                {assessment.teacher?.subject} · {assessment.teacher?.employeeNumber || 'Tanpa NIP/NIY'} ·{' '}
                <span className="font-medium text-primary">
                  {assessment.period?.schoolYear} (
                  {new Date(assessment.period?.date).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })})
                </span>
              </p>
            </div>
          </div>

          {isFinal && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60"
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {downloading ? 'Mengunduh...' : 'Unduh DOCX'}
              </button>
              <button
                type="button"
                disabled={downloadingExcel}
                onClick={handleDownloadExcel}
                className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-4 text-sm font-semibold text-content-main transition-colors duration-200 hover:bg-surface-muted disabled:opacity-60"
              >
                {downloadingExcel ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {downloadingExcel ? 'Mengunduh...' : 'Unduh Excel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReopenError('');
                  setReopenReason('');
                  setShowReopen(true);
                }}
                className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-4 text-sm font-semibold text-content-main transition-colors duration-200 hover:bg-surface-muted"
              >
                <RotateCcw className="h-4 w-4 text-status-warning" aria-hidden="true" />
                Buka Kembali
              </button>
            </div>
          )}
        </div>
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

      {/* Ringkasan Utama */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-content-muted">Status Penilaian</p>
            {isFinal ? (
              <CheckCircle2 className="h-5 w-5 text-status-success" aria-hidden="true" />
            ) : (
              <Clock className="h-5 w-5 text-status-warning" aria-hidden="true" />
            )}
          </div>
          <div className="mt-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${
                isFinal
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              {isFinal ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />}
              {isFinal ? 'Final (Terkunci)' : 'Draf'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-content-muted">Nilai Akhir</p>
            <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight text-primary">
            {assessment.finalScore != null ? Number(assessment.finalScore).toFixed(2) : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-content-muted">Predikat</p>
            <Award className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-2.5">
            {assessment.predicate ? (
              <span className={`inline-flex rounded-lg border px-3 py-1 text-sm font-bold ${predicateStyle}`}>
                {assessment.predicate}
              </span>
            ) : (
              <span className="text-lg font-semibold text-content-muted">—</span>
            )}
          </div>
        </div>
      </section>

      {/* Rincian Nilai per Aspek (Snapshot Final) */}
      {snapshotAspects.length > 0 ? (
        <section className="overflow-hidden rounded-xl border border-surface-border bg-surface shadow-sm">
          <div className="border-b border-surface-border px-5 py-4 sm:px-6">
            <h2 className="text-base font-semibold text-content-main">
              Rincian Nilai per Aspek
            </h2>
            <p className="text-xs text-content-muted">
              Data diambil dari snapshot final yang terkunci
            </p>
          </div>

          {/* Tabel Desktop */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-surface-border bg-surface-bg text-xs font-semibold uppercase tracking-wide text-content-muted">
                <tr>
                  <th className="px-6 py-3">Aspek</th>
                  <th className="px-6 py-3">Bobot</th>
                  <th className="px-6 py-3">Total Skor</th>
                  <th className="px-6 py-3">Nilai Aspek</th>
                  <th className="px-6 py-3 text-right">Nilai Terbobot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {snapshotAspects.map((asp) => (
                  <tr key={asp.aspectId} className="hover:bg-surface-bg/70">
                    <td className="px-6 py-3.5 font-semibold text-content-main">{asp.aspectName}</td>
                    <td className="px-6 py-3.5 text-content-muted">{asp.weight}%</td>
                    <td className="px-6 py-3.5 text-content-muted">
                      {asp.totalScore} / {asp.maxScore}
                    </td>
                    <td className="px-6 py-3.5 text-content-main">{asp.aspectScore}</td>
                    <td className="px-6 py-3.5 text-right font-bold text-primary">
                      {asp.weightedScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Kartu Mobile */}
          <ul className="divide-y divide-surface-border md:hidden">
            {snapshotAspects.map((asp) => (
              <li key={asp.aspectId} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-content-main">{asp.aspectName}</p>
                  <span className="shrink-0 rounded bg-surface-muted px-2 py-0.5 text-xs font-semibold text-primary">
                    {asp.weight}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-bg p-2.5 text-center text-xs">
                  <div>
                    <p className="text-content-muted">Skor</p>
                    <p className="font-semibold text-content-main">
                      {asp.totalScore}/{asp.maxScore}
                    </p>
                  </div>
                  <div>
                    <p className="text-content-muted">Nilai</p>
                    <p className="font-semibold text-content-main">{asp.aspectScore}</p>
                  </div>
                  <div>
                    <p className="text-content-muted">Terbobot</p>
                    <p className="font-bold text-primary">{asp.weightedScore}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6 space-y-4">
          <h2 className="border-b border-surface-border pb-3 text-base font-semibold text-content-main">
            Rincian Skor per Indikator
          </h2>
          {(assessment.period?.instrument?.aspects || []).map((asp) => (
            <div key={asp.id} className="space-y-2 border-b border-surface-border pb-4 last:border-b-0 last:pb-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-content-main">{asp.name}</p>
                <span className="rounded bg-surface-muted px-2 py-0.5 text-xs font-semibold text-primary">
                  Bobot {asp.weight}%
                </span>
              </div>
              <div className="space-y-1.5">
                {asp.indicators.map((ind) => (
                  <div
                    key={ind.id}
                    className="flex items-center justify-between gap-4 rounded-lg bg-surface-bg px-3 py-2 text-sm"
                  >
                    <span className="text-content-muted">{ind.name}</span>
                    <span className="shrink-0 font-bold text-content-main">
                      {scoreMap.get(ind.id) ?? '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Catatan dan Rekomendasi */}
      <section className="rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-surface-border pb-3">
          <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-content-main">Catatan dan Rekomendasi</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-surface-border bg-surface-bg p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-content-muted">
              Catatan Umum
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-content-main whitespace-pre-line">
              {assessment.notes || 'Tidak ada catatan umum.'}
            </p>
          </div>
          <div className="rounded-lg border border-surface-border bg-surface-bg p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-content-muted">
              Rekomendasi
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-content-main whitespace-pre-line">
              {assessment.recommendation || 'Tidak ada rekomendasi.'}
            </p>
          </div>
        </div>
      </section>

      {/* Modal Buka Kembali Penilaian */}
      <Modal
        open={showReopen && isFinal}
        onClose={() => setShowReopen(false)}
        titleId="reopen-modal-title"
        closeDisabled={reopening}
      >
          <form onSubmit={handleReopen} className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-status-warning">
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="reopen-modal-title" className="text-lg font-semibold text-content-main">
                    Buka Kembali Penilaian
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-content-muted">
                    Status penilaian akan kembali menjadi <strong>Draf</strong> dan tindakan ini
                    akan tercatat dalam log audit.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReopen(false)}
                disabled={reopening}
                aria-label="Tutup modal"
                className="rounded-lg p-1 text-content-muted hover:bg-surface-muted"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label
                htmlFor="reopen-reason"
                className="mb-1.5 block text-sm font-semibold text-content-main"
              >
                Alasan Buka Kembali <span className="text-status-danger">*</span>
              </label>
              <textarea
                id="reopen-reason"
                rows={3}
                value={reopenReason}
                onChange={(e) => {
                  setReopenReason(e.target.value);
                  if (reopenError) setReopenError('');
                }}
                placeholder="Tuliskan alasan minimal 5 karakter..."
                className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-content-main placeholder:text-content-muted focus:outline-none focus:ring-2 ${
                  reopenError
                    ? 'border-status-danger focus:ring-status-danger/15'
                    : 'border-slate-300 focus:border-primary-hover focus:ring-primary-hover/15'
                }`}
              />
              {reopenError && (
                <p className="mt-1 text-xs font-medium text-status-danger">{reopenError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReopen(false)}
                disabled={reopening}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-surface-border px-4 text-sm font-semibold text-content-main hover:bg-surface-muted disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={reopening}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {reopening && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {reopening ? 'Memproses...' : 'Konfirmasi Buka Kembali'}
              </button>
            </div>
          </form>
      </Modal>
    </div>
  );
}
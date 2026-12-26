import { AlertCircle, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import Modal from './Modal';

const VARIANT_CONFIG = {
  info: { icon: Info, color: 'text-sky-600 bg-sky-50' },
  success: { icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
  warning: { icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
  danger: { icon: AlertCircle, color: 'text-rose-600 bg-rose-50' },
};

export default function AlertDialog({
  open,
  onClose,
  title,
  message,
  variant = 'info',
  confirmText = 'OK',
  cancelText = 'Batal',
  onConfirm,
  showCancel = false,
}) {
  const config = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const Icon = config.icon;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      showCloseButton={false}
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          {showCancel && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onConfirm?.();
              onClose?.();
            }}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors ${
              variant === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : variant === 'warning'
                ? 'bg-amber-600 hover:bg-amber-700'
                : variant === 'success'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-primary hover:bg-primary-hover'
            }`}
          >
            {confirmText}
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-4">
        <div className={`flex-shrink-0 p-3 rounded-xl ${config.color}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-content-main mb-1">
            {title}
          </h3>
          <p className="text-sm text-content-muted leading-relaxed">
            {message}
          </p>
        </div>
      </div>
    </Modal>
  );
}

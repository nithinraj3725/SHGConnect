import { useEffect } from 'react';
import { X, ShieldAlert, CheckCircle2 } from 'lucide-react';

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
  footer = null,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2C26]/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border border-[#E8E9E3] bg-white shadow-[0_20px_50px_rgba(11,44,38,0.18)]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E8E9E3] px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-[#26352F]">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#77817A]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#77817A] transition-colors hover:bg-[#F6F4ED] hover:text-[#26352F]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-[#E8E9E3] bg-[#F6F4ED]/60 px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Financial Action',
  message,
  details = [],
  confirmLabel = 'Confirm & Record',
  cancelLabel = 'Review Again',
  tone = 'emerald', // 'emerald' | 'warning'
  confirmDisabled = false,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E8E9E3] bg-white px-4 py-2 text-xs font-medium text-[#26352F] transition-colors hover:bg-[#F6F4ED]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmDisabled}
            className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors ${
              tone === 'warning'
                ? 'bg-[#D49B42] hover:bg-[#BE8833]'
                : 'bg-[#123D35] hover:bg-[#0B2C26]'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            tone === 'warning'
              ? 'bg-[#D49B42]/15 text-[#A77421]'
              : 'bg-[#123D35]/10 text-[#123D35]'
          }`}
        >
          {tone === 'warning' ? (
            <ShieldAlert className="h-5 w-5" />
          ) : (
            <CheckCircle2 className="h-5 w-5" />
          )}
        </div>
        <div className="flex-1">
          <p className="text-sm leading-relaxed text-[#26352F]">{message}</p>
          {details.length > 0 && (
            <div className="mt-4 space-y-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/70 p-3.5">
              {details.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-[#77817A]">{item.label}</span>
                  <span className="font-semibold text-[#26352F] tabular-nums">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

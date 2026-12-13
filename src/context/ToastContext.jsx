import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    border: 'border-[#32866A]/30',
    iconBg: 'bg-[#32866A]/10 text-[#32866A]',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-[#C85C55]/30',
    iconBg: 'bg-[#C85C55]/10 text-[#C85C55]',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-[#D49B42]/30',
    iconBg: 'bg-[#D49B42]/10 text-[#D49B42]',
    Icon: AlertTriangle,
  },
  info: {
    border: 'border-[#123D35]/20',
    iconBg: 'bg-[#123D35]/10 text-[#123D35]',
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message, type = 'success', duration = 4200 }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
      return id;
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
          const IconComponent = style.Icon;
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${style.border} bg-white p-3.5 shadow-[0_8px_24px_rgba(11,44,38,0.10)] transition-all`}
            >
              <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}>
                <IconComponent className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                {toast.title && (
                  <p className="text-sm font-semibold text-[#26352F]">{toast.title}</p>
                )}
                {toast.message && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#77817A]">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="rounded-md p-1 text-[#77817A] transition-colors hover:bg-[#F6F4ED] hover:text-[#26352F]"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

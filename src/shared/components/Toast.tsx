import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface Toast {
  message: string;
  action?: { label: string; run: () => void };
  /** Stays until its button is pressed. */
  stays?: boolean;
}

const ToastContext = createContext<(toast: Toast) => void>(() => {});

/** Gives a function that shows a short message at the bottom of the screen. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast || toast.stays) return;
    const timer = setTimeout(() => setToast(null), toast.action ? 9000 : 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={setToast}>
      {children}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.action && (
            <button
              onClick={() => {
                setToast(null);
                toast.action?.run();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </ToastContext>
  );
}

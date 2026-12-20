import { Check, Info, AlertCircle } from 'lucide-react';
import { ToastMessage } from '../types/api';

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  const icon =
    toast.kind === 'success' ? (
      <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
    ) : toast.kind === 'warning' || toast.kind === 'error' ? (
      <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
    ) : (
      <Info className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
    );

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17191d] px-3.5 py-2 text-[13px] font-medium text-neutral-900 dark:text-neutral-100 shadow-lg transition-all duration-150"
    >
      {icon}
      <span className="whitespace-nowrap">{toast.message}</span>
    </div>
  );
}

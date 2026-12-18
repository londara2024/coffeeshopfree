"use client";

import { Icon, cn } from "@mb/ui";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ToastKind = "success" | "error";
interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastContext = createContext<((message: string, kind?: ToastKind) => void) | null>(null);

/** Small transient message (e.g. "added to order"); survives client navigation. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string, kind: ToastKind = "success") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, kind });
    timer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-page-margin md:bottom-8"
      >
        {toast && (
          <div
            key={toast.id}
            className="inline-flex max-w-full items-center gap-2 rounded-full bg-light-inverse-surface px-4 py-2.5 font-label text-label-lg text-light-inverse-on-surface shadow-lg"
          >
            <Icon
              name={toast.kind === "success" ? "check_circle" : "error"}
              filled
              className={cn("text-[18px]!", toast.kind === "success" ? "text-light-inverse-primary" : "text-light-error-container")}
            />
            <span className="truncate">{toast.message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

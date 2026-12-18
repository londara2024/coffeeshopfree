"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ErrorBanner, Icon } from "@mb/ui";
import { ButtonSpinner } from "./fields";

/** Destructive-action confirmation (design: "លុបផលិតផលនេះ?"). */
export function ConfirmDialog({
  open,
  title,
  description = "សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ",
  confirmLabel = "លុប",
  icon = "delete_forever",
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  /** Material Symbols icon shown in the red circle */
  icon?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const latest = useRef({ busy, onCancel });
  latest.current = { busy, onCancel };

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !latest.current.busy) latest.current.onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-light-scrim/40 p-4 sm:items-center">
      <div className="absolute inset-0" aria-hidden="true" onClick={() => !busy && onCancel()} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="relative flex w-full max-w-sm flex-col gap-4 rounded-xl border-2 border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-error-container text-light-error">
            <Icon name={icon} className="text-[20px]" />
          </span>
          <div className="flex flex-col gap-1">
            <h2 id="confirm-title" className="font-title text-title-lg text-light-on-surface">
              {title}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
          </div>
        </div>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex items-center justify-center rounded-full bg-light-surface-container px-5 py-2.5 font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-high disabled:opacity-60"
          >
            បោះបង់
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-light-error px-5 py-2.5 font-label text-label-lg text-light-on-error transition-transform duration-state-change ease-state-change active:scale-95 disabled:opacity-60"
          >
            {busy && <ButtonSpinner />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

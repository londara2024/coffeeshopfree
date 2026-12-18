"use client";

import { useEffect, type ReactNode } from "react";
import {
  Icon,
  PAYMENT_STATUS_LABEL,
  PLAN_STATUS_LABEL,
  cn,
  khmerDigits,
  type PlanStatus,
  type SubscriptionPaymentStatus,
} from "@mb/ui";

export const inputClass =
  "w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary";

export function StatCard({ label, value, valueClass }: { label: string; value: ReactNode; valueClass?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-5 shadow-sm">
      <span className="font-label text-label-lg text-light-on-surface-variant">{label}</span>
      <span className={cn("font-display text-headline-md tabular-nums", valueClass ?? "text-light-on-surface")}>
        {value}
      </span>
    </div>
  );
}

const badge = "inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 font-label text-label-md";

export function PlanBadge({ status }: { status: PlanStatus }) {
  const style: Record<PlanStatus, string> = {
    FREE: "bg-telegram text-on-telegram",
    PAID: "bg-success-container text-on-success-container",
    CLOSED: "bg-light-surface-container-highest text-light-on-surface-variant",
  };
  return <span className={cn(badge, style[status])}>{PLAN_STATUS_LABEL[status]}</span>;
}

export function PaymentBadge({ status }: { status: SubscriptionPaymentStatus }) {
  const style: Record<SubscriptionPaymentStatus, string> = {
    PENDING: "bg-light-secondary-container text-light-primary",
    VERIFIED: "bg-success-container text-on-success-container",
    REJECTED: "bg-light-error-container text-light-on-error-container",
  };
  return <span className={cn(badge, style[status])}>{PAYMENT_STATUS_LABEL[status]}</span>;
}

export function FilterTabs<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-full px-4 py-2 font-label text-label-lg transition-colors duration-state-change ease-state-change",
              active
                ? "bg-light-primary text-light-on-primary"
                : "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const btn =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-40 disabled:hover:bg-light-surface-container-lowest";
  return (
    <nav className="flex items-center justify-end gap-3" aria-label="ទំព័រ">
      <button type="button" className={btn} disabled={page <= 0} onClick={() => onChange(page - 1)} aria-label="ទំព័រមុន">
        <Icon name="chevron_left" className="text-[20px]" />
      </button>
      <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
        {khmerDigits(page + 1)} / {khmerDigits(totalPages)}
      </span>
      <button
        type="button"
        className={btn}
        disabled={page >= totalPages - 1}
        onClick={() => onChange(page + 1)}
        aria-label="ទំព័របន្ទាប់"
      >
        <Icon name="chevron_right" className="text-[20px]" />
      </button>
    </nav>
  );
}

/** Simple accessible modal dialog. Closes on Escape and on backdrop click. */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-light-scrim/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex w-full max-w-md flex-col gap-4 rounded-2xl bg-light-surface-container-lowest p-6 shadow-lg"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-title text-title-lg text-light-on-surface">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="បិទ"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-12 text-center font-body text-body-md text-light-on-surface-variant">
        {children}
      </td>
    </tr>
  );
}

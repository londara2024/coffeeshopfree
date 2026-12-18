"use client";

import { cn, khmerDigits } from "@mb/ui";
import { MAX_QTY } from "@/lib/cart";

/**
 * − qty + stepper. `lg` = product detail (36px buttons), `sm` = cart line (28px buttons
 * with an invisible 40px hit area).
 */
export function QtyStepper({
  value,
  onChange,
  size = "lg",
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  size?: "sm" | "lg";
  className?: string;
}) {
  const lg = size === "lg";
  const btn = cn(
    "relative flex items-center justify-center rounded-full font-title shadow-sm transition-transform duration-state-change ease-state-change active:scale-90 disabled:opacity-40 disabled:active:scale-100",
    lg ? "h-9 w-9 text-title-lg" : "h-7 w-7 text-title-md after:absolute after:-inset-1.5 after:content-['']",
  );
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full bg-light-surface-container",
        lg ? "gap-4 border border-light-outline-variant/50 px-2 py-1.5" : "gap-2.5 px-1.5 py-1",
        className,
      )}
    >
      <button
        type="button"
        aria-label="បន្ថយចំនួន"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={cn(btn, "bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-high")}
      >
        <span aria-hidden="true">−</span>
      </button>
      <span
        aria-live="polite"
        className={cn("text-center font-title text-light-on-surface tabular-nums", lg ? "min-w-6 text-title-lg" : "min-w-4 text-title-md")}
      >
        {khmerDigits(value)}
      </span>
      <button
        type="button"
        aria-label="បន្ថែមចំនួន"
        disabled={value >= MAX_QTY}
        onClick={() => onChange(value + 1)}
        className={cn(btn, "bg-light-primary text-light-on-primary hover:bg-light-primary-container")}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

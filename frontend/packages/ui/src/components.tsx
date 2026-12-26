import type { CSSProperties, ReactNode } from "react";
import { cn, khmerDigits } from "./format";

/** Material Symbols Outlined icon. `filled` sets FILL 1. */
export function Icon({
  name,
  className,
  filled,
  size,
}: {
  name: string;
  className?: string;
  filled?: boolean;
  size?: number;
}) {
  const style: CSSProperties = {};
  if (filled) style.fontVariationSettings = "'FILL' 1";
  if (size) style.fontSize = size;
  return (
    <span className={cn("material-symbols-outlined", className)} style={style} aria-hidden="true">
      {name}
    </span>
  );
}

/** Product photo, or a coffee-cup placeholder when there is no image. */
export function ProductImage({
  src,
  alt,
  className,
  iconSize = 40,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  iconSize?: number;
}) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={cn("h-full w-full object-cover", className)} />;
  }
  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center bg-light-surface-container text-light-outline",
        className,
      )}
      role="img"
      aria-label={alt}
    >
      <Icon name="local_cafe" size={iconSize} />
    </div>
  );
}

/** Centered spinner for loading states. */
export function Spinner({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center py-12 text-light-primary", className)}>
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-current border-t-transparent" />
    </div>
  );
}

/** Inline error banner. */
export function ErrorBanner({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md bg-light-error-container px-3 py-2.5 text-body-sm text-light-on-error-container">
      <Icon name="error" className="mt-0.5 text-[18px]" />
      <span>{children}</span>
    </div>
  );
}

/** Previous / next page buttons with "page / total" in Khmer digits. Hidden when there is one page, unless alwaysShow. */
export function Pagination({
  page,
  totalPages,
  onChange,
  className,
  alwaysShow = false,
}: {
  /** 0-based */
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  className?: string;
  /** Keep the (disabled) buttons visible even when everything fits on one page. */
  alwaysShow?: boolean;
}) {
  totalPages = Math.max(1, totalPages);
  if (totalPages <= 1 && !alwaysShow) return null;
  const btn =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-40 disabled:hover:bg-light-surface-container-lowest";
  return (
    <nav className={cn("flex items-center justify-end gap-3", className)} aria-label="ទំព័រ">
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

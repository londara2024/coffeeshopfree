import type { CSSProperties, ReactNode } from "react";
import { cn } from "./format";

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

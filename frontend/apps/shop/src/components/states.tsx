import type { ReactNode } from "react";
import { ErrorBanner, Icon } from "@mb/ui";

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
        <Icon name={icon} size={28} />
      </span>
      <p className="font-title text-title-md text-light-on-surface">{title}</p>
      {children}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <ErrorBanner>{message}</ErrorBanner>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 self-start rounded-full bg-light-surface-container px-4 py-2 font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-high"
        >
          <Icon name="refresh" className="text-[18px]" />
          ព្យាយាមម្តងទៀត
        </button>
      )}
    </div>
  );
}

/** Green success line. */
export function SuccessBanner({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-md bg-success-container px-3 py-2.5 text-body-sm text-on-success-container">
      <Icon name="check_circle" className="mt-0.5 text-[18px]" />
      <span>{children}</span>
    </div>
  );
}

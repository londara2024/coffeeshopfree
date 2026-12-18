import type { ReactNode } from "react";
import { BrandMark } from "./Brand";

/** Two-column auth layout: brown brand panel on the left, white card on the right. */
export function AuthShell({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      <aside className="flex flex-col justify-between gap-10 bg-light-primary p-8 text-light-on-primary lg:p-14">
        <div className="flex items-center gap-3.5">
          <BrandMark onDark className="h-12 w-12" />
          <span className="font-display text-headline-md text-light-on-primary">Morning Bean</span>
        </div>
        <div className="my-auto hidden max-w-md flex-col gap-6 sm:flex">{aside}</div>
      </aside>
      <main className="flex items-center justify-center bg-light-surface p-4 py-8 sm:p-6 lg:p-12">
        <div className="flex w-full max-w-md flex-col gap-6 rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export const submitBtn =
  "mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 font-label text-label-lg text-light-on-primary transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none";

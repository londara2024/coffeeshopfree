"use client";

import { Icon, cn, formatUsd, khmerDigits } from "@mb/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCartSummary } from "@/lib/cart-context";

/** Round shop logo; a coffee-cup badge when the shop has no logo. */
export function ShopLogo({ logoUrl, name }: { logoUrl: string | null | undefined; name: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        className="h-10 w-10 shrink-0 rounded-full border border-light-outline-variant/60 object-cover"
      />
    );
  }
  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-primary text-light-on-primary"
      aria-hidden="true"
    >
      <Icon name="local_cafe" className="text-[20px]!" />
    </span>
  );
}

/** Web-only top bar (logo + name + actions). Hidden below `md`. */
export function DesktopHeader({
  slug,
  name,
  logoUrl,
  wide,
  children,
}: {
  slug: string;
  name: string;
  logoUrl: string | null | undefined;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 hidden border-b border-light-outline-variant/50 bg-light-surface-container-lowest/95 md:block">
      <div className={cn("mx-auto flex items-center justify-between gap-6 px-8 py-4", wide ? "max-w-6xl" : "max-w-5xl")}>
        <Link href={`/${slug}`} className="flex min-w-0 items-center gap-3">
          <ShopLogo logoUrl={logoUrl} name={name} />
          <span className="truncate font-headline text-headline-md text-light-on-surface">{name}</span>
        </Link>
        {children && <div className="flex shrink-0 items-center gap-3">{children}</div>}
      </div>
    </header>
  );
}

/** Mobile-only top bar with a back arrow and a title. Hidden from `md`. */
export function MobileTitleHeader({ backHref, title }: { backHref: string; title: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-light-outline-variant/40 bg-light-surface/95 md:hidden">
      <div className="mx-auto flex max-w-md items-center gap-3 px-page-margin pt-4 pb-3">
        <Link
          href={backHref}
          aria-label="ត្រឡប់ក្រោយ"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface transition-transform duration-state-change ease-state-change hover:bg-light-surface-container-high active:scale-95"
        >
          <Icon name="arrow_back" className="text-[20px]!" />
        </Link>
        <h1 className="truncate font-title text-title-lg text-light-on-surface">{title}</h1>
      </div>
    </header>
  );
}

/** Web pill "← ត្រឡប់ទៅម៉ឺនុយ". */
export function BackToMenuPill({ slug }: { slug: string }) {
  return (
    <Link
      href={`/${slug}`}
      className="inline-flex min-h-10 items-center gap-2 rounded-full bg-light-surface-container px-4 py-2 font-label text-label-lg text-light-on-surface transition-colors hover:bg-light-surface-container-high"
    >
      <Icon name="arrow_back" className="text-[18px]!" />
      <span>ត្រឡប់ទៅម៉ឺនុយ</span>
    </Link>
  );
}

/** Web pill "☕ ការកុម្ម៉ង់ · ៣ មុខ  $4.75" linking to the cart. */
export function CartPill({ slug, showTotal }: { slug: string; showTotal?: boolean }) {
  const { count, totalUsd } = useCartSummary();
  return (
    <Link
      href={`/${slug}/cart`}
      aria-label="ការកុម្ម៉ង់របស់ខ្ញុំ"
      className="inline-flex min-h-10 items-center gap-2.5 rounded-full bg-light-primary px-5 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
    >
      <Icon name="local_cafe" className="text-[20px]!" />
      <span className="tabular-nums">ការកុម្ម៉ង់ · {khmerDigits(count)} មុខ</span>
      {showTotal && count > 0 && <span className="font-title text-title-md tabular-nums">{formatUsd(totalUsd)}</span>}
    </Link>
  );
}

/** Primary pill button/link used for empty states. */
export const primaryPillClass =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-light-primary px-6 py-3 font-label text-label-lg text-light-on-primary transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-95";

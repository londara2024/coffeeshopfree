"use client";

import { Icon, cn, formatPrice, khmerDigits, type Category } from "@mb/ui";
import Link from "next/link";
import { useCartSummary } from "@/lib/cart-context";
import { useFavorites } from "@/lib/favorites-context";

export function SearchBox({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <form
      role="search"
      onSubmit={(e) => e.preventDefault()}
      className={cn(
        "items-center gap-2.5 rounded-full border border-light-outline-variant/60 bg-light-surface-container px-4 py-2.5 transition-colors duration-state-change ease-state-change focus-within:border-light-primary focus-within:bg-light-surface-container-lowest",
        className,
      )}
    >
      <Icon name="search" className="shrink-0 text-[20px]! text-light-on-surface-variant" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="ស្វែងរកភេសជ្ជៈ"
        placeholder="ស្វែងរកភេសជ្ជៈ"
        className="w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="សម្អាត"
          className="relative -my-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-light-on-surface-variant after:absolute after:-inset-1.5 after:content-[''] hover:bg-light-surface-container-high"
        >
          <Icon name="close" className="text-[18px]!" />
        </button>
      )}
    </form>
  );
}

/** "ទាំងអស់" + categories. Scrolls horizontally on mobile, wraps on web. */
export function CategoryChips({
  categories,
  value,
  onChange,
}: {
  categories: Category[];
  value: number | "all";
  onChange: (v: number | "all") => void;
}) {
  const chips: { id: number | "all"; name: string }[] = [{ id: "all", name: "ទាំងអស់" }, ...categories];
  return (
    <nav
      aria-label="ប្រភេទភេសជ្ជៈ"
      className="no-scrollbar -mx-page-margin overflow-x-auto px-page-margin md:mx-0 md:overflow-visible md:px-0"
    >
      <div className="flex w-max items-center gap-2 py-0.5 md:w-auto md:flex-wrap md:gap-2.5">
        {chips.map((c) => {
          const active = c.id === value;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(c.id)}
              className={cn(
                "inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-full px-4 py-2 font-label text-label-lg transition-colors duration-state-change ease-state-change active:scale-95",
                active
                  ? "bg-light-primary text-light-on-primary"
                  : "bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high",
              )}
            >
              {c.name}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

const badgeClass =
  "flex h-5 min-w-5 items-center justify-center rounded-full bg-light-primary px-1 font-label text-label-md text-light-on-primary tabular-nums";

/** Favorites button: round icon + badge on mobile, "♥ ចូលចិត្ត (២)" pill on web. */
/** Link to the customer's order history (phone + order number). */
export function OrdersHeaderButton({ slug }: { slug: string }) {
  return (
    <Link
      href={`/${slug}/order`}
      aria-label="ប្រវត្តិការកុម្ម៉ង់"
      className="relative inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full bg-light-surface-container font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-high active:scale-95 md:h-auto md:w-auto md:px-4 md:py-2.5"
    >
      <Icon name="history" className="text-[20px]!" />
      <span className="hidden md:inline">ប្រវត្តិ</span>
    </Link>
  );
}

export function FavoritesHeaderButton({ slug }: { slug: string }) {
  const { ids } = useFavorites();
  return (
    <Link
      href={`/${slug}/favorites`}
      aria-label="ភេសជ្ជៈដែលចូលចិត្ត"
      className="relative inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full bg-light-surface-container font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-high active:scale-95 md:h-auto md:w-auto md:px-4 md:py-2.5"
    >
      <Icon name="favorite" className="text-[20px]! md:text-light-error" />
      <span className="hidden md:inline">ចូលចិត្ត</span>
      {ids.length > 0 && <span className={cn(badgeClass, "absolute -top-1 -right-1 md:static md:px-1.5")}>{khmerDigits(ids.length)}</span>}
    </Link>
  );
}

/** Mobile-only round cart icon with a count badge. */
export function CartIconButton({ slug }: { slug: string }) {
  const { count } = useCartSummary();
  return (
    <Link
      href={`/${slug}/cart`}
      aria-label="ការកុម្ម៉ង់របស់ខ្ញុំ"
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-high active:scale-95 md:hidden"
    >
      <Icon name="local_cafe" className="text-[20px]!" />
      {count > 0 && <span className={cn(badgeClass, "absolute -top-1 -right-1")}>{khmerDigits(count)}</span>}
    </Link>
  );
}

/** Mobile floating bar "ការកុម្ម៉ង់របស់ខ្ញុំ · ៣ មុខ | $4.75 · 19,000៛". Hidden when empty and on web. */
export function FloatingOrderBar({ slug }: { slug: string }) {
  const { count, totalUsd, totalKhr } = useCartSummary();
  if (count === 0) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-page-margin md:hidden">
      <Link
        href={`/${slug}/cart`}
        className="flex w-full items-center justify-between gap-3 rounded-xl bg-light-primary px-5 py-3.5 text-light-on-primary shadow-lg transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-[0.99]"
      >
        <span className="min-w-0 truncate font-label text-label-lg tabular-nums">ការកុម្ម៉ង់របស់ខ្ញុំ · {khmerDigits(count)} មុខ</span>
        <span className="shrink-0 font-title text-title-md tabular-nums">{formatPrice(totalUsd, totalKhr)}</span>
      </Link>
    </div>
  );
}

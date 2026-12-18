"use client";

import { Icon, cn } from "@mb/ui";
import { useFavorites } from "@/lib/favorites-context";

/**
 * Heart toggle on product cards (small) and the product photo (large).
 * Always positioned absolutely by the caller; the small one gets an invisible ≥ 40px hit area.
 */
export function FavoriteButton({
  productId,
  name,
  size = "sm",
  className,
}: {
  productId: number;
  name: string;
  size?: "sm" | "lg";
  className?: string;
}) {
  const { isFavorite, toggle } = useFavorites();
  const liked = isFavorite(productId);
  return (
    <button
      type="button"
      onClick={() => toggle(productId)}
      aria-label={`ចូលចិត្ត ${name}`}
      aria-pressed={liked}
      className={cn(
        "flex items-center justify-center rounded-full bg-light-surface-container-lowest/90 shadow-sm transition-transform duration-state-change ease-state-change active:scale-90",
        size === "sm" ? "h-8 w-8 md:h-9 md:w-9" : "h-10 w-10 hover:bg-light-surface-container-lowest md:h-11 md:w-11",
        liked ? "text-light-error" : "text-light-on-surface-variant",
        size === "sm" && "after:absolute after:-inset-1 after:content-['']",
        className,
      )}
    >
      <Icon name="favorite" filled={liked} className={size === "sm" ? "text-[18px]!" : "text-[20px]! md:text-[22px]!"} />
    </button>
  );
}

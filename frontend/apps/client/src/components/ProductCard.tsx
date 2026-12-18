"use client";

import { Icon, ProductImage, formatPrice, type PublicProduct } from "@mb/ui";
import Link from "next/link";
import { defaultSize } from "@/lib/cart";
import { OUT_OF_STOCK, useQuickAdd } from "@/lib/use-quick-add";
import { FavoriteButton } from "./FavoriteButton";

/** Menu grid card: photo + heart, name, default-size price and a quick-add "+" button. */
export function ProductCard({ product, slug }: { product: PublicProduct; slug: string }) {
  const quickAdd = useQuickAdd();
  const size = defaultSize(product);
  const href = `/${slug}/product/${product.id}`;

  return (
    <article className="flex h-full flex-col justify-between rounded-lg border border-light-outline-variant/50 bg-light-surface-container-lowest p-2.5 shadow-sm md:rounded-xl md:p-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-md bg-light-surface-container md:rounded-lg">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block h-full w-full">
          <ProductImage src={product.imageUrl} alt={product.name} className={product.outOfStock ? "opacity-60" : undefined} />
        </Link>
        {product.outOfStock && (
          <span className="absolute bottom-2 left-2 rounded-full bg-light-inverse-surface/85 px-2 py-0.5 font-label text-label-sm text-light-inverse-on-surface">
            {OUT_OF_STOCK}
          </span>
        )}
        <FavoriteButton productId={product.id} name={product.name} className="absolute top-2 right-2 md:top-2.5 md:right-2.5" />
      </div>
      <div className="flex flex-1 flex-col justify-between gap-1.5 px-0.5 pt-2.5 md:gap-2 md:pt-3">
        <h2 className="font-title text-title-md leading-snug text-light-on-surface">
          <Link href={href} className="hover:underline">
            {product.name}
          </Link>
        </h2>
        <div className="flex items-center justify-between gap-1 pt-0.5 md:gap-2">
          <span className="min-w-0 font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {size ? formatPrice(size.priceUsd, size.priceKhr) : ""}
          </span>
          <button
            type="button"
            onClick={() => quickAdd(product)}
            disabled={product.outOfStock || !size}
            aria-label={`បន្ថែម ${product.name}`}
            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-primary text-light-on-primary transition-transform duration-state-change ease-state-change after:absolute after:-inset-1 after:content-[''] hover:bg-light-primary-container active:scale-90 disabled:bg-light-surface-container-high disabled:text-light-outline disabled:active:scale-100 md:h-9 md:w-9"
          >
            <Icon name="add" className="text-[18px]!" />
          </button>
        </div>
      </div>
    </article>
  );
}

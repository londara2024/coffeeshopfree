"use client";

import { Icon, Pagination, ProductImage, Spinner, formatPrice, paginate, type PublicProduct } from "@mb/ui";
import { useState } from "react";
import Link from "next/link";
import { BackToMenuPill, DesktopHeader, MobileTitleHeader, primaryPillClass } from "@/components/Headers";
import { defaultSize } from "@/lib/cart";
import { useFavorites } from "@/lib/favorites-context";
import { useShop, useShopContext } from "@/lib/shop-context";
import { OUT_OF_STOCK, useQuickAdd } from "@/lib/use-quick-add";

const TITLE = "ភេសជ្ជៈដែលខ្ញុំចូលចិត្ត";
const PAGE_SIZE = 10;

export default function FavoritesPage() {
  const shop = useShop();
  const { slug } = useShopContext();
  const { ids, ready } = useFavorites();
  const products = ids
    .map((id) => shop.products.find((p) => p.id === id))
    .filter((p): p is PublicProduct => p !== undefined);
  const [page, setPage] = useState(0);
  // paginate() moves back a page when the last favorite on this page is removed.
  const paged = paginate(products, page, PAGE_SIZE);
  const goToPage = (p: number) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <MobileTitleHeader backHref={`/${slug}`} title={TITLE} />
      <DesktopHeader slug={slug} name={shop.name} logoUrl={shop.logoUrl}>
        <BackToMenuPill slug={slug} />
      </DesktopHeader>

      {!ready ? (
        <Spinner className="flex-1" />
      ) : products.length === 0 ? (
        <EmptyFavorites slug={slug} />
      ) : (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-page-margin pt-3 pb-8 md:max-w-4xl md:gap-5 md:px-8 md:py-8">
          <div className="flex flex-col gap-1.5">
            <h1 className="hidden font-title text-headline-md text-light-on-surface md:block">{TITLE}</h1>
            <InfoLine />
          </div>
          <section aria-label="បញ្ជីភេសជ្ជៈដែលចូលចិត្ត" className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
            {paged.items.map((p) => (
              <FavoriteRow key={p.id} product={p} slug={slug} />
            ))}
          </section>
          <Pagination page={paged.page} totalPages={paged.totalPages} onChange={goToPage} className="justify-center" />
        </main>
      )}
    </div>
  );
}

function InfoLine() {
  return (
    <p className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant md:text-body-md">
      <Icon name="info" className="shrink-0 text-[16px]! md:text-[18px]!" />
      <span>បញ្ជីនេះនឹងបាត់ពេលអ្នកចាកចេញពីវេបសាយ</span>
    </p>
  );
}

function FavoriteRow({ product, slug }: { product: PublicProduct; slug: string }) {
  const { toggle } = useFavorites();
  const quickAdd = useQuickAdd();
  const size = defaultSize(product);
  return (
    <article className="flex items-center gap-3 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-lowest p-3 shadow-sm md:gap-4 md:rounded-xl md:p-4">
      <Link
        href={`/${slug}/product/${product.id}`}
        className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-light-surface-container md:h-20 md:w-20 md:rounded-lg"
        aria-label={product.name}
      >
        <ProductImage src={product.imageUrl} alt={product.name} iconSize={28} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-1">
        <h2 className="truncate font-title text-title-md text-light-on-surface">
          <Link href={`/${slug}/product/${product.id}`}>{product.name}</Link>
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {product.outOfStock ? OUT_OF_STOCK : size ? formatPrice(size.priceUsd, size.priceKhr) : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => toggle(product.id)}
          aria-label="ដកចេញពីភេសជ្ជៈដែលចូលចិត្ត"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-light-error-container/50 text-light-error transition-transform duration-state-change ease-state-change after:absolute after:-inset-0.5 after:content-[''] active:scale-90"
        >
          <Icon name="favorite" filled className="text-[20px]!" />
        </button>
        <button
          type="button"
          onClick={() => quickAdd(product)}
          disabled={product.outOfStock || !size}
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-light-primary px-3.5 py-2 font-label text-label-md text-light-on-primary transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-95 disabled:bg-light-surface-container-high disabled:text-light-outline disabled:active:scale-100 md:px-4"
        >
          បន្ថែម
        </button>
      </div>
    </article>
  );
}

function EmptyFavorites({ slug }: { slug: string }) {
  return (
    <main className="flex flex-1 items-center justify-center px-page-margin pb-16 md:p-8">
      <section className="flex w-full max-w-md flex-col items-center gap-5 text-center md:rounded-2xl md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:p-10 md:shadow-sm">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-light-surface-container">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <path
              d="M24 41.2C23.4 41.2 22.8 41 22.3 40.6C14.1 34.4 8 28.4 8 20.5C8 14.6 12.6 10 18.4 10C21.2 10 23.1 11.2 24 12.6C24.9 11.2 26.8 10 29.6 10C35.4 10 40 14.6 40 20.5C40 28.4 33.9 34.4 25.7 40.6C25.2 41 24.6 41.2 24 41.2Z"
              className="fill-light-error-container stroke-light-error"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <p className="max-w-xs font-title text-title-md text-balance text-light-on-surface-variant md:text-title-lg md:text-light-on-surface">
          មិនទាន់មានភេសជ្ជៈដែលចូលចិត្តនៅឡើយ
        </p>
        <Link href={`/${slug}`} className={primaryPillClass}>
          ត្រឡប់ទៅម៉ឺនុយ
        </Link>
      </section>
    </main>
  );
}

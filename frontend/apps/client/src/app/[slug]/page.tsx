"use client";

import { Icon, Pagination, paginate } from "@mb/ui";
import { useMemo } from "react";
import { CartPill, ShopLogo } from "@/components/Headers";
import { CartIconButton, CategoryChips, FavoritesHeaderButton, FloatingOrderBar, OrdersHeaderButton, SearchBox } from "@/components/MenuParts";
import { ProductCard } from "@/components/ProductCard";
import { useShop, useShopContext } from "@/lib/shop-context";

const PAGE_SIZE = 12; // fills the 2 / 3 / 4-column grid evenly

export default function MenuPage() {
  const shop = useShop();
  const { slug, filter, setFilter } = useShopContext();
  const { category, query, page } = filter;

  // Drop a remembered category that no longer exists.
  const activeCategory = category !== "all" && !shop.categories.some((c) => c.id === category) ? "all" : category;

  const products = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return shop.products.filter(
      (p) =>
        (activeCategory === "all" || p.categoryId === activeCategory) &&
        (!q || p.name.toLocaleLowerCase().includes(q) || (p.description ?? "").toLocaleLowerCase().includes(q)),
    );
  }, [shop.products, activeCategory, query]);

  const paged = paginate(products, page, PAGE_SIZE);

  const setQuery = (v: string) => setFilter({ query: v });
  const goToPage = (p: number) => {
    setFilter({ page: p });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex min-h-screen flex-col pb-28 md:pb-0">
      <header className="sticky top-0 z-20 bg-light-surface/95 md:border-b md:border-light-outline-variant/50 md:bg-light-surface-container-lowest/95">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-page-margin pt-4 pb-3 md:max-w-6xl md:gap-6 md:px-8 md:py-4">
          <div className="flex min-w-0 items-center gap-3 md:shrink-0">
            <ShopLogo logoUrl={shop.logoUrl} name={shop.name} />
            <span className="truncate font-headline text-headline-md text-light-on-surface">{shop.name}</span>
          </div>
          <SearchBox value={query} onChange={setQuery} className="hidden max-w-md flex-1 md:flex" />
          <div className="flex shrink-0 items-center gap-2 md:gap-3">
            <OrdersHeaderButton slug={slug} />
            <FavoritesHeaderButton slug={slug} />
            <CartIconButton slug={slug} />
            <span className="hidden md:inline-flex">
              <CartPill slug={slug} showTotal />
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-page-margin md:max-w-6xl md:gap-6 md:px-8 md:py-8">
        <SearchBox value={query} onChange={setQuery} className="flex w-full md:hidden" />
        <CategoryChips categories={shop.categories} value={activeCategory} onChange={(c) => setFilter({ category: c })} />

        <section aria-label="បញ្ជីភេសជ្ជៈ">
          {products.length > 0 ? (
            <>
              <div className="grid grid-cols-2 items-stretch gap-gutter-md md:grid-cols-3 md:gap-5 lg:grid-cols-4">
                {paged.items.map((p) => (
                  <ProductCard key={p.id} product={p} slug={slug} />
                ))}
              </div>
              <Pagination page={paged.page} totalPages={paged.totalPages} onChange={goToPage} className="mt-4 justify-center md:mt-6" />
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 py-12 text-center md:py-16">
              <Icon name="local_cafe" className="text-[32px]! text-light-on-surface-variant md:text-[36px]!" />
              <p className="font-body text-body-md text-light-on-surface-variant">
                {query.trim() ? "រកមិនឃើញភេសជ្ជៈដែលអ្នកស្វែងរកទេ" : "មិនមានភេសជ្ជៈក្នុងប្រភេទនេះទេ"}
              </p>
            </div>
          )}
        </section>
      </main>

      <FloatingOrderBar slug={slug} />
    </div>
  );
}

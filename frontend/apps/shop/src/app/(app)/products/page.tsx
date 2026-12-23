"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  cn,
  ErrorBanner,
  formatPrice,
  Icon,
  Pagination,
  ProductImage,
  Spinner,
  paginate,
  type ShopCategory,
  type ShopProduct,
} from "@mb/ui";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Switch } from "@/components/fields";
import { EmptyState, ErrorState } from "@/components/states";
import { useShop } from "@/lib/shop-context";
import { btnPrimary, card, pageTitle } from "@/lib/ui";
import { useDebounced, useLoad } from "@/lib/useLoad";
import { errorMessage } from "@/lib/validation";

function defaultPrice(p: ShopProduct): string {
  const size = p.sizes.find((s) => s.isDefault) ?? p.sizes[0];
  if (!size) return "—";
  return formatPrice(size.priceUsd, size.priceKhr);
}

function StatusTag({ product }: { product: ShopProduct }) {
  const parts: string[] = [];
  if (product.outOfStock) parts.push("អស់ស្តុក");
  if (!product.visible) parts.push("លាក់");
  if (!parts.length) return null;
  return (
    <span className="inline-flex items-center rounded-full bg-light-surface-container-highest px-2.5 py-0.5 font-label text-label-md text-light-on-surface-variant">
      {parts.join(" · ")}
    </span>
  );
}

const PAGE_SIZE = 10;

const editBtn =
  "inline-flex items-center gap-1 rounded-full bg-light-surface-container px-3 py-1.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-high";
const deleteBtn =
  "inline-flex items-center gap-1 rounded-full bg-light-error-container/50 px-3 py-1.5 font-label text-label-md text-light-error hover:bg-light-error-container";

export default function ProductsPage() {
  const { api } = useShop();
  const [categoryId, setCategoryId] = useState<number | "none" | null>(null);
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [toggling, setToggling] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ShopProduct | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const categories = useLoad(() => api<ShopCategory[]>("/shop/categories"), [api]);
  const products = useLoad(() => {
    const params = new URLSearchParams();
    if (typeof categoryId === "number") params.set("categoryId", String(categoryId));
    if (q) params.set("q", q);
    const qs = params.toString();
    return api<ShopProduct[]>(`/shop/products${qs ? `?${qs}` : ""}`);
  }, [api, categoryId, q]);

  // "No category" is filtered client-side (the API has no filter for null).
  const list = (products.data ?? []).filter((p) => categoryId !== "none" || p.categoryId === null);
  // A new filter or search starts again at page 1; paginate() keeps the page in range after a delete.
  useEffect(() => setPage(0), [categoryId, q]);
  const paged = paginate(list, page, PAGE_SIZE);

  function goToPage(p: number) {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleVisible(p: ShopProduct) {
    setToggling(p.id);
    setActionError(null);
    const next = !p.visible;
    products.setData((d) => d?.map((x) => (x.id === p.id ? { ...x, visible: next } : x)) ?? d);
    try {
      const updated = await api<ShopProduct>(`/shop/products/${p.id}`, { method: "PATCH", body: { visible: next } });
      products.setData((d) => d?.map((x) => (x.id === p.id ? updated : x)) ?? d);
    } catch (err) {
      products.setData((d) => d?.map((x) => (x.id === p.id ? { ...x, visible: p.visible } : x)) ?? d);
      setActionError(errorMessage(err));
    } finally {
      setToggling(null);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api<void>(`/shop/products/${toDelete.id}`, { method: "DELETE" });
      products.setData((d) => d?.filter((x) => x.id !== toDelete.id) ?? d);
      setToDelete(null);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  const chips: { key: number | "none" | null; label: string }[] = [
    { key: null, label: "ទាំងអស់" },
    ...(categories.data ?? []).map((c) => ({ key: c.id, label: c.name })),
    ...((categories.data?.length ?? 0) > 0 ? [{ key: "none" as const, label: "គ្មានប្រភេទ" }] : []),
  ];

  return (
    <div className="flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={pageTitle}>ផលិតផល</h1>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-2 transition-colors duration-state-change ease-state-change focus-within:border-light-primary sm:w-56 sm:flex-none"
          >
            <Icon name="search" className="shrink-0 text-[20px] text-light-on-surface-variant" />
            <input
              type="search"
              aria-label="ស្វែងរកផលិតផល"
              placeholder="ស្វែងរកផលិតផល"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-on-surface-variant"
            />
          </form>
          <Link href="/products/new" className={cn(btnPrimary, "px-5 py-2.5")}>
            + បន្ថែមផលិតផល
          </Link>
        </div>
      </header>

      {chips.length > 1 && (
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="ប្រភេទផលិតផល">
          {chips.map((c) => {
            const selected = categoryId === c.key;
            return (
              <button
                key={String(c.key)}
                type="button"
                aria-pressed={selected}
                onClick={() => setCategoryId(c.key)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-1.5 font-label text-label-lg transition-colors duration-state-change ease-state-change",
                  selected
                    ? "bg-light-primary text-light-on-primary"
                    : "border border-light-outline-variant/60 bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container",
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}

      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}

      {products.loading && !products.data ? (
        <Spinner />
      ) : products.error ? (
        <ErrorState message={products.error} onRetry={() => void products.reload()} />
      ) : list.length === 0 ? (
        <div className={card}>
          <EmptyState icon="local_cafe" title={q || categoryId !== null ? "រកមិនឃើញផលិតផលទេ" : "មិនទាន់មានផលិតផលទេ"}>
            {!q && categoryId === null && (
              <Link href="/products/new" className={cn(btnPrimary, "px-5 py-2.5")}>
                + បន្ថែមផលិតផល
              </Link>
            )}
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Desktop / tablet table */}
          <section aria-label="តារាងផលិតផល" className={cn(card, "hidden overflow-hidden md:block")}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-light-outline-variant/60 bg-light-surface-container-low">
                    {["រូបភាព", "ឈ្មោះ", "ប្រភេទ", "តម្លៃ", "បង្ហាញ"].map((h) => (
                      <th key={h} className="px-4 py-3.5 font-title text-label-lg text-light-on-surface-variant">
                        {h}
                      </th>
                    ))}
                    <th className="px-4 py-3.5 text-right font-title text-label-lg text-light-on-surface-variant">សកម្មភាព</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/40">
                  {paged.items.map((p) => {
                    const faded = !p.visible || p.outOfStock;
                    return (
                      <tr
                        key={p.id}
                        className={cn(
                          "transition-colors duration-state-change ease-state-change",
                          faded ? "bg-light-surface-container-low/60" : "hover:bg-light-surface-container-low/60",
                        )}
                      >
                        <td className="px-4 py-3">
                          <span className={cn("block h-12 w-12 overflow-hidden rounded-md bg-light-surface-container", faded && "opacity-60")}>
                            <ProductImage src={p.imageUrl} alt={p.name} iconSize={22} />
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-title text-title-md text-light-on-surface">{p.name}</span>
                            <StatusTag product={p} />
                          </div>
                        </td>
                        <td className="px-4 py-3 font-body text-body-md text-light-on-surface-variant">{p.categoryName ?? "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-body text-body-md text-light-on-surface tabular-nums">
                          {defaultPrice(p)}
                        </td>
                        <td className="px-4 py-3">
                          <Switch
                            checked={p.visible}
                            disabled={toggling === p.id}
                            onChange={() => void toggleVisible(p)}
                            label={`បង្ហាញ ${p.name}`}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link href={`/products/${p.id}/edit`} aria-label={`កែប្រែ ${p.name}`} className={editBtn}>
                              <Icon name="edit" className="text-[16px]" />
                              <span>កែប្រែ</span>
                            </Link>
                            <button type="button" aria-label={`លុប ${p.name}`} onClick={() => setToDelete(p)} className={deleteBtn}>
                              <Icon name="delete" className="text-[16px]" />
                              <span>លុប</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Phone cards */}
          <ul className="flex flex-col gap-3 md:hidden" aria-label="បញ្ជីផលិតផល">
            {paged.items.map((p) => {
              const faded = !p.visible || p.outOfStock;
              return (
                <li key={p.id} className={cn(card, "flex flex-col gap-3 p-3", faded && "bg-light-surface-container-low")}>
                  <div className="flex items-start gap-3">
                    <span className={cn("block h-16 w-16 shrink-0 overflow-hidden rounded-md bg-light-surface-container", faded && "opacity-60")}>
                      <ProductImage src={p.imageUrl} alt={p.name} iconSize={24} />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="font-title text-title-md text-light-on-surface">{p.name}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">{p.categoryName ?? "គ្មានប្រភេទ"}</span>
                      <span className="font-body text-body-md text-light-on-surface tabular-nums">{defaultPrice(p)}</span>
                      <StatusTag product={p} />
                    </div>
                    <Switch
                      checked={p.visible}
                      disabled={toggling === p.id}
                      onChange={() => void toggleVisible(p)}
                      label={`បង្ហាញ ${p.name}`}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 border-t border-light-outline-variant/40 pt-2">
                    <Link href={`/products/${p.id}/edit`} className={editBtn}>
                      <Icon name="edit" className="text-[16px]" />
                      <span>កែប្រែ</span>
                    </Link>
                    <button type="button" onClick={() => setToDelete(p)} className={deleteBtn}>
                      <Icon name="delete" className="text-[16px]" />
                      <span>លុប</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <Pagination page={paged.page} totalPages={paged.totalPages} onChange={goToPage} />
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="លុបផលិតផលនេះ?"
        description={
          toDelete ? (
            <>
              <span className="font-title text-light-on-surface">{toDelete.name}</span> — សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ
            </>
          ) : undefined
        }
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          setToDelete(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}

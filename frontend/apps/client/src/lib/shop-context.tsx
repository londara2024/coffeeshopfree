"use client";

import { ApiError, apiFetch, type PublicShop } from "@mb/ui";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type ShopState =
  | { status: "loading" }
  | { status: "ready"; shop: PublicShop }
  | { status: "error"; error: ApiError };

interface MenuFilter {
  category: number | "all";
  query: string;
  /** 0-based menu page */
  page: number;
}

interface ShopContextValue {
  slug: string;
  state: ShopState;
  /** Re-fetch the shop. `silent` keeps the current data on screen while loading. */
  reload: (silent?: boolean) => void;
  /** Menu filter lives here so it survives navigating to a product and back.
   *  Changing the category or search goes back to the first page. */
  filter: MenuFilter;
  setFilter: (f: Partial<MenuFilter>) => void;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const [state, setState] = useState<ShopState>({ status: "loading" });
  const [filter, setFilterState] = useState<MenuFilter>({ category: "all", query: "", page: 0 });
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(
    (silent: boolean) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      if (!silent) setState({ status: "loading" });
      apiFetch<PublicShop>(`/public/shops/${encodeURIComponent(slug)}`, { signal: ctrl.signal })
        .then((shop) => {
          if (!ctrl.signal.aborted) setState({ status: "ready", shop });
        })
        .catch((err: unknown) => {
          if (ctrl.signal.aborted) return;
          const error = err instanceof ApiError ? err : new ApiError(0, { error: "UNKNOWN" });
          // A failed silent refresh keeps showing the menu we already have.
          setState((prev) => (silent && prev.status === "ready" && error.status !== 404 ? prev : { status: "error", error }));
        });
    },
    [slug],
  );

  useEffect(() => {
    load(false);
    return () => abortRef.current?.abort();
  }, [load]);

  useEffect(() => {
    if (state.status === "ready") document.title = `${state.shop.name} — ម៉ឺនុយ`;
  }, [state]);

  const setFilter = useCallback(
    (f: Partial<MenuFilter>) =>
      setFilterState((prev) => {
        const next = { ...prev, ...f };
        const narrowed = next.category !== prev.category || next.query !== prev.query;
        return narrowed && f.page === undefined ? { ...next, page: 0 } : next;
      }),
    [],
  );
  const reload = useCallback((silent = false) => load(silent), [load]);

  const value = useMemo(() => ({ slug, state, reload, filter, setFilter }), [slug, state, reload, filter, setFilter]);
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShopContext(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShopContext must be used inside <ShopProvider>");
  return ctx;
}

/** The loaded shop, or null while loading / on error. */
export function useShopOrNull(): PublicShop | null {
  const { state } = useShopContext();
  return state.status === "ready" ? state.shop : null;
}

/** For pages rendered behind <ShopGate>, where the shop is guaranteed to be loaded. */
export function useShop(): PublicShop {
  const shop = useShopOrNull();
  if (!shop) throw new Error("useShop called before the shop was loaded");
  return shop;
}

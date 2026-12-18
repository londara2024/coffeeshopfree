"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { usePersistentState } from "./storage";

interface FavoritesContextValue {
  ids: number[];
  ready: boolean;
  isFavorite: (productId: number) => boolean;
  toggle: (productId: number) => void;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);
const EMPTY: number[] = [];

function parseIds(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  return [...new Set(raw.filter((x): x is number => typeof x === "number" && Number.isInteger(x)))];
}

/** Favorites live in sessionStorage: the list disappears when the customer leaves the site. */
export function FavoritesProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const [ids, setIds, ready] = usePersistentState<number[]>("session", `mb:fav:${slug}`, EMPTY, parseIds);

  const isFavorite = useCallback((id: number) => ids.includes(id), [ids]);
  const toggle = useCallback(
    (id: number) => setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    [setIds],
  );

  const value = useMemo(() => ({ ids, ready, isFavorite, toggle }), [ids, ready, isFavorite, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error("useFavorites must be used inside <FavoritesProvider>");
  return ctx;
}

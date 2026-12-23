"use client";

import { DEFAULT_SUGAR_LEVEL, type PublicProduct } from "@mb/ui";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { buildLine, defaultSize, MAX_LINES, MAX_QTY, parseCart, resolveLine, roundUsd, type CartLine, type NewLine } from "./cart";
import { useShopOrNull } from "./shop-context";
import { usePersistentState } from "./storage";

export type AddResult = "ok" | "full" | "invalid";

interface CartContextValue {
  lines: CartLine[];
  ready: boolean;
  addLine: (input: NewLine) => AddResult;
  /** Default size, no add-ons, default sugar level (50%) when applicable. */
  quickAdd: (product: PublicProduct) => AddResult;
  setQuantity: (key: string, quantity: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const EMPTY: CartLine[] = [];

export function CartProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const [lines, setLines, ready] = usePersistentState<CartLine[]>("local", `mb:cart:${slug}`, EMPTY, parseCart);

  const addLine = useCallback(
    (input: NewLine): AddResult => {
      if (input.product.outOfStock) return "invalid";
      const line = buildLine(input);
      if (!line) return "invalid";
      const exists = lines.some((l) => l.key === line.key);
      if (!exists && lines.length >= MAX_LINES) return "full";
      setLines((prev) => {
        const i = prev.findIndex((l) => l.key === line.key);
        if (i === -1) return [...prev, line];
        const next = [...prev];
        next[i] = { ...line, quantity: Math.min(MAX_QTY, prev[i].quantity + line.quantity) };
        return next;
      });
      return "ok";
    },
    [lines, setLines],
  );

  const quickAdd = useCallback(
    (product: PublicProduct): AddResult => {
      const size = defaultSize(product);
      if (!size) return "invalid";
      return addLine({
        product,
        size: size.size,
        sugarLevel: product.hasSugarLevel ? DEFAULT_SUGAR_LEVEL : null,
        addonIds: [],
        note: null,
        quantity: 1,
      });
    },
    [addLine],
  );

  const setQuantity = useCallback(
    (key: string, quantity: number) =>
      setLines((prev) =>
        prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(MAX_QTY, Math.max(1, quantity)) } : l)),
      ),
    [setLines],
  );
  const removeLine = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), [setLines]);
  const clear = useCallback(() => setLines([]), [setLines]);

  const value = useMemo(
    () => ({ lines, ready, addLine, quickAdd, setQuantity, removeLine, clear }),
    [lines, ready, addLine, quickAdd, setQuantity, removeLine, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}

/** Cart lines re-priced against the current menu, plus display totals (the server recomputes them). */
export function useCartSummary() {
  const { lines, ready } = useCart();
  const shop = useShopOrNull();
  return useMemo(() => {
    const resolved = lines.map((l) => resolveLine(l, shop));
    let totalUsd = 0;
    let totalKhr = 0;
    let count = 0;
    for (const l of resolved) {
      totalUsd += l.lineTotalUsd;
      totalKhr += l.lineTotalKhr;
      count += l.quantity;
    }
    return {
      ready,
      lines: resolved,
      count,
      totalUsd: roundUsd(totalUsd),
      totalKhr,
      hasIssues: resolved.some((l) => l.issue !== null),
    };
  }, [lines, ready, shop]);
}

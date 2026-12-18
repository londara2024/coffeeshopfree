"use client";

import type { PublicProduct } from "@mb/ui";
import { useCallback } from "react";
import { useCart } from "./cart-context";
import { useToast } from "./toast";

export const OUT_OF_STOCK = "អស់ពីស្តុក";

/** "+" on a card / "បន្ថែម" on a favorite: add the default configuration and confirm with a toast. */
export function useQuickAdd() {
  const { quickAdd } = useCart();
  const toast = useToast();
  return useCallback(
    (product: PublicProduct) => {
      const result = quickAdd(product);
      if (result === "ok") toast(`បានបន្ថែម ${product.name}`);
      else if (result === "full") toast("ការកុម្ម៉ង់មានភេសជ្ជៈច្រើនពេកហើយ", "error");
      else toast(product.outOfStock ? OUT_OF_STOCK : "មិនអាចបន្ថែមភេសជ្ជៈនេះបានទេ", "error");
    },
    [quickAdd, toast],
  );
}

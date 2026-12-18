"use client";

import { Spinner } from "@mb/ui";
import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import { CartProvider } from "@/lib/cart-context";
import { FavoritesProvider } from "@/lib/favorites-context";
import { ShopProvider, useShopContext } from "@/lib/shop-context";
import { ToastProvider } from "@/lib/toast";
import { RetryScreen, ShopClosedScreen, ShopNotFoundScreen } from "./StatusScreen";

/** Per-shop providers. Lives in [slug]/layout so data persists across page navigation. */
export function ShopShell({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <ShopProvider slug={slug}>
      <FavoritesProvider slug={slug}>
        <CartProvider slug={slug}>
          <ToastProvider>
            <ShopGate>{children}</ShopGate>
          </ToastProvider>
        </CartProvider>
      </FavoritesProvider>
    </ShopProvider>
  );
}

/**
 * Shows loading / not found / network error / closed states instead of the page.
 * The order confirmation page is never gated: it loads its own data and must stay
 * visible even if the shop closes right after the order was sent.
 */
function ShopGate({ children }: { children: ReactNode }) {
  const segment = useSelectedLayoutSegment();
  const { state, reload } = useShopContext();

  if (segment === "order") return <>{children}</>;

  if (state.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (state.status === "error") {
    if (state.error.status === 404) return <ShopNotFoundScreen />;
    return <RetryScreen message={state.error.message} onRetry={() => reload()} />;
  }
  if (!state.shop.open) return <ShopClosedScreen />;
  return <>{children}</>;
}

"use client";

import { Spinner, type ShopCategory } from "@mb/ui";
import { ProductForm } from "@/components/ProductForm";
import { ErrorState } from "@/components/states";
import { useShop } from "@/lib/shop-context";
import { useLoad } from "@/lib/useLoad";

export default function NewProductPage() {
  const { api } = useShop();
  const { data, error, loading, reload } = useLoad(() => api<ShopCategory[]>("/shop/categories"), [api]);

  return (
    <div className="w-full max-w-6xl">
      {loading ? (
        <Spinner />
      ) : error || !data ? (
        <ErrorState message={error ?? "មានបញ្ហា"} onRetry={() => void reload()} />
      ) : (
        <ProductForm categories={data} />
      )}
    </div>
  );
}

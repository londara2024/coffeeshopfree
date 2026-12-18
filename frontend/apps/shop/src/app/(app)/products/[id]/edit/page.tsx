"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ApiError, Spinner, type ShopCategory, type ShopProduct } from "@mb/ui";
import { ProductForm } from "@/components/ProductForm";
import { ErrorState } from "@/components/states";
import { useShop } from "@/lib/shop-context";
import { btnPrimary } from "@/lib/ui";
import { useLoad } from "@/lib/useLoad";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { api } = useShop();

  const { data, error, loading, reload } = useLoad(async () => {
    if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, { error: "NOT_FOUND", message: "រកមិនឃើញផលិតផលនេះទេ" });
    const [product, categories] = await Promise.all([
      api<ShopProduct>(`/shop/products/${id}`),
      api<ShopCategory[]>("/shop/categories"),
    ]);
    return { product, categories };
  }, [api, id]);

  return (
    <div className="w-full max-w-6xl">
      {loading ? (
        <Spinner />
      ) : error || !data ? (
        <div className="flex flex-col gap-4">
          <ErrorState message={error ?? "មានបញ្ហា"} onRetry={() => void reload()} />
          <Link href="/products" className={`${btnPrimary} self-start`}>
            ត្រឡប់ទៅផលិតផល
          </Link>
        </div>
      ) : (
        <ProductForm key={data.product.id} product={data.product} categories={data.categories} />
      )}
    </div>
  );
}

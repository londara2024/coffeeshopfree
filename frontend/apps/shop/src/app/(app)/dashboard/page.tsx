"use client";

import Link from "next/link";
import { cn, formatLongDateKh, formatPrice, Icon, khmerDigits, ProductImage, Spinner, type Dashboard } from "@mb/ui";
import { SoundToggle } from "@/components/SoundToggle";
import { EmptyState, ErrorState } from "@/components/states";
import { useShop } from "@/lib/shop-context";
import { card, pageTitle } from "@/lib/ui";
import { useLoad, useOnChange } from "@/lib/useLoad";

const BAR_COLORS = ["bg-light-primary", "bg-light-primary-container", "bg-light-secondary", "bg-light-secondary", "bg-light-secondary"];

export default function DashboardPage() {
  const { api, ordersVersion, shop } = useShop();
  const { data, error, loading, reload } = useLoad(() => api<Dashboard>("/shop/dashboard"), [api]);

  // Refresh numbers silently when new orders arrive.
  useOnChange(ordersVersion, () => void reload({ silent: true }));

  const max = data?.topProducts.reduce((m, p) => Math.max(m, p.quantity), 0) ?? 0;

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className={pageTitle}>ផ្ទាំងគ្រប់គ្រង</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{formatLongDateKh()}</p>
        </div>
        <SoundToggle />
      </header>

      {loading && !data ? (
        <Spinner />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : data ? (
        <>
          <section aria-label="ស្ថិតិលក់" className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2">
            <article className={cn(card, "flex h-full flex-col justify-between gap-4 p-6")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-md text-light-on-surface-variant">ការលក់ថ្ងៃនេះ</h2>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
                  <Icon name="payments" className="text-[20px]" />
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <p className="break-words font-display text-display-lg-mobile text-light-on-surface tabular-nums">
                  {formatPrice(data.today.totalUsd, data.today.totalKhr)}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                  {khmerDigits(data.today.orderCount)} ការកុម្ម៉ង់
                </p>
              </div>
            </article>

            <article className={cn(card, "flex h-full flex-col justify-between gap-4 p-6")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-md text-light-on-surface-variant">សរុបប្រចាំខែ</h2>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
                  <Icon name="calendar_month" className="text-[20px]" />
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <p className="break-words font-display text-display-lg-mobile text-light-on-surface tabular-nums">
                  {formatPrice(data.month.totalUsd, data.month.totalKhr)}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                  {khmerDigits(data.month.orderCount)} ការកុម្ម៉ង់
                </p>
              </div>
            </article>
          </section>

          {shop.planStatus !== "CLOSED" && data.activeOrderCount > 0 && (
            <Link
              href="/orders"
              className={cn(
                card,
                "flex items-center justify-between gap-3 px-5 py-4 transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low",
              )}
            >
              <span className="flex items-center gap-3">
                <Icon name="receipt_long" className="text-[22px] text-light-primary" />
                <span className="font-title text-title-md text-light-on-surface">
                  {khmerDigits(data.activeOrderCount)} ការកុម្ម៉ង់កំពុងរង់ចាំ
                </span>
              </span>
              <Icon name="chevron_right" className="text-light-on-surface-variant" />
            </Link>
          )}

          <section aria-labelledby="bestsellers-heading" className={cn(card, "flex flex-col gap-5 p-6")}>
            <h2 id="bestsellers-heading" className="font-title text-title-lg text-light-on-surface">
              ភេសជ្ជៈលក់ដាច់បំផុត
            </h2>
            {data.topProducts.length === 0 ? (
              <EmptyState icon="local_cafe" title="មិនទាន់មានការលក់ក្នុងខែនេះទេ" />
            ) : (
              <ol className="flex flex-col gap-4">
                {data.topProducts.slice(0, 5).map((p, i) => (
                  <li key={`${p.productId ?? p.productName}-${i}`} className="flex items-center gap-4">
                    <span
                      className={cn(
                        "w-6 shrink-0 text-center font-headline text-title-md tabular-nums",
                        i === 0 ? "text-light-primary" : "text-light-on-surface-variant",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-light-surface-container">
                      <ProductImage src={p.imageUrl} alt={p.productName} iconSize={20} />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-title text-title-md text-light-on-surface">{p.productName}</span>
                        <span className="font-headline text-label-lg text-light-on-surface tabular-nums">{p.quantity}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-light-surface-container">
                        <div
                          className={cn("h-full rounded-full", BAR_COLORS[i])}
                          style={{ width: `${max ? Math.max(4, (p.quantity / max) * 100) : 0}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

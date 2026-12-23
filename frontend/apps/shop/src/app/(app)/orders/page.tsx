"use client";

import { useState } from "react";
import { cn, ErrorBanner, formatDateKh, Icon, Spinner, toIsoDate, type ShopOrder, type ShopOrderList } from "@mb/ui";
import { OrderCard, type OrderAction } from "@/components/OrderCard";
import { EmptyState, ErrorState } from "@/components/states";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useShop } from "@/lib/shop-context";
import { pageTitle } from "@/lib/ui";
import { useDebounced, useLoad, useOnChange } from "@/lib/useLoad";
import { errorMessage } from "@/lib/validation";

/** "2026-12-21" → local Date (not UTC midnight, which can be the day before). */
function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

type Tab = "ALL" | "ACTIVE" | "COMPLETED";
const TABS: { key: Tab; label: string; count: keyof ShopOrderList["counts"] }[] = [
  { key: "ALL", label: "ទាំងអស់", count: "all" },
  { key: "ACTIVE", label: "កំពុងធ្វើ", count: "active" },
  { key: "COMPLETED", label: "បានបញ្ចប់", count: "completed" },
];

export default function OrdersPage() {
  const { api, ordersVersion, refreshBadge } = useShop();
  const today = toIsoDate();
  const [date, setDate] = useState(today);
  const [tab, setTab] = useState<Tab>("ALL");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 350);
  const [busy, setBusy] = useState<{ id: number; field: "status" | "paid" } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const { data, setData, error, loading, reload } = useLoad(() => {
    const params = new URLSearchParams({ date, status: tab });
    if (q) params.set("q", q);
    return api<ShopOrderList>(`/shop/orders?${params}`);
  }, [api, date, tab, q]);

  // Live refresh when the poller sees new orders (only matters for today).
  useOnChange(ordersVersion, () => {
    if (date === today) void reload({ silent: true });
  });

  async function update(order: ShopOrder, patch: OrderAction) {
    setBusy({ id: order.id, field: patch.paid !== undefined ? "paid" : "status" });
    setActionError(null);
    try {
      const updated = await api<ShopOrder>(`/shop/orders/${order.id}`, { method: "PATCH", body: patch });
      setData((d) => (d ? { ...d, orders: d.orders.map((o) => (o.id === updated.id ? updated : o)) } : d));
      if (patch.status) {
        refreshBadge();
        void reload({ silent: true }); // counts + tab membership
      }
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const isToday = date === today;

  return (
    <div className="flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={pageTitle}>ការកុម្ម៉ង់</h1>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-sm transition-colors duration-state-change ease-state-change focus-within:border-light-primary">
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger
                aria-label="ជ្រើសរើសកាលបរិច្ឆេទ"
                className={cn(
                  "inline-flex items-center gap-2 rounded-full py-2.5 pl-4 font-label text-label-lg text-light-on-surface outline-none hover:bg-light-surface-container-low",
                  isToday ? "pr-4" : "pr-1",
                )}
              >
                <Icon name="calendar_today" className="text-[18px] text-light-primary" />
                <span className="tabular-nums">{isToday ? "ថ្ងៃនេះ" : formatDateKh(`${date}T00:00:00`)}</span>
                {isToday && <Icon name="expand_more" className="text-[18px] text-light-on-surface-variant" />}
              </PopoverTrigger>
              <PopoverContent align="start" className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={fromIsoDate(date)}
                  defaultMonth={fromIsoDate(date)}
                  disabled={{ after: new Date() }}
                  onSelect={(d) => {
                    if (d) setDate(toIsoDate(d));
                    setPickerOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
            {!isToday && (
              <button
                type="button"
                onClick={() => setDate(today)}
                aria-label="ត្រឡប់ទៅថ្ងៃនេះ"
                className="mr-2 inline-flex items-center rounded-full p-0.5 text-light-on-surface-variant hover:text-light-on-surface"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            )}
          </div>

          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-2.5 transition-colors duration-state-change ease-state-change focus-within:border-light-primary sm:w-64 sm:flex-none"
          >
            <Icon name="search" className="shrink-0 text-[20px] text-light-on-surface-variant" />
            <input
              type="search"
              aria-label="ស្វែងរកលេខទូរស័ព្ទ"
              placeholder="ស្វែងរកលេខទូរស័ព្ទ"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-on-surface-variant tabular-nums"
            />
          </form>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="តម្រងស្ថានភាព">
        {TABS.map((t) => {
          const selected = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(t.key)}
              className={cn(
                "rounded-full px-4 py-1.5 font-label text-label-lg transition-colors duration-state-change ease-state-change",
                selected
                  ? "bg-light-primary text-light-on-primary"
                  : "border border-light-outline-variant/60 bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container",
              )}
            >
              {t.label}
              {data ? ` (${data.counts[t.count]})` : ""}
            </button>
          );
        })}
      </div>

      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : data && data.orders.length === 0 ? (
        <EmptyState icon="receipt_long" title={q ? "រកមិនឃើញការកុម្ម៉ង់ទេ" : "មិនមានការកុម្ម៉ង់ទេ"}>
          {isToday && !q && (
            <p className="font-body text-body-md text-light-on-surface-variant">
              ការកុម្ម៉ង់ថ្មីនឹងបង្ហាញនៅទីនេះដោយស្វ័យប្រវត្តិ
            </p>
          )}
        </EmptyState>
      ) : data ? (
        <section
          aria-label="បញ្ជីការកុម្ម៉ង់"
          aria-busy={loading}
          className={cn(
            "grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3",
            loading && "opacity-70 transition-opacity",
          )}
        >
          {data.orders.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              busy={busy?.id === o.id ? busy.field : null}
              onUpdate={(patch) => void update(o, patch)}
            />
          ))}
        </section>
      ) : null}
    </div>
  );
}

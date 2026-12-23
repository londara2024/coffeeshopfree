"use client";

import {
  ApiError,
  ErrorBanner,
  Icon,
  Pagination,
  Spinner,
  apiFetch,
  cn,
  formatDateTimeKh,
  formatPrice,
  khmerDigits,
  paginate,
  ORDER_STATUS_LABEL,
  type OrderLookupRequest,
  type OrderStatus,
  type PublicOrder,
} from "@mb/ui";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BackToMenuPill, DesktopHeader, MobileTitleHeader, primaryPillClass } from "@/components/Headers";
import { isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/phone";
import { useShopContext, useShopOrNull } from "@/lib/shop-context";
import { readStored, writeStored } from "@/lib/storage";

const TITLE = "ប្រវត្តិការកុម្ម៉ង់";
const PAGE_SIZE = 10;
const ORDER_NO_ERROR = "សូមបញ្ចូលលេខកុម្ម៉ង់ (ឧ. ១០២៤)";

/** "#១០២៤" / " 1024 " → 1024; null when it isn't a number. */
function parseOrderNo(input: string): number | null {
  const digits = normalizePhone(input).replace(/^#/, "");
  return /^\d{1,8}$/.test(digits) ? Number(digits) : null;
}

const STATUS_CHIP: Record<OrderStatus, string> = {
  NEW: "bg-light-primary-container/30 text-light-primary",
  PREPARING: "bg-light-tertiary-container/40 text-light-on-surface",
  COMPLETED: "bg-success-container text-on-success-container",
  CANCELLED: "bg-light-error-container/60 text-light-error",
};

type Result = { status: "idle" } | { status: "loading" } | { status: "done"; orders: PublicOrder[] };

/** Search by one thing at a time: the phone used when ordering, or an order number. */
type Mode = "phone" | "orderNo";
const MODES: { key: Mode; label: string; icon: string }[] = [
  { key: "phone", label: "លេខទូរស័ព្ទ", icon: "call" },
  { key: "orderNo", label: "លេខកុម្ម៉ង់", icon: "tag" },
];

/**
 * Customer order history: search by the phone used when ordering (→ that phone's orders at this
 * shop) or by an order number (#1024 → that order). One input, with a switch between the two. The last lookup is kept for this browser tab, so
 * coming back from an order's page shows the list again.
 * Like the order page, it isn't gated on the shop loading (ShopShell skips /order), so it still
 * works when the shop is closed; the header fills in once the shop has loaded.
 */
export default function OrderHistoryPage() {
  const shop = useShopOrNull();
  const { slug } = useShopContext();
  const lookupKey = `mb:orderLookup:${slug}`;

  const [mode, setMode] = useState<Mode>("phone");
  const [phone, setPhone] = useState("");
  const [orderNo, setOrderNo] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>({ status: "idle" });
  const [page, setPage] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  async function lookup(req: OrderLookupRequest) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setApiError(null);
    setResult({ status: "loading" });
    try {
      const orders = await apiFetch<PublicOrder[]>(`/public/shops/${encodeURIComponent(slug)}/orders/lookup`, {
        method: "POST",
        body: req,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      writeStored("session", lookupKey, req);
      setPage(0);
      setResult({ status: "done", orders });
    } catch (err) {
      if (ctrl.signal.aborted) return;
      const error = err instanceof ApiError ? err : new ApiError(0, {});
      setApiError(error.fields?.phone ?? error.fields?.orderNo ?? error.message);
      setResult({ status: "idle" });
    }
  }

  // Start from: the last lookup in this tab; else ?no= from an order page (order-number search),
  // else the phone saved at checkout (phone search).
  useEffect(() => {
    const saved = readStored("local", "mb:customer") as { phone?: unknown } | undefined;
    if (typeof saved?.phone === "string") setPhone(saved.phone);
    const last = readStored("session", lookupKey) as Partial<OrderLookupRequest> | undefined;
    if (last && typeof last.phone === "string") {
      setMode("phone");
      setPhone(last.phone);
      void lookup({ phone: last.phone });
    } else if (last && typeof last.orderNo === "number") {
      setMode("orderNo");
      setOrderNo(String(last.orderNo));
      void lookup({ orderNo: last.orderNo });
    } else {
      const no = new URLSearchParams(window.location.search).get("no");
      if (no && parseOrderNo(no) !== null) {
        setMode("orderNo");
        setOrderNo(no);
      }
    }
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookupKey]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setInputError(null);
    setApiError(null);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === "phone") {
      const p = normalizePhone(phone);
      if (!isValidPhone(p)) return setInputError(PHONE_ERROR);
      setInputError(null);
      void lookup({ phone: p });
    } else {
      const no = parseOrderNo(orderNo);
      if (no === null) return setInputError(ORDER_NO_ERROR);
      setInputError(null);
      void lookup({ orderNo: no });
    }
  };
  const current = MODES.find((m) => m.key === mode)!;

  const paged = result.status === "done" ? paginate(result.orders, page, PAGE_SIZE) : null;
  const goToPage = (p: number) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <MobileTitleHeader backHref={`/${slug}`} title={TITLE} />
      <DesktopHeader slug={slug} name={shop?.name ?? ""} logoUrl={shop?.logoUrl}>
        <BackToMenuPill slug={slug} />
      </DesktopHeader>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-page-margin pt-3 pb-10 md:max-w-3xl md:gap-6 md:px-8 md:py-8">
        <h1 className="hidden font-title text-headline-md text-light-on-surface md:block">{TITLE}</h1>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-col gap-4 rounded-xl border border-light-outline-variant/50 bg-light-surface-container-lowest p-4 shadow-sm md:p-6"
        >
          <p className="font-body text-body-md text-light-on-surface-variant">
            ស្វែងរកការកុម្ម៉ង់របស់អ្នក តាមលេខទូរស័ព្ទដែលអ្នកប្រើពេលកុម្ម៉ង់ ឬតាមលេខកុម្ម៉ង់
          </p>
          <div role="radiogroup" aria-label="ស្វែងរកតាម" className="flex gap-1 self-start rounded-full bg-light-surface-container p-1">
            {MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={mode === m.key}
                onClick={() => switchMode(m.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-label text-label-lg transition-colors duration-state-change ease-state-change",
                  mode === m.key ? "bg-light-primary text-light-on-primary shadow-sm" : "text-light-on-surface-variant hover:text-light-on-surface",
                )}
              >
                <Icon name={m.icon} className="text-[18px]!" />
                {m.label}
              </button>
            ))}
          </div>
          <Field label={current.label} icon={current.icon} error={inputError}>
            {mode === "phone" ? (
              <input
                key="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="012 345 678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={!!inputError}
                className="w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-on-surface-variant focus:outline-none"
              />
            ) : (
              <input
                key="orderNo"
                type="text"
                inputMode="numeric"
                placeholder="១០២៤"
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                aria-invalid={!!inputError}
                className="w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-on-surface-variant focus:outline-none"
              />
            )}
          </Field>
          {apiError && <ErrorBanner>{apiError}</ErrorBanner>}
          <button type="submit" disabled={result.status === "loading"} className={cn(primaryPillClass, "w-full md:w-auto md:self-end")}>
            {result.status === "loading" ? "កំពុងស្វែងរក…" : "មើលការកុម្ម៉ង់"}
          </button>
        </form>

        {result.status === "loading" && <Spinner />}

        {paged && (
          <section aria-label="បញ្ជីការកុម្ម៉ង់" className="flex flex-col gap-3 md:gap-4">
            <p className="font-body text-body-md text-light-on-surface-variant">
              {paged.items.length === 0
                ? "មិនទាន់មានការកុម្ម៉ង់ជាមួយលេខទូរស័ព្ទនេះទេ"
                : `ការកុម្ម៉ង់ចំនួន ${khmerDigits(result.status === "done" ? result.orders.length : 0)}`}
            </p>
            {paged.items.map((o) => (
              <OrderRow key={o.token} order={o} slug={slug} />
            ))}
            <Pagination page={paged.page} totalPages={paged.totalPages} onChange={goToPage} className="justify-center" />
          </section>
        )}
      </main>
    </div>
  );
}

function Field({ label, icon, error, children }: { label: string; icon: string; error: string | null; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label text-label-lg text-light-on-surface">{label}</span>
      <span
        className={cn(
          "flex items-center gap-2.5 rounded-lg border bg-light-surface-container-lowest px-3.5 py-3 transition-colors duration-state-change ease-state-change md:py-2.5",
          error ? "border-light-error" : "border-light-outline-variant focus-within:border-light-primary",
        )}
      >
        <Icon name={icon} className="shrink-0 text-[20px]! text-light-on-surface-variant" />
        {children}
      </span>
      {error && <span className="font-body text-body-sm text-light-error">{error}</span>}
    </label>
  );
}

function OrderRow({ order, slug }: { order: PublicOrder; slug: string }) {
  const items = order.items.map((i) => `${i.productName} × ${khmerDigits(i.quantity)}`).join(", ");
  return (
    <Link
      href={`/${slug}/order/${encodeURIComponent(order.token)}`}
      className="flex items-center gap-3 rounded-xl border border-light-outline-variant/50 bg-light-surface-container-lowest p-4 shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low md:gap-4"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-headline text-title-md text-light-on-surface tabular-nums">#{khmerDigits(order.orderNo)}</span>
          <span className={cn("rounded-full px-2.5 py-0.5 font-label text-label-md", STATUS_CHIP[order.status])}>
            {ORDER_STATUS_LABEL[order.status]}
          </span>
        </div>
        <p className="truncate font-body text-body-sm text-light-on-surface-variant">{items}</p>
        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">{formatDateTimeKh(order.createdAt)}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-title text-title-md text-light-primary tabular-nums">{formatPrice(order.totalUsd, order.totalKhr)}</span>
        <Icon name="chevron_right" className="text-[20px]! text-light-on-surface-variant" />
      </div>
    </Link>
  );
}

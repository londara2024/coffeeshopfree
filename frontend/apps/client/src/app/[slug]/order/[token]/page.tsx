"use client";

import { ApiError, Icon, Spinner, apiFetch, cn, formatKhr, formatPrice, formatUsd, type OrderStatus, type PublicOrder } from "@mb/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { DesktopHeader, primaryPillClass } from "@/components/Headers";
import { IconIllustration, RetryScreen, StatusScreen } from "@/components/StatusScreen";
import { useShopOrNull } from "@/lib/shop-context";

type State = { status: "loading" } | { status: "ready"; order: PublicOrder } | { status: "error"; error: ApiError };

/** The order page follows the order's progress itself (no Telegram needed): it re-reads the
 *  status every 10 s while the tab is visible, until the shop completes or cancels the order. */
const POLL_MS = 10_000;
const isFinal = (s: OrderStatus) => s === "COMPLETED" || s === "CANCELLED";

export default function OrderPage() {
  const { slug, token } = useParams<{ slug: string; token: string }>();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ status: "loading" });
    apiFetch<PublicOrder>(`/public/orders/${encodeURIComponent(token)}`, { signal: ctrl.signal })
      .then((order) => !ctrl.signal.aborted && setState({ status: "ready", order }))
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setState({ status: "error", error: err instanceof ApiError ? err : new ApiError(0, {}) });
      });
    return () => ctrl.abort();
  }, [token, attempt]);

  const liveStatus = state.status === "ready" ? state.order.status : null;
  useEffect(() => {
    if (!liveStatus || isFinal(liveStatus)) return;
    const ctrl = new AbortController();
    const id = window.setInterval(() => {
      if (document.hidden) return;
      apiFetch<PublicOrder>(`/public/orders/${encodeURIComponent(token)}`, { signal: ctrl.signal })
        .then((order) => !ctrl.signal.aborted && setState({ status: "ready", order }))
        .catch(() => {}); // a failed refresh keeps showing what we have; the next tick tries again
    }, POLL_MS);
    return () => {
      window.clearInterval(id);
      ctrl.abort();
    };
  }, [token, liveStatus]);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (state.status === "error") {
    if (state.error.status === 404) {
      return (
        <StatusScreen illustration={<IconIllustration name="receipt_long" />} title="រកមិនឃើញការកុម្ម៉ង់នេះទេ" body="សូមពិនិត្យតំណភ្ជាប់ម្តងទៀត">
          <Link href={`/${slug}`} className={primaryPillClass}>
            ត្រឡប់ទៅម៉ឺនុយ
          </Link>
        </StatusScreen>
      );
    }
    return <RetryScreen message={state.error.message} onRetry={retry} />;
  }
  return <Confirmation order={state.order} slug={slug} />;
}

function Confirmation({ order, slug }: { order: PublicOrder; slug: string }) {
  const shop = useShopOrNull();
  const menuSlug = order.shop.slug || slug;
  const qrUrl = order.paymentMethod === "KHQR" ? order.shop.paymentQrUrl : null;

  const header = <DesktopHeader slug={menuSlug} name={order.shop.name} logoUrl={shop?.logoUrl} />;

  const badge = (
    <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2.5 rounded-full border border-light-outline-variant/50 bg-light-surface-container px-4 py-1.5">
      <span className="font-headline text-title-md text-light-on-surface tabular-nums">#{order.orderNo}</span>
      <span className="text-light-outline-variant" aria-hidden="true">
        ·
      </span>
      <span className="font-title text-title-md text-light-primary tabular-nums">{formatPrice(order.totalUsd, order.totalKhr)}</span>
    </div>
  );

  const actions = (
    <div className="flex w-full flex-col items-center gap-3 pt-2">
      <div className="flex flex-wrap items-center justify-center gap-1">
        <Link
          href={`/${menuSlug}`}
          className="inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2.5 font-label text-label-lg text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
        >
          ត្រឡប់ទៅម៉ឺនុយ
        </Link>
        <Link
          href={`/${menuSlug}/order?no=${order.orderNo}`}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 font-label text-label-lg text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
        >
          <Icon name="history" className="text-[18px]!" />
          <span>ប្រវត្តិការកុម្ម៉ង់</span>
        </Link>
      </div>
    </div>
  );

  if (!qrUrl) {
    // Cash (design 6), or KHQR chosen but the shop has no QR image any more.
    return (
      <Page header={header}>
        <section className="flex w-full max-w-md flex-col items-center gap-5 text-center md:max-w-lg md:rounded-2xl md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:p-10 md:shadow-sm">
          <SuccessIcon />
          <div className="flex flex-col items-center gap-2 md:gap-2.5">
            <Title />
            {badge}
          </div>
          <p className="max-w-xs font-body text-body-md text-pretty text-light-on-surface-variant md:max-w-sm">
            {order.paymentMethod === "CASH"
              ? "សូមបង់ប្រាក់នៅហាង ពេលមកយកភេសជ្ជៈ"
              : "សូមបង់ប្រាក់តាម KHQR / ABA នៅហាង ពេលមកយកភេសជ្ជៈ"}
          </p>
          <OrderProgress status={order.status} />
          {actions}
        </section>
      </Page>
    );
  }

  // KHQR (designs khqr / khqr_web): stacked on mobile, two columns on web.
  return (
    <Page header={header} compact>
      <section className="grid w-full max-w-md grid-cols-1 items-center gap-4 text-center md:max-w-3xl md:grid-cols-12 md:gap-x-8 md:gap-y-4 md:rounded-2xl md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:p-8 md:text-left md:shadow-sm">
        <div className="flex flex-col items-center gap-4 md:col-span-7 md:row-start-1 md:items-start">
          <SuccessIcon small />
          <div className="flex flex-col items-center gap-1.5 md:items-start md:gap-2">
            <Title />
            {badge}
          </div>
          <p className="hidden font-body text-body-md text-pretty text-light-on-surface-variant md:block">
            សូមស្កេន KHQR នៅខាងស្តាំដើម្បីបង់ប្រាក់តាមកម្មវិធីធនាគាររបស់អ្នក។
          </p>
          <OrderProgress status={order.status} />
        </div>
        <div className="flex justify-center md:col-span-5 md:col-start-8 md:row-span-2 md:row-start-1">
          <KhqrCard qrUrl={qrUrl} shopName={order.shop.name} usd={order.totalUsd} khr={order.totalKhr} />
        </div>
        <div className="md:col-span-7 md:row-start-2">{actions}</div>
      </section>
    </Page>
  );
}

function Page({ header, compact, children }: { header: ReactNode; compact?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {header}
      <main className={cn("flex flex-1 items-center justify-center px-page-margin md:p-8", compact ? "py-6" : "py-10")}>
        {children}
      </main>
    </div>
  );
}

function Title() {
  return <h1 className="font-title text-display-lg-mobile text-balance text-light-on-surface md:text-headline-md">បានផ្ញើការកុម្ម៉ង់ហើយ!</h1>;
}

function SuccessIcon({ small }: { small?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full bg-success-container text-on-success-container shadow-sm",
        small ? "h-16 w-16" : "h-20 w-20",
      )}
    >
      <Icon name="check_circle" className={small ? "text-[34px]!" : "text-[42px]!"} />
    </div>
  );
}

function KhqrCard({ qrUrl, shopName, usd, khr }: { qrUrl: string; shopName: string; usd: number; khr: number }) {
  return (
    <section
      aria-label="KHQR ស្កេនដើម្បីបង់ប្រាក់"
      className="w-full max-w-xs overflow-hidden rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest text-center shadow-sm"
    >
      <div className="flex items-center justify-center bg-khqr-red px-4 py-2.5 text-on-khqr-red">
        <span className="font-headline text-title-lg tracking-wider">KHQR</span>
      </div>
      <div className="flex flex-col items-center gap-2.5 p-4">
        <div className="rounded-lg border border-light-outline-variant/40 bg-light-surface-container-lowest p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrUrl} alt={`${shopName} KHQR`} className="h-44 w-44 object-contain md:h-48 md:w-48" />
        </div>
        <p className="font-headline text-title-md text-light-on-surface">{shopName}</p>
        <div className="flex flex-col items-center">
          <p className="font-headline text-headline-md text-light-primary tabular-nums">{formatUsd(usd)}</p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">{formatKhr(khr)}</p>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">ស្កេនដើម្បីបង់ប្រាក់</p>
      </div>
    </section>
  );
}

const STEPS: { status: OrderStatus; label: string; icon: string }[] = [
  { status: "NEW", label: "ហាងបានទទួល", icon: "receipt_long" },
  { status: "PREPARING", label: "កំពុងធ្វើ", icon: "coffee_maker" },
  { status: "COMPLETED", label: "រួចរាល់", icon: "check_circle" },
];

/** Live order progress: received → preparing → ready, or a cancelled notice. */
function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <p
        role="status"
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-light-error-container/60 px-4 py-3 font-body text-body-md text-light-error"
      >
        <Icon name="cancel" className="shrink-0 text-[20px]!" />
        <span>ហាងបានបោះបង់ការកុម្ម៉ង់នេះ</span>
      </p>
    );
  }
  const current = STEPS.findIndex((s) => s.status === status);
  return (
    <ol aria-label="ដំណើរការនៃការកុម្ម៉ង់" className="flex w-full items-start justify-between gap-1">
      {STEPS.map((step, i) => {
        const done = i <= current;
        const active = i === current;
        return (
          <li key={step.status} className="flex flex-1 flex-col items-center gap-1.5 text-center" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-state-change ease-state-change",
                done ? "bg-light-primary text-light-on-primary" : "bg-light-surface-container-high text-light-outline",
                active && status !== "COMPLETED" && "animate-pulse",
              )}
            >
              <Icon name={step.icon} className="text-[20px]!" />
            </span>
            <span className={cn("font-label text-label-md", done ? "text-light-on-surface" : "text-light-on-surface-variant")}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

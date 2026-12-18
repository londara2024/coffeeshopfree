"use client";

import {
  newIdempotencyKey,
  ApiError,
  ErrorBanner,
  Icon,
  Spinner,
  apiFetch,
  cn,
  formatPrice,
  type CreateOrderRequest,
  type OrderType,
  type PaymentMethod,
  type PublicOrder,
} from "@mb/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { CartLineItem } from "@/components/CartLineItem";
import { BackToMenuPill, DesktopHeader, MobileTitleHeader, primaryPillClass } from "@/components/Headers";
import { useCart, useCartSummary } from "@/lib/cart-context";
import { isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/phone";
import { useShop, useShopContext } from "@/lib/shop-context";
import { usePersistentState } from "@/lib/storage";

const TITLE = "ការកុម្ម៉ង់របស់ខ្ញុំ";

interface Customer {
  name: string;
  phone: string;
}
const NO_CUSTOMER: Customer = { name: "", phone: "" };
function parseCustomer(raw: unknown): Customer | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  return { name: typeof r.name === "string" ? r.name : "", phone: typeof r.phone === "string" ? r.phone : "" };
}

export default function CartPage() {
  const shop = useShop();
  const { slug, reload } = useShopContext();
  const router = useRouter();
  const { clear } = useCart();
  const summary = useCartSummary();

  // Name/phone are remembered on this device so repeat customers don't retype them.
  const [customer, setCustomer] = usePersistentState<Customer>("local", "mb:customer", NO_CUSTOMER, parseCustomer);
  const [orderType, setOrderType] = useState<OrderType>("DINE_IN");
  const [payment, setPayment] = useState<PaymentMethod>("CASH");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const phoneRef = useRef<HTMLInputElement>(null);
  const idemKey = useRef<string | null>(null);

  const canKhqr = !!shop.paymentQrUrl;
  const paymentMethod: PaymentMethod = canKhqr ? payment : "CASH";

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || summary.lines.length === 0) return;
    setApiError(null);
    if (summary.hasIssues) {
      setApiError("សូមដកភេសជ្ជៈដែលមិនមានចេញពីការកុម្ម៉ង់ជាមុនសិន");
      return;
    }
    const phone = normalizePhone(customer.phone);
    if (!isValidPhone(phone)) {
      setPhoneError(PHONE_ERROR);
      phoneRef.current?.focus();
      return;
    }
    setPhoneError(null);

    const body: CreateOrderRequest = {
      customerName: customer.name.trim() || null,
      customerPhone: phone,
      orderType,
      paymentMethod,
      items: summary.lines.map((l) => ({
        productId: l.productId,
        size: l.size,
        sugarLevel: l.sugarLevel,
        quantity: l.quantity,
        note: l.note,
        addonIds: l.addonIds,
      })),
    };

    setSubmitting(true);
    try {
      // One key per checkout attempt: if the network drops and the customer taps again,
      // the server returns the order it already made instead of creating a second one.
      idemKey.current ??= newIdempotencyKey();
      const order = await apiFetch<PublicOrder>(`/public/shops/${encodeURIComponent(slug)}/orders`, {
        method: "POST",
        body,
        headers: { "Idempotency-Key": idemKey.current },
      });
      setSent(true);
      clear();
      router.replace(`/${slug}/order/${encodeURIComponent(order.token)}`);
    } catch (err) {
      const error = err instanceof ApiError ? err : new ApiError(0, {});
      // The server answered "no" (bad input, closed…): the next try is a new attempt with a new key.
      if (error.status >= 400 && error.status < 500) idemKey.current = null;
      setApiError(error.message);
      const fieldMsg = error.fields?.customerPhone;
      if (fieldMsg) setPhoneError(fieldMsg);
      // Shop closed or a product went out of stock: refresh the menu so the page reflects it.
      if (error.status === 423 || error.status === 400 || error.status === 409) reload(true);
      setSubmitting(false);
    }
  };

  const headers = (
    <>
      <MobileTitleHeader backHref={`/${slug}`} title={TITLE} />
      <DesktopHeader slug={slug} name={shop.name} logoUrl={shop.logoUrl}>
        <BackToMenuPill slug={slug} />
      </DesktopHeader>
    </>
  );

  if (!summary.ready || sent) {
    return (
      <div className="flex min-h-screen flex-col">
        {headers}
        <Spinner className="flex-1" />
      </div>
    );
  }

  if (summary.lines.length === 0) {
    return (
      <div className="flex min-h-screen flex-col">
        {headers}
        <main className="flex flex-1 items-center justify-center px-page-margin pb-16 md:p-8">
          <section className="flex w-full max-w-md flex-col items-center gap-5 text-center md:rounded-2xl md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:p-10 md:shadow-sm">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
              <Icon name="local_cafe" className="text-[48px]!" />
            </div>
            <p className="max-w-xs font-title text-title-md text-balance text-light-on-surface-variant md:text-title-lg md:text-light-on-surface">
              មិនទាន់មានភេសជ្ជៈក្នុងការកុម្ម៉ង់នៅឡើយ
            </p>
            <Link href={`/${slug}`} className={primaryPillClass}>
              ត្រឡប់ទៅម៉ឺនុយ
            </Link>
          </section>
        </main>
      </div>
    );
  }

  const submitLabel = submitting ? "កំពុងផ្ញើ..." : "ផ្ញើការកុម្ម៉ង់";
  const submitClass =
    "w-full items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 font-label text-label-lg text-light-on-primary transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-[0.99] disabled:opacity-70";

  return (
    <div className="flex min-h-screen flex-col pb-24 md:pb-0">
      {headers}
      <form
        onSubmit={onSubmit}
        noValidate
        className="mx-auto flex w-full max-w-md flex-col gap-5 px-page-margin pt-4 md:max-w-5xl md:gap-6 md:px-8 md:py-8"
      >
        <h1 className="hidden font-title text-headline-md text-light-on-surface md:block">{TITLE}</h1>
        <div className="grid grid-cols-1 items-start gap-5 md:gap-8 lg:grid-cols-12">
          <section aria-label="បញ្ជីភេសជ្ជៈក្នុងការកុម្ម៉ង់" className="flex flex-col gap-3 md:gap-3.5 lg:col-span-7">
            {summary.lines.map((l) => (
              <CartLineItem key={l.key} line={l} />
            ))}
          </section>

          <aside className="flex flex-col gap-5 md:rounded-2xl md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:p-6 md:shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-light-outline-variant/50 bg-light-surface-container px-4 py-3 md:rounded-xl">
              <span className="font-title text-title-lg text-light-on-surface">សរុប</span>
              <span className="text-right font-title text-title-lg text-light-primary tabular-nums">
                {formatPrice(summary.totalUsd, summary.totalKhr)}
              </span>
            </div>

            <div role="radiogroup" aria-label="ប្រភេទការទិញ" className="grid grid-cols-2 gap-2.5">
              <OrderTypeButton active={orderType === "DINE_IN"} icon="storefront" onClick={() => setOrderType("DINE_IN")}>
                ទិញផ្ទាល
              </OrderTypeButton>
              <OrderTypeButton active={orderType === "TAKEAWAY"} icon="shopping_bag" onClick={() => setOrderType("TAKEAWAY")}>
                កាម៉ង
              </OrderTypeButton>
            </div>

            <Field label="ឈ្មោះ" htmlFor="name-input" icon="person">
              <input
                id="name-input"
                type="text"
                autoComplete="name"
                maxLength={100}
                value={customer.name}
                onChange={(e) => setCustomer((c) => ({ ...c, name: e.target.value }))}
                placeholder="ឈ្មោះរបស់អ្នក"
                className="w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none"
              />
            </Field>

            <Field label="លេខទូរស័ព្ទ" htmlFor="phone-input" icon="call" required error={phoneError}>
              <input
                id="phone-input"
                ref={phoneRef}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                maxLength={20}
                value={customer.phone}
                onChange={(e) => {
                  setCustomer((c) => ({ ...c, phone: e.target.value }));
                  if (phoneError) setPhoneError(null);
                }}
                aria-invalid={!!phoneError}
                aria-describedby={phoneError ? "phone-input-error" : undefined}
                placeholder="012 345 678"
                className="w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-on-surface-variant focus:outline-none"
              />
            </Field>

            <div className="flex flex-col gap-2.5 md:gap-2">
              <h2 id="payment-heading" className="font-title text-title-md text-light-on-surface">
                វិធីបង់ប្រាក់
              </h2>
              <div role="radiogroup" aria-labelledby="payment-heading" className="grid grid-cols-1 gap-2.5">
                <PaymentCard active={paymentMethod === "CASH"} icon="payments" onClick={() => setPayment("CASH")}>
                  សាច់ប្រាក់នៅហាង
                </PaymentCard>
                {canKhqr && (
                  <PaymentCard active={paymentMethod === "KHQR"} icon="qr_code_2" onClick={() => setPayment("KHQR")}>
                    ស្កេន KHQR / ABA
                  </PaymentCard>
                )}
              </div>
            </div>

            {apiError && <ErrorBanner>{apiError}</ErrorBanner>}

            <button type="submit" disabled={submitting} className={cn(submitClass, "hidden shadow-sm md:flex")}>
              {submitLabel}
            </button>
          </aside>
        </div>

        <div className="fixed bottom-4 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-page-margin md:hidden">
          <button type="submit" disabled={submitting} className={cn(submitClass, "flex shadow-lg")}>
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

function OrderTypeButton({ active, icon, onClick, children }: { active: boolean; icon: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-3 font-label text-label-lg transition-colors duration-state-change ease-state-change active:scale-95 md:py-2.5",
        active
          ? "bg-light-primary text-light-on-primary shadow-sm"
          : "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container",
      )}
    >
      <Icon name={icon} className="text-[18px]!" />
      <span>{children}</span>
    </button>
  );
}

function PaymentCard({ active, icon, onClick, children }: { active: boolean; icon: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg p-3.5 text-left transition-colors duration-state-change ease-state-change md:p-3",
        active
          ? "border-2 border-light-primary bg-light-surface-container-low"
          : "border border-light-outline-variant/60 bg-light-surface-container-lowest hover:bg-light-surface-container-low",
      )}
    >
      <span className="flex items-center gap-3">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full md:h-9 md:w-9",
            active ? "bg-light-primary text-light-on-primary" : "bg-light-surface-container text-light-on-surface-variant",
          )}
        >
          <Icon name={icon} className="text-[20px]! md:text-[18px]!" />
        </span>
        <span className="font-title text-title-md text-light-on-surface">{children}</span>
      </span>
      <span
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
          active ? "border-light-primary" : "border-light-outline",
        )}
      >
        {active && <span className="h-2.5 w-2.5 rounded-full bg-light-primary" />}
      </span>
    </button>
  );
}

function Field({
  label,
  htmlFor,
  icon,
  required,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  icon: string;
  required?: boolean;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 md:gap-1.5">
      <label htmlFor={htmlFor} className="flex items-center gap-1 font-title text-title-md text-light-on-surface">
        <span>{label}</span>
        {required && (
          <span className="text-light-error" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-lg border bg-light-surface-container-lowest px-3.5 py-3 transition-colors duration-state-change ease-state-change md:py-2.5",
          error ? "border-light-error" : "border-light-outline-variant focus-within:border-light-primary",
        )}
      >
        <Icon name={icon} className="shrink-0 text-[20px]! text-light-on-surface-variant" />
        {children}
      </div>
      {error && (
        <p id={`${htmlFor}-error`} className="font-body text-body-sm text-light-error">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  cn,
  ErrorBanner,
  formatDateKh,
  formatDateTimeKh,
  formatUsd,
  Icon,
  khmerDigits,
  PAYMENT_STATUS_LABEL,
  PLAN_STATUS_LABEL,
  Spinner,
  SUBSCRIPTION_METHOD_LABEL,
  type ShopProfile,
  type Subscription,
  type SubscriptionMethod,
  type SubscriptionPayment,
} from "@mb/ui";
import { ButtonSpinner, FieldError, Select } from "@/components/fields";
import { EmptyState, ErrorState, SuccessBanner } from "@/components/states";
import { useShop } from "@/lib/shop-context";
import { btnPrimary, inputClass, inputErrorClass } from "@/lib/ui";
import { useLoad } from "@/lib/useLoad";
import { errorMessage, fieldErrors } from "@/lib/validation";

const sectionCls = "flex flex-col gap-5 rounded-2xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-5 shadow-sm sm:p-6";

const PAY_METHODS: SubscriptionMethod[] = ["KHQR_BAKONG", "ABA", "OTHER"];

const PAYMENT_BADGE: Record<SubscriptionPayment["status"], string> = {
  PENDING: "bg-light-secondary-container text-light-on-secondary-container",
  VERIFIED: "bg-success-container text-on-success-container",
  REJECTED: "bg-light-error-container text-light-on-error-container",
};

function StatusCard({ sub }: { sub: Subscription }) {
  if (sub.planStatus === "CLOSED") {
    return (
      <section aria-labelledby="closed-status-heading" className="flex items-start gap-4 rounded-2xl border-2 border-light-error bg-light-surface-container-lowest p-5 shadow-sm sm:p-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-light-error-container text-light-error">
          <Icon name="error_outline" className="text-[24px]" />
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 id="closed-status-heading" className="font-title text-title-lg text-light-error">
            វេបសាយរបស់អ្នកត្រូវបានបិទ
          </h2>
          {sub.closedReason === "ADMIN" ? (
            <p className="font-body text-body-md text-light-on-surface">ហាងត្រូវបានបិទដោយអ្នកគ្រប់គ្រងប្រព័ន្ធ។ សូមទាក់ទងមកយើងខ្ញុំ។</p>
          ) : (
            <p className="font-body text-body-md text-light-on-surface">
              សូមបង់ប្រាក់ {formatUsd(sub.monthlyFeeUsd)} ដើម្បីបើកវេបសាយវិញ
            </p>
          )}
          <p className="font-body text-body-md text-light-on-surface-variant">ទិន្នន័យ និងម៉ឺនុយរបស់ហាងអ្នកត្រូវបានរក្សាទុកទាំងអស់។</p>
        </div>
      </section>
    );
  }

  const trial = sub.planStatus === "FREE";
  const pct = trial && sub.trialDays > 0 ? Math.min(100, Math.max(0, (sub.daysUsed / sub.trialDays) * 100)) : 0;
  const low = sub.daysLeft <= 7;
  return (
    <section
      aria-labelledby="plan-status-heading"
      className={cn(
        "flex flex-col gap-4 rounded-2xl border-2 bg-light-surface-container-lowest p-5 shadow-sm sm:p-6",
        low ? "border-light-error/70" : "border-on-success-container/70",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-container px-3 py-1 font-label text-label-md text-on-success-container">
          <span className="h-2 w-2 rounded-full bg-on-success-container" aria-hidden="true" />
          <span>{PLAN_STATUS_LABEL[sub.planStatus]}</span>
        </span>
        {trial ? (
          <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            បានប្រើ {sub.daysUsed} / {sub.trialDays} ថ្ងៃ
          </span>
        ) : (
          <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            ផុតកំណត់ {formatDateKh(sub.expiresAt)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <h2 id="plan-status-heading" className={cn("font-title text-headline-md", low ? "text-light-error" : "text-light-on-surface")}>
          នៅសល់ {khmerDigits(Math.max(0, sub.daysLeft))} ថ្ងៃ
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {trial
            ? `បន្ទាប់ពីនេះ ${formatUsd(sub.monthlyFeeUsd)} ក្នុងមួយខែ`
            : `${formatUsd(sub.monthlyFeeUsd)} ក្នុងមួយខែ · បង់មុនថ្ងៃផុតកំណត់ដើម្បីកុំឱ្យវេបសាយបិទ`}
        </p>
      </div>
      {trial && (
        <div
          className="h-3 w-full overflow-hidden rounded-full bg-light-surface-container"
          role="progressbar"
          aria-valuenow={sub.daysUsed}
          aria-valuemin={0}
          aria-valuemax={sub.trialDays}
          aria-label="រយៈពេលប្រើប្រាស់សាកល្បង"
        >
          <div className={cn("h-full rounded-full", low ? "bg-light-error" : "bg-on-success-container")} style={{ width: `${pct}%` }} />
        </div>
      )}
    </section>
  );
}

export default function SubscriptionPage() {
  const { api, setShop } = useShop();
  const { data, setData, error, loading, reload } = useLoad(() => api<Subscription>("/shop/subscription"), [api]);

  const [referenceNo, setReferenceNo] = useState("");
  const [method, setMethod] = useState<SubscriptionMethod>("KHQR_BAKONG");
  const [refError, setRefError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const ref = referenceNo.trim();
    setFormError(null);
    setSubmitted(false);
    if (!ref) {
      setRefError("សូមបញ្ចូលលេខយោងប្រតិបត្តិការ");
      return;
    }
    if (ref.length < 4 || ref.length > 64) {
      setRefError("លេខយោងត្រូវមានចន្លោះ 4 ដល់ 64 តួ");
      return;
    }
    setRefError(null);
    setSubmitting(true);
    try {
      const payment = await api<SubscriptionPayment>("/shop/subscription/payments", {
        method: "POST",
        body: { referenceNo: ref, method },
      });
      setData((d) => (d ? { ...d, payments: [payment, ...d.payments.filter((p) => p.id !== payment.id)] } : d));
      setReferenceNo("");
      setSubmitted(true);
      // Plan status may change once verified; keep the profile fresh.
      void api<ShopProfile>("/shop/me").then(setShop).catch(() => undefined);
    } catch (err) {
      const f = fieldErrors(err);
      if (f.referenceNo) setRefError(f.referenceNo);
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !data) return <Spinner />;
  if (error || !data)
    return (
      <div className="w-full max-w-4xl">
        <ErrorState message={error ?? "មានបញ្ហា"} onRetry={() => void reload()} />
      </div>
    );

  const sub = data;
  const pending = sub.payments.filter((p) => p.status === "PENDING");

  return (
    <div className="flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-title text-headline-md text-light-on-surface">ការជាវ</h1>
      </header>

      <StatusCard sub={sub} />

      {/* Pay */}
      <section aria-labelledby="pay-next-month-heading" className={sectionCls}>
        <h2 id="pay-next-month-heading" className="font-title text-title-lg text-light-on-surface">
          {sub.planStatus === "CLOSED"
            ? `បង់ប្រាក់ ${formatUsd(sub.monthlyFeeUsd)} ដើម្បីបើកវេបសាយវិញ`
            : `បង់ប្រាក់ ${formatUsd(sub.monthlyFeeUsd)} សម្រាប់ខែបន្ទាប់`}
        </h2>

        <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
          {sub.platformQrImageUrl ? (
            // QR image uploaded or linked by the platform admin: it already has its own design,
            // so show it as it is, with only a border around the image.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sub.platformQrImageUrl}
              alt="QR បង់ប្រាក់"
              className="block h-auto w-60 max-w-full shrink-0 rounded-2xl border border-light-outline-variant shadow-sm"
            />
          ) : (
            <div className="w-56 shrink-0 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
              <div className="flex items-center justify-between bg-khqr-red px-4 py-2.5">
                <span className="font-display text-title-md tracking-wide text-on-khqr-red">KHQR</span>
                <span className="font-label text-label-md text-on-khqr-red">Bakong</span>
              </div>
              <div className="flex flex-col items-center gap-2.5 p-4">
                <div className="flex w-full items-baseline justify-between border-b border-dashed border-light-outline-variant pb-2">
                  <span className="font-display text-label-md text-light-on-surface-variant">Morning Bean</span>
                  <span className="font-display text-title-lg text-light-on-surface tabular-nums">{formatUsd(sub.monthlyFeeUsd)}</span>
                </div>
                {sub.platformKhqrPayload ? (
                  <QRCodeSVG value={sub.platformKhqrPayload} size={152} level="M" aria-label="KHQR Bakong Payment Code" />
                ) : (
                  <span className="py-10 font-body text-body-sm text-light-on-surface-variant">មិនមាន QR</span>
                )}
              </div>
            </div>
          )}

          <div className="flex w-full flex-1 flex-col gap-4 pt-1">
            <div className="flex flex-col gap-1.5">
              <p className="font-title text-title-md text-light-on-surface">ស្កេនជាមួយកម្មវិធីធនាគារណាមួយ</p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                បើកកម្មវិធីធនាគារដែលគាំទ្រ KHQR (Bakong, ABA, ACLEDA, Wing ។ល។) រួចស្កេនកូដនេះដើម្បីបង់ប្រាក់{" "}
                {formatUsd(sub.monthlyFeeUsd)}។
              </p>
            </div>

            {sub.platformPayLink && (
              <a
                href={sub.platformPayLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-light-primary px-5 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-primary/90"
              >
                <Icon name="open_in_new" className="text-[18px]" />
                <span>បង់ប្រាក់តាមតំណ</span>
              </a>
            )}

            <div className="inline-flex items-center gap-2 self-start rounded-lg border border-light-outline-variant/60 bg-light-surface-container px-4 py-2.5">
              <Icon name="schedule" className="shrink-0 text-[18px] text-light-primary" />
              <span className="font-label text-label-lg text-light-on-surface">
                {sub.planStatus === "CLOSED" ? "បានផុតកំណត់" : "ថ្ងៃផុតកំណត់"}: {formatDateTimeKh(sub.expiresAt)}
              </span>
            </div>

            <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-low p-4">
              <p className="font-title text-title-md text-light-on-surface">បានបង់ប្រាក់រួចហើយ?</p>
              <p className="-mt-2 font-body text-body-sm text-light-on-surface-variant">
                បញ្ចូលលេខយោងប្រតិបត្តិការ (Reference / Transaction ID) ពីកម្មវិធីធនាគារ ដើម្បីឱ្យយើងផ្ទៀងផ្ទាត់
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
                <div className="flex flex-col gap-1">
                  <label htmlFor="ref-no" className="sr-only">
                    លេខយោងប្រតិបត្តិការ
                  </label>
                  <input
                    id="ref-no"
                    value={referenceNo}
                    onChange={(e) => {
                      setReferenceNo(e.target.value);
                      setRefError(null);
                    }}
                    placeholder="ឧ. BK-20261208-9412"
                    autoComplete="off"
                    className={cn(inputClass, "font-mono", refError && inputErrorClass)}
                  />
                </div>
                <label htmlFor="pay-method" className="sr-only">
                  វិធីបង់ប្រាក់
                </label>
                <Select
                  id="pay-method"
                  value={method}
                  onChange={setMethod}
                  options={PAY_METHODS.map((m) => ({ value: m, label: SUBSCRIPTION_METHOD_LABEL[m] }))}
                  className="sm:min-w-44"
                />
              </div>
              <FieldError>{refError}</FieldError>
              {formError && !refError && <ErrorBanner>{formError}</ErrorBanner>}
              {submitted && <SuccessBanner>បានដាក់ស្នើ · សូមរង់ចាំការផ្ទៀងផ្ទាត់</SuccessBanner>}
              {pending.length > 0 && !submitted && (
                <p className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
                  <Icon name="hourglass_top" className="text-[16px] text-light-primary" />
                  មានការបង់ប្រាក់ {pending.length} កំពុងរង់ចាំការផ្ទៀងផ្ទាត់
                </p>
              )}
              <button type="submit" disabled={submitting} className={cn(btnPrimary, "self-start px-5 py-2.5")}>
                {submitting && <ButtonSpinner />}
                <span>ដាក់ស្នើ</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* History */}
      <section aria-labelledby="payment-history-heading" className={sectionCls}>
        <h2 id="payment-history-heading" className="font-title text-title-lg text-light-on-surface">
          ប្រវត្តិការបង់ប្រាក់
        </h2>
        {sub.payments.length === 0 ? (
          <EmptyState icon="receipt" title="មិនទាន់មានការបង់ប្រាក់ទេ" />
        ) : (
          <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant/70 text-light-on-surface-variant">
                  <th scope="col" className="py-3 pr-4 font-label text-label-lg">កាលបរិច្ឆេទ</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-lg">ចំនួនទឹកប្រាក់</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-lg">វិធីបង់ប្រាក់</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-lg">លេខយោង</th>
                  <th scope="col" className="py-3 pl-4 text-right font-label text-label-lg">ស្ថានភាព</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/40">
                {sub.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 pr-4 align-top font-body text-body-md text-light-on-surface tabular-nums">
                      {formatDateKh(p.createdAt)}
                      {p.periodStart && p.periodEnd && (
                        <div className="font-body text-body-sm text-light-on-surface-variant">
                          {formatDateKh(p.periodStart)} – {formatDateKh(p.periodEnd)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-body-md text-light-on-surface tabular-nums">
                      {formatUsd(p.amountUsd)}
                    </td>
                    <td className="px-4 py-3.5 align-top font-body text-body-md text-light-on-surface-variant">
                      {SUBSCRIPTION_METHOD_LABEL[p.method]}
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-body-sm text-light-on-surface-variant">{p.referenceNo}</td>
                    <td className="py-3.5 pl-4 text-right align-top">
                      <span className={cn("inline-flex items-center rounded-full px-3 py-1 font-label text-label-md", PAYMENT_BADGE[p.status])}>
                        {PAYMENT_STATUS_LABEL[p.status]}
                      </span>
                      {p.status === "REJECTED" && p.rejectReason && (
                        <div className="mt-1 font-body text-body-sm text-light-error">{p.rejectReason}</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

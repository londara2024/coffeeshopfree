"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  ErrorBanner,
  Spinner,
  SUBSCRIPTION_METHOD_LABEL,
  cn,
  formatDateTimeKh,
  formatUsd,
  khmerDigits,
  type AdminPayment,
  type AdminPaymentPage,
  type SubscriptionPaymentStatus,
} from "@mb/ui";
import { useAdmin } from "@/lib/auth";
import { EmptyRow, FilterTabs, Modal, Pagination, PaymentBadge, StatCard, inputClass } from "@/components/ui";

type Filter = "ALL" | SubscriptionPaymentStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "ALL", label: "ទាំងអស់" },
  { value: "PENDING", label: "រង់ចាំ" },
  { value: "VERIFIED", label: "បានផ្ទៀងផ្ទាត់" },
  { value: "REJECTED", label: "បានបដិសេធ" },
];

const PAGE_SIZE = 10;

export default function PaymentsPage() {
  const { api } = useAdmin();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AdminPaymentPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<AdminPayment | null>(null);
  const [reason, setReason] = useState("");

  useEffect(() => setPage(0), [filter]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (filter !== "ALL") params.set("status", filter);
    try {
      setData(await api<AdminPaymentPage>(`/admin/payments?${params}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "មិនអាចទាញយកទិន្នន័យបានទេ");
    } finally {
      setLoading(false);
    }
  }, [api, filter, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function review(payment: AdminPayment, action: "approve" | "reject", rejectReason?: string) {
    setBusyId(payment.id);
    setError(null);
    try {
      await api<AdminPayment>(`/admin/payments/${payment.id}/${action}`, {
        method: "POST",
        body: action === "reject" ? { reason: rejectReason ?? "" } : undefined,
      });
      setRejecting(null);
      setReason("");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "មិនអាចរក្សាទុកបានទេ");
    } finally {
      setBusyId(null);
    }
  }

  const summary = data?.summary;

  return (
    <>
      <header>
        <h1 className="font-title text-headline-md text-light-on-surface">ការបង់ប្រាក់</h1>
      </header>

      <section aria-label="ស្ថិតិការបង់ប្រាក់" className="grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="ចំណូលសរុប"
          value={
            summary ? (
              <span className="flex items-baseline gap-2">
                {formatUsd(summary.totalRevenueUsd)}
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  ({summary.verifiedCount} ការបង់ប្រាក់)
                </span>
              </span>
            ) : (
              "—"
            )
          }
          valueClass="text-on-success-container"
        />
        <StatCard
          label="ចំណូលខែនេះ"
          value={summary ? formatUsd(summary.revenueThisMonthUsd) : "—"}
          valueClass="text-on-success-container"
        />
        <StatCard
          label="រង់ចាំការផ្ទៀងផ្ទាត់"
          value={summary ? summary.pendingCount : "—"}
          valueClass="text-light-primary"
        />
      </section>

      <FilterTabs value={filter} options={FILTERS} onChange={setFilter} label="តម្រងស្ថានភាពការបង់ប្រាក់" />

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section
        aria-label="តារាងប្រតិបត្តិការបង់ប្រាក់"
        className="overflow-hidden rounded-2xl border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-sm"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-light-outline-variant/70 bg-light-surface-container-low text-light-on-surface-variant">
                {["កាលបរិច្ឆេទ និងម៉ោង", "ឈ្មោះហាង", "ចំនួនទឹកប្រាក់", "វិធីបង់ប្រាក់", "លេខយោងប្រតិបត្តិការ", "ស្ថានភាព"].map(
                  (h) => (
                    <th key={h} scope="col" className="whitespace-nowrap px-3 py-3.5 font-label text-label-lg">
                      {h}
                    </th>
                  ),
                )}
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right font-label text-label-lg">
                  សកម្មភាព
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/50">
              {loading && !data ? (
                <tr>
                  <td colSpan={7}>
                    <Spinner />
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <EmptyRow colSpan={7}>មិនមានការបង់ប្រាក់ទេ</EmptyRow>
              ) : (
                data.items.map((p) => {
                  const pending = p.status === "PENDING";
                  return (
                    <tr
                      key={p.id}
                      className={cn(
                        "transition-colors",
                        pending
                          ? "bg-light-secondary-container/20 hover:bg-light-secondary-container/30"
                          : "hover:bg-light-surface-container/40",
                      )}
                    >
                      <td className="whitespace-nowrap px-3 py-3.5 font-body text-body-md tabular-nums text-light-on-surface">
                        {formatDateTimeKh(p.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 font-title text-title-md text-light-on-surface">
                        {p.shopName}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 font-mono text-body-md tabular-nums text-light-on-surface">
                        {formatUsd(p.amountUsd)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 font-body text-body-md text-light-on-surface-variant">
                        {SUBSCRIPTION_METHOD_LABEL[p.method]}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 font-mono text-body-md text-light-on-surface-variant">
                        {p.referenceNo}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <PaymentBadge status={p.status} />
                        {p.status === "REJECTED" && p.rejectReason && (
                          <span className="block pt-1 text-body-sm text-light-on-surface-variant">{p.rejectReason}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right">
                        {pending ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => review(p, "approve")}
                              className="rounded-lg bg-on-success-container px-3 py-1.5 font-label text-label-md text-light-on-primary transition-opacity hover:opacity-90 disabled:opacity-50"
                            >
                              យល់ព្រម
                            </button>
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => {
                                setReason("");
                                setRejecting(p);
                              }}
                              className="rounded-lg border border-light-error px-3 py-1.5 font-label text-label-md text-light-error transition-colors hover:bg-light-error-container/40 disabled:opacity-50"
                            >
                              បដិសេធ
                            </button>
                          </div>
                        ) : (
                          <span className="font-body text-body-md text-light-on-surface-variant">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {data && (
        <div className="flex items-center justify-between gap-4">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {data.totalItems === 0
              ? `សរុប 0 ប្រតិបត្តិការ`
              : `${khmerDigits(data.page * PAGE_SIZE + 1)}–${khmerDigits(data.page * PAGE_SIZE + data.items.length)} នៃ ${khmerDigits(data.totalItems)} ប្រតិបត្តិការ`}
          </span>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} alwaysShow />
        </div>
      )}

      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="បដិសេធការបង់ប្រាក់?">
        <p className="font-body text-body-md text-light-on-surface-variant">
          {rejecting?.shopName} · <span className="font-mono">{rejecting?.referenceNo}</span>
        </p>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-lg text-light-on-surface">មូលហេតុ</span>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="ឧ. រកមិនឃើញប្រតិបត្តិការនេះទេ"
            className={inputClass}
          />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setRejecting(null)}
            className="rounded-lg border border-light-outline-variant px-4 py-2 font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container"
          >
            បោះបង់
          </button>
          <button
            type="button"
            disabled={!reason.trim() || busyId === rejecting?.id}
            onClick={() => rejecting && review(rejecting, "reject", reason.trim())}
            className="rounded-lg bg-light-error px-4 py-2 font-label text-label-lg text-light-on-error hover:opacity-90 disabled:opacity-50"
          >
            បដិសេធ
          </button>
        </div>
      </Modal>
    </>
  );
}

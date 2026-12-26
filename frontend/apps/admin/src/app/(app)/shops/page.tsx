"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  ErrorBanner,
  Icon,
  Spinner,
  formatDateKh,
  khmerDigits,
  type AdminShop,
  type AdminShopPage,
  type PlanStatus,
} from "@mb/ui";
import { useAdmin } from "@/lib/auth";
import { EmptyRow, FilterTabs, Modal, Pagination, PlanBadge, StatCard, inputClass } from "@/components/ui";

type Filter = "ALL" | PlanStatus;
type ShopDetail = AdminShop & { orderCount: number; productCount: number };

const FILTERS: { value: Filter; label: string }[] = [
  { value: "ALL", label: "ទាំងអស់" },
  { value: "FREE", label: "ឥតគិតថ្លៃ" },
  { value: "PAID", label: "បានបង់" },
  { value: "CLOSED", label: "បានបិទ" },
];

const PAGE_SIZE = 10;

/** "012345678" → "012 345 678" */
function formatPhone(phone: string) {
  return phone.replace(/^(\d{3})(\d{3})(\d+)$/, "$1 $2 $3");
}

function displayUrl(url: string) {
  return url.replace(/^https?:\/\//, "");
}

export default function ShopsPage() {
  const { api } = useAdmin();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AdminShopPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [detail, setDetail] = useState<ShopDetail | null>(null);
  const [confirmClose, setConfirmClose] = useState<AdminShop | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => setPage(0), [filter, debouncedQuery]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (filter !== "ALL") params.set("status", filter);
    if (debouncedQuery) params.set("q", debouncedQuery);
    try {
      setData(await api<AdminShopPage>(`/admin/shops?${params}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "មិនអាចទាញយកទិន្នន័យបានទេ");
    } finally {
      setLoading(false);
    }
  }, [api, filter, debouncedQuery, page]);

  useEffect(() => {
    load();
  }, [load]);

  // close row menu on outside click
  const menuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (menuFor === null) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuFor(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuFor]);

  async function openDetail(shop: AdminShop) {
    setMenuFor(null);
    try {
      setDetail(await api<ShopDetail>(`/admin/shops/${shop.id}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "មិនអាចទាញយកព័ត៌មានហាងបានទេ");
    }
  }

  async function changeStatus(shop: AdminShop, action: "close" | "reopen") {
    setMenuFor(null);
    setConfirmClose(null);
    setBusyId(shop.id);
    try {
      await api<AdminShop>(`/admin/shops/${shop.id}/${action}`, { method: "POST" });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "មិនអាចប្តូរស្ថានភាពហាងបានទេ");
    } finally {
      setBusyId(null);
    }
  }

  const summary = data?.summary;

  return (
    <>
      <header>
        <h1 className="font-title text-headline-md text-light-on-surface">ហាងទាំងអស់</h1>
      </header>

      <section aria-label="ស្ថិតិហាង" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="ហាងសរុប" value={summary ? summary.total : "—"} />
        <StatCard label="ឥតគិតថ្លៃ" value={summary ? summary.free : "—"} valueClass="text-telegram" />
        <StatCard label="បានបង់" value={summary ? summary.paid : "—"} valueClass="text-on-success-container" />
        <StatCard
          label="បានបិទ"
          value={summary ? summary.closed : "—"}
          valueClass="text-light-on-surface-variant"
        />
      </section>

      <section aria-label="ស្វែងរក និងតម្រង" className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="relative w-full md:w-80">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-light-on-surface-variant"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ស្វែងរកឈ្មោះហាង ឬលេខទូរស័ព្ទ"
            aria-label="ស្វែងរកឈ្មោះហាង"
            className={`${inputClass} pl-10`}
          />
        </div>
        <FilterTabs value={filter} options={FILTERS} onChange={setFilter} label="តម្រងស្ថានភាពហាង" />
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section
        aria-label="តារាងហាងកាហ្វេ"
        className="rounded-2xl border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-sm"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-light-outline-variant/70 bg-light-surface-container-low text-light-on-surface-variant">
                <th scope="col" className="whitespace-nowrap px-5 py-3.5 font-label text-label-lg">ឈ្មោះហាង</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 font-label text-label-lg">អាសយដ្ឋានហាង</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 font-label text-label-lg">លេខទូរស័ព្ទម្ចាស់ហាង</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 font-label text-label-lg">ស្ថានភាព</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 font-label text-label-lg">ថ្ងៃផុតកំណត់បន្ទាប់</th>
                <th scope="col" className="whitespace-nowrap px-5 py-3.5 text-right font-label text-label-lg">សកម្មភាព</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/50">
              {loading && !data ? (
                <tr>
                  <td colSpan={6}>
                    <Spinner />
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <EmptyRow colSpan={6}>មិនមានហាងទេ</EmptyRow>
              ) : (
                data.items.map((shop) => (
                  <tr key={shop.id} className="transition-colors hover:bg-light-surface-container/40">
                    <td className="whitespace-nowrap px-5 py-3.5 font-title text-title-md text-light-on-surface">
                      {shop.name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-body-md text-light-on-surface-variant">
                      <a href={shop.menuUrl} target="_blank" rel="noreferrer" className="hover:underline">
                        {displayUrl(shop.menuUrl)}
                      </a>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-body-md tabular-nums text-light-on-surface">
                      {formatPhone(shop.phone)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <PlanBadge status={shop.planStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-body text-body-md tabular-nums text-light-on-surface">
                      {formatDateKh(shop.expiresAt)}
                    </td>
                    <td className="relative whitespace-nowrap px-5 py-3.5 text-right">
                      <button
                        type="button"
                        aria-label={`សកម្មភាពសម្រាប់ ${shop.name}`}
                        aria-haspopup="menu"
                        aria-expanded={menuFor === shop.id}
                        disabled={busyId === shop.id}
                        onClick={() => setMenuFor((v) => (v === shop.id ? null : shop.id))}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-50"
                      >
                        <Icon name={busyId === shop.id ? "progress_activity" : "more_horiz"} className="text-[20px]" />
                      </button>
                      {menuFor === shop.id && (
                        <div
                          ref={menuRef}
                          role="menu"
                          className="absolute right-5 top-12 z-30 w-40 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest py-1.5 text-left shadow-lg"
                        >
                          <MenuItem icon="visibility" label="មើល" onClick={() => openDetail(shop)} />
                          {shop.planStatus === "CLOSED" ? (
                            <MenuItem
                              icon="lock_open"
                              label="បើកវិញ"
                              className="text-on-success-container"
                              onClick={() => changeStatus(shop, "reopen")}
                            />
                          ) : (
                            <MenuItem
                              icon="block"
                              label="បិទ"
                              className="text-light-error"
                              onClick={() => {
                                setMenuFor(null);
                                setConfirmClose(shop);
                              }}
                            />
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {data && (
        <div className="flex items-center justify-between gap-4">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {data.totalItems === 0
              ? `សរុប ០ ហាង`
              : `${khmerDigits(data.page * PAGE_SIZE + 1)}–${khmerDigits(data.page * PAGE_SIZE + data.items.length)} នៃ ${khmerDigits(data.totalItems)} ហាង`}
          </span>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} alwaysShow />
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name ?? ""}>
        {detail && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 font-body text-body-md">
            <dt className="text-light-on-surface-variant">អាសយដ្ឋាន</dt>
            <dd className="break-all font-mono">
              <a href={detail.menuUrl} target="_blank" rel="noreferrer" className="text-light-primary hover:underline">
                {displayUrl(detail.menuUrl)}
              </a>
            </dd>
            <dt className="text-light-on-surface-variant">ទូរស័ព្ទ</dt>
            <dd className="font-mono tabular-nums">{formatPhone(detail.phone)}</dd>
            <dt className="text-light-on-surface-variant">ស្ថានភាព</dt>
            <dd>
              <PlanBadge status={detail.planStatus} />
              {detail.closedReason && (
                <span className="ml-2 text-body-sm text-light-on-surface-variant">
                  ({detail.closedReason === "EXPIRED" ? "ផុតកំណត់" : "បិទដោយអ្នកគ្រប់គ្រង"})
                </span>
              )}
            </dd>
            <dt className="text-light-on-surface-variant">ផុតកំណត់</dt>
            <dd className="tabular-nums">{formatDateKh(detail.expiresAt)}</dd>
            <dt className="text-light-on-surface-variant">ចុះឈ្មោះ</dt>
            <dd className="tabular-nums">{formatDateKh(detail.createdAt)}</dd>
            <dt className="text-light-on-surface-variant">ផលិតផល</dt>
            <dd className="tabular-nums">{khmerDigits(detail.productCount)}</dd>
            <dt className="text-light-on-surface-variant">ការកុម្ម៉ង់</dt>
            <dd className="tabular-nums">{khmerDigits(detail.orderCount)}</dd>
          </dl>
        )}
      </Modal>

      <Modal open={!!confirmClose} onClose={() => setConfirmClose(null)} title="បិទហាងនេះ?">
        <p className="font-body text-body-md text-light-on-surface-variant">
          ម៉ឺនុយរបស់ <strong className="text-light-on-surface">{confirmClose?.name}</strong>{" "}
          នឹងមិនអាចប្រើបានទៀតទេ។ ទិន្នន័យទាំងអស់នៅតែរក្សាទុក ហើយអាចបើកវិញបាន។
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmClose(null)}
            className="rounded-lg border border-light-outline-variant px-4 py-2 font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container"
          >
            បោះបង់
          </button>
          <button
            type="button"
            onClick={() => confirmClose && changeStatus(confirmClose, "close")}
            className="rounded-lg bg-light-error px-4 py-2 font-label text-label-lg text-light-on-error hover:opacity-90"
          >
            បិទ
          </button>
        </div>
      </Modal>
    </>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  className = "text-light-on-surface",
}: {
  icon: string;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-label text-label-lg hover:bg-light-surface-container ${className}`}
    >
      <Icon name={icon} className="text-[18px]" />
      <span>{label}</span>
    </button>
  );
}

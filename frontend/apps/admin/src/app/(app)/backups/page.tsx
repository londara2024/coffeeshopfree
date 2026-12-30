"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  API_BASE_URL,
  ApiError,
  ErrorBanner,
  Icon,
  Pagination,
  Spinner,
  formatDateTimeKh,
  paginate,
  type BackupFile,
  type BackupList,
} from "@mb/ui";
import { adminToken, useAdmin } from "@/lib/auth";
import { Modal } from "@/components/ui";

const sectionCls =
  "flex flex-col gap-4 rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-5 shadow-sm";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-light-primary px-4 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-primary/90 disabled:opacity-60";
const outlineBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60";

function errorText(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback;
}

const PAGE_SIZE = 10;

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/** Admin: database backups made by the db-backup container (daily + on request). */
export default function BackupsPage() {
  const { api, logout } = useAdmin();
  const [data, setData] = useState<BackupList | null>(null);
  const [loading, setLoading] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState<BackupFile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(() => api<BackupList>("/admin/backups").then((d) => (setData(d), d)), [api]);

  useEffect(() => {
    load()
      .catch((e) => setError(errorText(e, "មិនអាចទាញយកបញ្ជីបានទេ")))
      .finally(() => setLoading(false));
    return () => {
      if (poll.current) clearInterval(poll.current);
    };
  }, [load]);

  async function backupNow() {
    setError(null);
    setNotice(null);
    const before = data?.items[0]?.name ?? null;
    try {
      await api<BackupList>("/admin/backups", { method: "POST" });
    } catch (e) {
      setError(errorText(e, "មិនអាចបម្រុងទុកបានទេ"));
      return;
    }
    // db-backup checks for requests every 5 s; the dump itself takes a few seconds.
    setWaiting(true);
    let tries = 0;
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(async () => {
      tries++;
      try {
        const d = await load();
        const newest = d.items[0]?.name ?? null;
        if (newest && newest !== before) {
          clearInterval(poll.current!);
          setWaiting(false);
          setPage(0); // the new backup is first
          setNotice(`បានបម្រុងទុករួចរាល់៖ ${newest}`);
          return;
        }
      } catch {
        /* keep trying */
      }
      if (tries >= 30) {
        clearInterval(poll.current!);
        setWaiting(false);
        setError("រង់ចាំយូរពេក សូមពិនិត្យ container db-backup (docker logs morning-bean-db-backup)");
      }
    }, 3000);
  }

  async function deleteBackup() {
    if (!confirmDelete) return;
    const name = confirmDelete.name;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api(`/admin/backups/${encodeURIComponent(name)}`, { method: "DELETE" });
      setConfirmDelete(null);
      setError(null);
      setNotice(`បានលុបឯកសារបម្រុងទុក៖ ${name}`);
      await load();
    } catch (e) {
      setDeleteError(errorText(e, "មិនអាចលុបឯកសារបានទេ"));
    } finally {
      setDeleting(false);
    }
  }

  async function download(name: string) {
    setError(null);
    setDownloading(name);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/backups/${encodeURIComponent(name)}`, {
        headers: { Authorization: `Bearer ${adminToken.get() ?? ""}` },
      });
      if (res.status === 401) {
        logout();
        return;
      }
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setError("មិនអាចទាញយកឯកសារបានទេ");
    } finally {
      setDownloading(null);
    }
  }

  // newest first, 10 per page (page is clamped when the list gets shorter)
  const shown = paginate(data?.items ?? [], page, PAGE_SIZE);
  const total = data?.items.length ?? 0;

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="font-title text-headline-md text-light-on-surface">បម្រុងទុកទិន្នន័យ</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          ឯកសារបម្រុងទុកមូលដ្ឋានទិន្នន័យ (.sql.gz) — បង្កើតដោយស្វ័យប្រវត្តិរៀងរាល់ថ្ងៃ ឬចុច «បម្រុងទុកឥឡូវ»
        </p>
      </header>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {notice && (
        <div className="flex items-center gap-2 rounded-md bg-light-secondary-container px-3 py-2.5 text-body-sm text-light-on-secondary-container" role="status">
          <Icon name="check_circle" className="text-[18px]" />
          <span>{notice}</span>
        </div>
      )}

      <section className={sectionCls}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-body-sm text-light-on-surface-variant">
            <Icon name="warning" className="text-[18px] text-light-error" />
            <span>ឯកសារនេះមានទិន្នន័យទាំងអស់ (ហាង លេខទូរស័ព្ទ ការកុម្ម៉ង់…) សូមរក្សាទុកឲ្យមានសុវត្ថិភាព</span>
          </div>
          <button type="button" className={primaryBtn} onClick={backupNow} disabled={waiting || loading || data?.available === false}>
            {waiting ? <Spinner /> : <Icon name="backup" className="text-[20px]" />}
            {waiting ? "កំពុងបម្រុងទុក…" : "បម្រុងទុកឥឡូវ"}
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : data && !data.available ? (
          <ErrorBanner>សេវាបម្រុងទុក (db-backup) មិនដំណើរការទេ — API ត្រូវដំណើរការក្នុង Docker ជាមួយ BACKUP_DIR</ErrorBanner>
        ) : !data || data.items.length === 0 ? (
          <p className="py-8 text-center text-body-md text-light-on-surface-variant">មិនទាន់មានឯកសារបម្រុងទុកទេ</p>
        ) : (
          <ul className="divide-y divide-light-outline-variant/60">
            {shown.items.map((b) => (
              <li key={b.name} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Icon name="database" className="text-[22px] text-light-primary" />
                  <div className="min-w-0">
                    <p className="truncate font-label text-label-lg text-light-on-surface">{b.name}</p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      {formatDateTimeKh(b.createdAt)} · {formatSize(b.sizeBytes)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" className={outlineBtn} onClick={() => download(b.name)} disabled={downloading !== null}>
                    {downloading === b.name ? <Spinner /> : <Icon name="download" className="text-[18px]" />}
                    ទាញយក
                  </button>
                  <button
                    type="button"
                    className={`${outlineBtn} border-light-error/40 text-light-error hover:bg-light-error-container`}
                    onClick={() => {
                      setDeleteError(null);
                      setConfirmDelete(b);
                    }}
                    aria-label={`លុប ${b.name}`}
                  >
                    <Icon name="delete" className="text-[18px]" />
                    លុប
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data?.available && total > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {`${shown.page * PAGE_SIZE + 1}–${shown.page * PAGE_SIZE + shown.items.length} នៃ ${total} ឯកសារ`}
          </span>
          <Pagination page={shown.page} totalPages={shown.totalPages} onChange={setPage} alwaysShow />
        </div>
      )}
      <Modal open={!!confirmDelete} onClose={() => !deleting && setConfirmDelete(null)} title="លុបឯកសារបម្រុងទុកនេះ?">
        {confirmDelete && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2 rounded-md bg-light-error-container px-3 py-2.5 text-body-sm text-light-on-error-container">
              <Icon name="warning" className="mt-0.5 shrink-0 text-[18px]" />
              <span>
                ឯកសារ <strong className="break-all font-mono">{confirmDelete.name}</strong> (
                {formatDateTimeKh(confirmDelete.createdAt)} · {formatSize(confirmDelete.sizeBytes)}) នឹងត្រូវលុប។{" "}
                <strong>មិនអាចយកមកវិញបានទេ។</strong> ទិន្នន័យក្នុងមូលដ្ឋានទិន្នន័យមិនត្រូវបានលុបទេ។
              </span>
            </div>
            {deleteError && <ErrorBanner>{deleteError}</ErrorBanner>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-light-outline-variant px-4 py-2 font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-60"
              >
                បោះបង់
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void deleteBackup()}
                className="inline-flex items-center gap-2 rounded-lg bg-light-error px-4 py-2 font-label text-label-lg text-light-on-error hover:opacity-90 disabled:opacity-50"
              >
                {deleting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
                លុប
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

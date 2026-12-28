"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, ErrorBanner, Icon, Spinner, apiUpload, type PaymentQrSettings } from "@mb/ui";
import { adminToken, useAdmin } from "@/lib/auth";
import { inputClass } from "@/components/ui";

const sectionCls =
  "flex flex-col gap-4 rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-5 shadow-sm";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-light-primary px-4 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-primary/90 disabled:opacity-60";
const outlineBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60";

function errorText(e: unknown, fallback: string) {
  if (e instanceof ApiError) {
    const fields = e.fields ? Object.values(e.fields) : [];
    return fields[0] ?? e.message;
  }
  return fallback;
}

/** Admin: the QR code (uploaded image or link) and payment link shops use to pay the subscription. */
export default function PaymentQrPage() {
  const { api, logout } = useAdmin();
  const fileInput = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<PaymentQrSettings | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [payLink, setPayLink] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);

  const apply = useCallback((s: PaymentQrSettings) => {
    setData(s);
    setImageUrl(s.qrImageUrl ?? "");
    setPayLink(s.payLink ?? "");
    setPreviewBroken(false);
  }, []);

  useEffect(() => {
    api<PaymentQrSettings>("/admin/settings/payment-qr")
      .then(apply)
      .catch((e) => setError(errorText(e, "មិនអាចទាញយកទិន្នន័យបានទេ")))
      .finally(() => setLoading(false));
  }, [api, apply]);

  async function save(next: { qrImageUrl: string; payLink: string }, message: string) {
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      apply(await api<PaymentQrSettings>("/admin/settings/payment-qr", { method: "PUT", body: next }));
      setSaved(message);
    } catch (e) {
      setError(errorText(e, "មិនអាចរក្សាទុកបានទេ"));
    } finally {
      setSaving(false);
    }
  }

  async function onUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    setSaved(null);
    try {
      apply(await apiUpload<PaymentQrSettings>("/admin/settings/payment-qr/image", file, adminToken.get(), logout));
      setSaved("បានបញ្ចូលរូបភាព QR");
    } catch (e) {
      setError(errorText(e, "មិនអាចបញ្ចូលរូបភាពបានទេ"));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  if (loading) return <Spinner className="py-20" />;

  const current = data?.qrImageUrl ?? null;
  const dirty = imageUrl.trim() !== (data?.qrImageUrl ?? "") || payLink.trim() !== (data?.payLink ?? "");

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="font-title text-headline-md text-light-on-surface">QR បង់ប្រាក់</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          QR កូដ និងតំណបង់ប្រាក់ ដែលហាងនឹងឃើញនៅទំព័រ «ការជាវ» ពេលបង់ថ្លៃប្រចាំខែ
        </p>
      </header>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {saved && (
        <div className="flex items-center gap-2 rounded-md bg-light-secondary-container px-3 py-2.5 text-body-sm text-light-on-secondary-container" role="status">
          <Icon name="check_circle" className="text-[18px]" />
          <span>{saved}</span>
        </div>
      )}

      <div className="grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-[16rem_1fr]">
        {/* current QR */}
        <section aria-labelledby="qr-current" className={sectionCls}>
          <h2 id="qr-current" className="font-title text-title-md text-light-on-surface">QR បច្ចុប្បន្ន</h2>
          <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-light-outline-variant/60 bg-light-surface-container">
            {current && !previewBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={current} alt="QR បង់ប្រាក់" className="h-full w-full object-contain" onError={() => setPreviewBroken(true)} />
            ) : (
              <span className="px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                {current ? "មិនអាចបង្ហាញរូបភាពពីតំណនេះបានទេ" : data?.khqrPayload ? "ប្រើ KHQR ពីការកំណត់ម៉ាស៊ីនមេ" : "មិនទាន់មាន QR"}
              </span>
            )}
            {uploading && (
              <span className="absolute inset-0 flex items-center justify-center bg-light-scrim/30">
                <Spinner className="py-0" />
              </span>
            )}
          </div>
          {current && (
            <button
              type="button"
              className={outlineBtn}
              disabled={saving || uploading}
              onClick={() => void save({ qrImageUrl: "", payLink: data?.payLink ?? "" }, "បានលុប QR")}
            >
              <Icon name="delete" className="text-[18px]" />
              <span>លុប QR</span>
            </button>
          )}
        </section>

        <div className="flex flex-col gap-6">
          {/* upload */}
          <section aria-labelledby="qr-upload" className={sectionCls}>
            <h2 id="qr-upload" className="font-title text-title-md text-light-on-surface">បញ្ចូលរូបភាព QR</h2>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              onChange={(e) => void onUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploading || saving}
              onClick={() => fileInput.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-light-outline-variant bg-light-surface px-5 py-6 text-center transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
                <Icon name="upload" className="text-[22px]" />
              </span>
              <span className="font-label text-label-lg text-light-on-surface">
                {current ? "ប្តូររូបភាព KHQR / ABA QR" : "បញ្ចូលរូបភាព KHQR / ABA QR"}
              </span>
              <span className="font-body text-body-md text-light-on-surface-variant">JPG ឬ PNG តិចជាង 2MB</span>
            </button>
          </section>

          {/* links */}
          <section aria-labelledby="qr-links" className={sectionCls}>
            <h2 id="qr-links" className="font-title text-title-md text-light-on-surface">ឬប្រើតំណ</h2>
            <form
              noValidate
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void save({ qrImageUrl: imageUrl.trim(), payLink: payLink.trim() }, "បានរក្សាទុក");
              }}
            >
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">តំណរូបភាព QR</span>
                <input
                  type="url"
                  inputMode="url"
                  className={inputClass}
                  placeholder="https://example.com/qr.png"
                  value={imageUrl}
                  maxLength={255}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  តំណទៅរូបភាព QR (ប្រើជំនួសការបញ្ចូលរូបភាព)
                </span>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">តំណបង់ប្រាក់ (មិនចាំបាច់)</span>
                <input
                  type="url"
                  inputMode="url"
                  className={inputClass}
                  placeholder="https://pay.ababank.com/..."
                  value={payLink}
                  maxLength={255}
                  onChange={(e) => setPayLink(e.target.value)}
                />
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  ហាងអាចចុចតំណនេះដើម្បីបង់ប្រាក់ពីទូរស័ព្ទ (ឧ. ABA Pay link) — ទុកទទេបាន បើមិនប្រើ
                </span>
              </label>
              <button type="submit" className={`${primaryBtn} self-start`} disabled={saving || uploading || !dirty}>
                {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
                <span>រក្សាទុក</span>
              </button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}

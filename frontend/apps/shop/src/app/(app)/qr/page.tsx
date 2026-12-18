"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { cn, ErrorBanner, Icon, ProductImage } from "@mb/ui";
import { stripProtocol } from "@/lib/config";
import { useShop } from "@/lib/shop-context";
import { btnOutline, btnPrimary, card, pageTitle } from "@/lib/ui";

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function fileSafe(s: string): string {
  return s.replace(/[^a-z0-9-]+/gi, "-").replace(/^-|-$/g, "") || "menu";
}

export default function QrPage() {
  const { shop } = useShop();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = shop.menuUrl;
  const display = stripProtocol(url);

  async function copy() {
    setError(null);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback for non-secure contexts.
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) {
        setError("មិនអាចចម្លងបានទេ សូមចម្លងដោយដៃ");
        return;
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${fileSafe(shop.slug)}-qr.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /** Opens a print-ready card; "PDF" uses the browser's "Save as PDF" destination. */
  function openPrintable(forPdf: boolean) {
    setError(null);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const win = window.open("", "_blank");
    if (!win) {
      setError("កម្មវិធីរុករកបានរារាំងផ្ទាំងថ្មី សូមអនុញ្ញាត popup ហើយព្យាយាមម្តងទៀត");
      return;
    }
    const qr = canvas.toDataURL("image/png");
    const name = escapeHtml(shop.name);
    const logo = shop.logoUrl
      ? `<img class="logo" src="${escapeHtml(shop.logoUrl)}" alt="" />`
      : `<div class="logo placeholder">☕</div>`;
    win.document.write(`<!doctype html>
<html lang="km"><head><meta charset="utf-8" />
<title>${name} — QR Code</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Battambang:wght@400;700&display=swap" />
<style>
  @page { size: A5 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Battambang", sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .hint { font-size: 14px; color: #51443D; margin: 16px; text-align: center; }
  .card { width: 100mm; border-radius: 16px; background: #502C12; color: #fff; padding: 24px; display: flex; flex-direction: column; align-items: center; gap: 18px; text-align: center; border: 4px solid rgba(253,220,202,.4); }
  .logo { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; border: 2px solid #FDDCCA; background: #F6ECE7; }
  .placeholder { display: flex; align-items: center; justify-content: center; font-size: 28px; color: #502C12; }
  .name { font-family: "Battambang", sans-serif; font-weight: 700; font-size: 22px; }
  .qr { background: #fff; border-radius: 12px; padding: 16px; width: 100%; }
  .qr img { width: 100%; height: auto; display: block; }
  .scan { font-weight: 600; font-size: 15px; }
  .url { font-family: "Battambang", sans-serif; font-size: 12px; color: #E9B08C; word-break: break-all; }
  @media print { .hint { display: none; } body { min-height: auto; } }
</style></head>
<body>
  <p class="hint">${forPdf ? "ក្នុងផ្ទាំងបោះពុម្ព សូមជ្រើស “Save as PDF” / “រក្សាទុកជា PDF”" : ""}</p>
  <div class="card">
    ${logo}
    <div class="name">${name}</div>
    <div class="qr"><img src="${qr}" alt="QR" /></div>
    <div class="scan">ស្កេនដើម្បីមើលម៉ឺនុយ និងកុម្ម៉ង់</div>
    <div class="url">${escapeHtml(display)}</div>
  </div>
  <script>
    window.addEventListener("load", function () {
      var go = function () { setTimeout(function () { window.focus(); window.print(); }, 150); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
    });
  </script>
</body></html>`);
    win.document.close();
  }

  return (
    <div className="flex w-full max-w-5xl flex-1 items-center">
      <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* Print preview card */}
        <section aria-label="គំរូបោះពុម្ពតុ" className="flex justify-center lg:col-span-5">
          <div className="flex w-full max-w-xs flex-col items-center gap-5 rounded-2xl border-4 border-light-secondary-container/40 bg-light-primary p-6 text-center text-light-on-primary shadow-lg">
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <span className="h-14 w-14 overflow-hidden rounded-full border-2 border-light-secondary-container">
                <ProductImage src={shop.logoUrl} alt={shop.name} iconSize={26} />
              </span>
              <span className="font-display text-headline-md text-light-on-primary">{shop.name}</span>
            </div>
            <div className="flex w-full items-center justify-center rounded-xl bg-light-surface-container-lowest p-5 shadow-sm">
              <QRCodeSVG value={url} size={184} level="M" className="h-auto w-full max-w-[184px]" aria-label="QR Code ម៉ឺនុយ" />
            </div>
            <div className="flex flex-col items-center gap-1.5 pb-1">
              <p className="text-balance font-title text-title-md text-light-on-primary">ស្កេនដើម្បីមើលម៉ឺនុយ និងកុម្ម៉ង់</p>
              <span className="break-all font-mono text-mono-sm text-light-on-primary-container">{display}</span>
            </div>
          </div>
          {/* High-resolution canvas used for PNG / print. */}
          <QRCodeCanvas ref={canvasRef} value={url} size={1024} marginSize={4} level="M" className="hidden" aria-hidden="true" />
        </section>

        {/* Controls */}
        <section className={cn(card, "flex flex-col gap-6 p-5 sm:p-7 lg:col-span-7")}>
          <header>
            <h1 className={pageTitle}>QR Code របស់ហាង</h1>
          </header>

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex items-center justify-between gap-3 rounded-lg border border-light-outline-variant/60 bg-light-surface-container px-4 py-3">
            <a href={url} target="_blank" rel="noreferrer" className="min-w-0 truncate font-mono text-body-md text-light-on-surface hover:underline">
              {display}
            </a>
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-1.5 font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-high"
            >
              <Icon name={copied ? "check" : "content_copy"} className="text-[16px]" />
              <span aria-live="polite">{copied ? "បានចម្លង" : "ចម្លង"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={downloadPng} className={btnPrimary}>
              <Icon name="image" className="text-[18px]" />
              <span>ទាញយក PNG</span>
            </button>
            <button type="button" onClick={() => openPrintable(true)} className={btnOutline}>
              <Icon name="picture_as_pdf" className="text-[18px]" />
              <span>ទាញយក PDF</span>
            </button>
            <button type="button" onClick={() => openPrintable(false)} className={btnOutline}>
              <Icon name="print" className="text-[18px]" />
              <span>បោះពុម្ព</span>
            </button>
          </div>

          <p className="flex items-center gap-2 border-t border-light-outline-variant/40 pt-2 font-body text-body-md text-light-on-surface-variant">
            <Icon name="info" className="shrink-0 text-[18px] text-light-primary" />
            <span>បិទ QR Code នេះនៅលើតុ ឬនៅកន្លែងគិតលុយ</span>
          </p>
        </section>
      </div>
    </div>
  );
}

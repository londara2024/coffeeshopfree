/** Base URL of the customer menu site; the shop slug is appended to it. */
export const MENU_BASE_URL = (process.env.NEXT_PUBLIC_MENU_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

/** "http://localhost:3000/morningbean" → "localhost:3000/morningbean" */
export function stripProtocol(url: string): string {
  return url.replace(/^https?:\/\//, "");
}

/** Exchange rate used to pre-fill KHR prices from USD. */
export const KHR_PER_USD = 4000;

/** Max upload size accepted by POST /shop/uploads (and logo / payment QR). */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** New-order polling interval. */
export const POLL_INTERVAL_MS = 5000;

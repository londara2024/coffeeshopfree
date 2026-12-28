import type { OrderStatus, PlanStatus, Size, SubscriptionMethod, SubscriptionPaymentStatus } from "./types";

/**
 * Numbers are shown with English digits (0-9) everywhere: 12 → "12".
 * Kept as one helper so every count, date and badge goes through the same place.
 */
export function khmerDigits(value: number | string): string {
  return String(value);
}

/**
 * One page of an already-loaded list. `page` is 0-based and clamped into range, so a page that
 * no longer exists (after a delete or a narrower filter) shows the last page instead of nothing.
 */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): { items: T[]; page: number; totalPages: number } {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(Math.max(0, page), totalPages - 1);
  return { items: items.slice(p * pageSize, (p + 1) * pageSize), page: p, totalPages };
}

/** 1.5 → "$1.50" */
export function formatUsd(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 6000 → "6,000៛" */
export function formatKhr(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")}៛`;
}

/** Dual currency: "$1.50 · 6,000៛" */
export function formatPrice(usd: number, khr: number): string {
  return `${formatUsd(usd)} · ${formatKhr(khr)}`;
}

export const SIZE_LABEL: Record<Size, string> = { S: "តូច", M: "កណ្តាល", L: "ធំ", ONE: "ធម្មតា" };
export const SUGAR_LEVELS = [0, 25, 50, 75, 100] as const;
/** Sugar level picked until the customer chooses another (product page and quick add). */
export const DEFAULT_SUGAR_LEVEL = 50;

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  NEW: "ថ្មី",
  PREPARING: "កំពុងធ្វើ",
  COMPLETED: "បានបញ្ចប់",
  CANCELLED: "បានបោះបង់",
};

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  FREE: "ឥតគិតថ្លៃ",
  PAID: "បានបង់",
  CLOSED: "បានបិទ",
};

export const PAYMENT_STATUS_LABEL: Record<SubscriptionPaymentStatus, string> = {
  PENDING: "រង់ចាំ",
  VERIFIED: "បានផ្ទៀងផ្ទាត់",
  REJECTED: "បានបដិសេធ",
};

export const SUBSCRIPTION_METHOD_LABEL: Record<SubscriptionMethod, string> = {
  KHQR_BAKONG: "KHQR (Bakong)",
  ABA: "ABA",
  CASH: "សាច់ប្រាក់",
  OTHER: "ផ្សេងៗ",
};

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO → "08/12/2026" */
export function formatDateKh(iso: string): string {
  const d = new Date(iso);
  return khmerDigits(`${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`);
}

/** ISO → "08/12/2026 · 10:15" */
export function formatDateTimeKh(iso: string): string {
  const d = new Date(iso);
  return `${formatDateKh(iso)} · ${khmerDigits(`${pad(d.getHours())}:${pad(d.getMinutes())}`)}`;
}

/** ISO → "09:42" */
export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const KH_DAYS = ["អាទិត្យ", "ចន្ទ", "អង្គារ", "ពុធ", "ព្រហស្បតិ៍", "សុក្រ", "សៅរ៍"];
const KH_MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];

/** Date → "ថ្ងៃអង្គារ ទី 08 ខែធ្នូ ឆ្នាំ 2026" */
export function formatLongDateKh(date: Date = new Date()): string {
  return `ថ្ងៃ${KH_DAYS[date.getDay()]} ទី ${khmerDigits(pad(date.getDate()))} ខែ${KH_MONTHS[date.getMonth()]} ឆ្នាំ ${khmerDigits(date.getFullYear())}`;
}

/** Local date → "2026-12-08" (for API query params) */
export function toIsoDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Join class names, skipping falsy values. */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

import { ApiError } from "@mb/ui";
import { MAX_UPLOAD_BYTES } from "./config";

export const SLUG_RE = /^[a-z0-9-]{3,40}$/;

/** "012 345-678" → "012345678" (the server also strips spaces). */
export function normalizePhone(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function validatePhone(value: string): string | null {
  const v = normalizePhone(value);
  if (!v) return "សូមបញ្ចូលលេខទូរស័ព្ទ";
  if (!/^\d{8,15}$/.test(v)) return "លេខទូរស័ព្ទត្រូវមានតែលេខ ៨ ដល់ ១៥ ខ្ទង់";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "សូមបញ្ចូលពាក្យសម្ងាត់";
  if (value.length < 6) return "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួអក្សរ";
  return null;
}

export function validateSlug(value: string): string | null {
  if (!value) return "សូមបញ្ចូលអាសយដ្ឋានហាង";
  if (!SLUG_RE.test(value)) return "ប្រើតែអក្សរ a-z លេខ 0-9 និង - ចន្លោះ ៣ ដល់ ៤០ តួ";
  return null;
}

/** Lower-case and drop characters that are not allowed in a slug. */
export function cleanSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 40);
}

/** "012345678" → "012 345 678" for display. */
export function formatPhone(phone: string): string {
  const d = normalizePhone(phone);
  if (!/^\d+$/.test(d) || d.length < 7) return phone;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

/** Client-side check for JPG/PNG images under 2 MB. Returns a Khmer error or null. */
export function validateImageFile(file: File): string | null {
  if (!["image/jpeg", "image/png"].includes(file.type)) return "សូមជ្រើសរើសរូបភាព JPG ឬ PNG";
  if (file.size >= MAX_UPLOAD_BYTES) return "រូបភាពត្រូវតែតូចជាង 2MB";
  return null;
}

/** Message to show for any thrown error. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return "មានបញ្ហា សូមព្យាយាមម្តងទៀត";
}

/** Server-side field errors, if any. */
export function fieldErrors(err: unknown): Record<string, string> {
  return err instanceof ApiError && err.fields ? err.fields : {};
}

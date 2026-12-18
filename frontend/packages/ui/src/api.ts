import type { ApiErrorBody } from "./types";

export const API_BASE_URL =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) || "http://localhost:8080/api";

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message || "មានបញ្ហា សូមព្យាយាមម្តងទៀត");
    this.status = status;
    this.code = body.error || "UNKNOWN";
    this.fields = body.fields;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** JWT; omit for public endpoints */
  token?: string | null;
  /** Called on 401 (e.g. clear token + redirect to login) */
  onUnauthorized?: () => void;
  signal?: AbortSignal;
  /** Extra request headers, e.g. Idempotency-Key */
  headers?: Record<string, string>;
};

/** Random key for the Idempotency-Key header (same key on retry = no duplicate order). */
export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** JSON fetch wrapper for the Morning Bean API. Throws ApiError on non-2xx. */
export async function apiFetch<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { ...opts.headers, Accept: "application/json" };
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers,
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
      signal: opts.signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, { error: "NETWORK", message: "មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ" });
  }

  if (res.status === 401 && opts.onUnauthorized) opts.onUnauthorized();
  if (!res.ok) {
    let body: Partial<ApiErrorBody> = {};
    try {
      body = await res.json();
    } catch {
      /* empty body */
    }
    throw new ApiError(res.status, body);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Upload one file as multipart `file`. */
export function apiUpload<T>(path: string, file: File, token: string | null, onUnauthorized?: () => void) {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<T>(path, { method: "POST", body: form, token, onUnauthorized });
}

// ---- token storage (per app, browser only) ----
export function createTokenStore(key: string) {
  return {
    get(): string | null {
      try {
        return typeof window === "undefined" ? null : window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(token: string) {
      try {
        window.localStorage.setItem(key, token);
      } catch {
        /* storage unavailable */
      }
    },
    clear() {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* storage unavailable */
      }
    },
  };
}

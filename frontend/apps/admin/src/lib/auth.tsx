"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, createTokenStore, type AdminAuthResponse, type AdminUser } from "@mb/ui";

export const adminToken = createTokenStore("mb_admin_token");

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface AdminAuthValue {
  admin: AdminUser | null;
  /** Authenticated JSON call; redirects to /login on 401. */
  api: <T>(path: string, init?: { method?: Method; body?: unknown }) => Promise<T>;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthValue | null>(null);

export async function loginAdmin(email: string, password: string, code: string) {
  const res = await apiFetch<AdminAuthResponse>("/auth/admin/login", {
    method: "POST",
    body: { email: email.trim(), password, code: code.trim() },
  });
  adminToken.set(res.token);
  return res;
}

/** Guards the authenticated area: loads /admin/me, redirects to /login without a valid token. */
export function AdminAuthProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminUser | null>(null);

  const logout = useCallback(() => {
    adminToken.clear();
    setAdmin(null);
    router.replace("/login");
  }, [router]);

  const api = useCallback(
    <T,>(path: string, init: { method?: Method; body?: unknown } = {}) =>
      apiFetch<T>(path, { ...init, token: adminToken.get(), onUnauthorized: logout }),
    [logout],
  );

  useEffect(() => {
    if (!adminToken.get()) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    api<AdminUser>("/admin/me")
      .then((me) => !cancelled && setAdmin(me))
      .catch(() => {
        // 401 is handled by onUnauthorized; for network errors keep the token and show the app shell
        if (!cancelled) setAdmin({ id: 0, name: "", email: "" });
      });
    return () => {
      cancelled = true;
    };
  }, [api, router]);

  const value = useMemo(() => ({ admin, api, logout }), [admin, api, logout]);
  if (!admin) return <>{fallback}</>;
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdmin(): AdminAuthValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminAuthProvider");
  return ctx;
}

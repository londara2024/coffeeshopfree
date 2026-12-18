"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  apiFetch,
  apiUpload,
  Icon,
  Spinner,
  toIsoDate,
  type Dashboard,
  type ShopOrder,
  type ShopOrderList,
  type ShopProfile,
} from "@mb/ui";
import { tokenStore } from "./auth";
import { POLL_INTERVAL_MS } from "./config";
import { playBeep, unlockAudio } from "./sound";
import { errorMessage } from "./validation";
import { btnPrimary } from "./ui";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type ApiOptions = { method?: Method; body?: unknown; signal?: AbortSignal };

export interface ShopContextValue {
  shop: ShopProfile;
  setShop: (shop: ShopProfile) => void;
  refreshShop: () => Promise<void>;
  logout: () => void;
  /** Authenticated JSON call; 401 logs out. */
  api: <T>(path: string, opts?: ApiOptions) => Promise<T>;
  /** Authenticated multipart upload of one `file`. */
  upload: <T>(path: string, file: File) => Promise<T>;
  /** NEW + PREPARING orders (sidebar badge). */
  activeOrderCount: number;
  refreshBadge: () => void;
  /** Orders that arrived since the owner last dismissed the alert (newest first). */
  newOrders: ShopOrder[];
  dismissNewOrders: () => void;
  /** Increments whenever polling finds new orders, so pages can refetch. */
  ordersVersion: number;
  /** True when a chime was blocked by the browser autoplay policy. */
  soundBlocked: boolean;
  enableSound: () => void;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function useShop(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside <ShopProvider>");
  return ctx;
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [shop, setShop] = useState<ShopProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [newOrders, setNewOrders] = useState<ShopOrder[]>([]);
  const [ordersVersion, setOrdersVersion] = useState(0);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const loggingOut = useRef(false);

  const logout = useCallback(() => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    tokenStore.clear();
    router.replace("/login");
  }, [router]);

  const api = useCallback(
    <T,>(path: string, opts: ApiOptions = {}) =>
      apiFetch<T>(path, { ...opts, token: tokenStore.get(), onUnauthorized: logout }),
    [logout],
  );

  const upload = useCallback(
    <T,>(path: string, file: File) => apiUpload<T>(path, file, tokenStore.get(), logout),
    [logout],
  );

  const loadShop = useCallback(async () => {
    setLoadError(null);
    try {
      setShop(await api<ShopProfile>("/shop/me"));
    } catch (err) {
      if (!loggingOut.current) setLoadError(errorMessage(err));
    }
  }, [api]);

  // Initial auth check.
  useEffect(() => {
    if (!tokenStore.get()) {
      loggingOut.current = true;
      router.replace("/login");
      return;
    }
    void loadShop();
  }, [loadShop, router]);

  const refreshShop = useCallback(async () => {
    setShop(await api<ShopProfile>("/shop/me"));
  }, [api]);

  const closed = shop?.planStatus === "CLOSED";
  const shopId = shop?.id;

  const refreshBadge = useCallback(() => {
    if (closed) return;
    api<Dashboard>("/shop/dashboard")
      .then((d) => setActiveOrderCount(d.activeOrderCount))
      .catch(() => {
        /* badge is best-effort */
      });
  }, [api, closed]);

  useEffect(() => {
    if (shopId) refreshBadge();
  }, [shopId, refreshBadge]);

  // Unlock Web Audio on the first user gesture (autoplay policy).
  useEffect(() => {
    const onGesture = () => {
      void unlockAudio().then((ok) => {
        if (ok) {
          setSoundBlocked(false);
          window.removeEventListener("pointerdown", onGesture);
          window.removeEventListener("keydown", onGesture);
        }
      });
    };
    window.addEventListener("pointerdown", onGesture);
    window.addEventListener("keydown", onGesture);
    return () => {
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
    };
  }, []);

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = !!shop?.soundEnabled;

  // New-order polling. afterId is seeded from existing orders so they never ring.
  useEffect(() => {
    if (!shopId || closed) return;
    let stopped = false;
    let afterId: number | null = null;
    let inFlight = false;

    const maxId = (orders: ShopOrder[], start: number) => orders.reduce((m, o) => Math.max(m, o.id), start);

    const seed = async () => {
      const today = await api<ShopOrderList>(`/shop/orders?date=${toIsoDate()}&status=ALL`);
      if (today.orders.length > 0) return maxId(today.orders, 0);
      // No orders today: silently swallow everything that already exists.
      const all = await api<ShopOrder[]>("/shop/orders/new?afterId=0");
      return maxId(all, 0);
    };

    const tick = async () => {
      if (stopped || inFlight) return;
      inFlight = true;
      try {
        if (afterId === null) {
          afterId = await seed();
          return;
        }
        const fresh = await api<ShopOrder[]>(`/shop/orders/new?afterId=${afterId}`);
        if (stopped || fresh.length === 0) return;
        afterId = maxId(fresh, afterId);
        const sorted = [...fresh].sort((a, b) => b.id - a.id);
        setNewOrders((prev) => [...sorted, ...prev].slice(0, 20));
        setOrdersVersion((v) => v + 1);
        refreshBadge();
        if (soundEnabledRef.current) {
          const played = await playBeep();
          if (!played) setSoundBlocked(true);
        }
      } catch {
        /* keep polling; transient errors are ignored */
      } finally {
        inFlight = false;
      }
    };

    void tick();
    const timer = window.setInterval(() => void tick(), POLL_INTERVAL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [shopId, closed, api, refreshBadge]);

  const dismissNewOrders = useCallback(() => setNewOrders([]), []);
  const enableSound = useCallback(() => {
    void unlockAudio().then((ok) => {
      if (ok) {
        setSoundBlocked(false);
        void playBeep();
      }
    });
  }, []);

  const value = useMemo<ShopContextValue | null>(
    () =>
      shop
        ? {
            shop,
            setShop,
            refreshShop,
            logout,
            api,
            upload,
            activeOrderCount,
            refreshBadge,
            newOrders,
            dismissNewOrders,
            ordersVersion,
            soundBlocked,
            enableSound,
          }
        : null,
    [
      shop,
      refreshShop,
      logout,
      api,
      upload,
      activeOrderCount,
      refreshBadge,
      newOrders,
      dismissNewOrders,
      ordersVersion,
      soundBlocked,
      enableSound,
    ],
  );

  if (!value) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        {loadError ? (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-light-error-container text-light-error">
              <Icon name="cloud_off" />
            </span>
            <p className="font-body text-body-md text-light-on-surface">{loadError}</p>
            <div className="flex gap-3">
              <button type="button" className={btnPrimary} onClick={() => void loadShop()}>
                ព្យាយាមម្តងទៀត
              </button>
              <button
                type="button"
                className="font-label text-label-lg text-light-primary hover:underline"
                onClick={logout}
              >
                ចាកចេញ
              </button>
            </div>
          </>
        ) : (
          <Spinner />
        )}
      </div>
    );
  }

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

/** Body for PUT /shop/me built from the current profile plus overrides. */
export function profileUpdateBody(
  shop: ShopProfile,
  patch: Partial<Pick<ShopProfile, "name" | "phone" | "soundEnabled" | "paymentQrType">>,
) {
  return {
    name: patch.name ?? shop.name,
    phone: patch.phone ?? shop.phone,
    soundEnabled: patch.soundEnabled ?? shop.soundEnabled,
    paymentQrType: patch.paymentQrType !== undefined ? patch.paymentQrType : shop.paymentQrType,
  };
}

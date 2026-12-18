"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn, formatUsd, Icon, ProductImage } from "@mb/ui";
import { useShop } from "@/lib/shop-context";
import { formatPhone } from "@/lib/validation";

const NAV = [
  { href: "/dashboard", label: "ផ្ទាំងគ្រប់គ្រង", icon: "dashboard" },
  { href: "/orders", label: "ការកុម្ម៉ង់", icon: "receipt_long", badge: true },
  { href: "/products", label: "ផលិតផល", icon: "local_cafe" },
  { href: "/categories", label: "ប្រភេទផលិតផល", icon: "category" },
  { href: "/qr", label: "QR Code", icon: "qr_code_2" },
  { href: "/settings", label: "ការកំណត់", icon: "settings" },
  { href: "/subscription", label: "ការជាវ", icon: "credit_card" },
] as const;

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-light-error px-1.5 font-label text-label-md text-light-on-error tabular-nums">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function ShopLogo({ size = "h-10 w-10" }: { size?: string }) {
  const { shop } = useShop();
  return (
    <span className={cn("shrink-0 overflow-hidden rounded-full border border-light-outline-variant/60", size)}>
      <ProductImage src={shop.logoUrl} alt={shop.name} iconSize={20} />
    </span>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { shop, activeOrderCount, logout } = useShop();
  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 px-2 pt-1">
          <ShopLogo />
          <span className="truncate font-display text-title-lg text-light-on-surface">{shop.name}</span>
        </div>
        <nav aria-label="ម៉ឺនុយគ្រប់គ្រងហាង" className="flex flex-col gap-1.5">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 font-label text-label-lg transition-colors duration-state-change ease-state-change",
                  active
                    ? "bg-light-primary text-light-on-primary"
                    : "text-light-on-surface-variant hover:bg-light-surface-container",
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon name={item.icon} className="text-[20px]" />
                  <span>{item.label}</span>
                </span>
                {"badge" in item && <Badge count={activeOrderCount} />}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="border-t border-light-outline-variant/50 pt-4">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 font-label text-label-lg text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
        >
          <Icon name="logout" className="text-[20px]" />
          <span>ចាកចេញ</span>
        </button>
      </div>
    </div>
  );
}

function ClosedBanner() {
  const { shop } = useShop();
  if (shop.planStatus !== "CLOSED") return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-light-error bg-light-error-container/40 px-4 py-3"
    >
      <div className="flex items-start gap-3">
        <Icon name="error_outline" className="mt-0.5 shrink-0 text-[22px] text-light-error" />
        <div className="flex flex-col">
          <p className="font-title text-title-md text-light-error">វេបសាយរបស់អ្នកត្រូវបានបិទ</p>
          <p className="font-body text-body-sm text-light-on-surface">
            {shop.closedReason === "ADMIN"
              ? "ហាងត្រូវបានបិទដោយអ្នកគ្រប់គ្រងប្រព័ន្ធ។ សូមទាក់ទងមកយើងខ្ញុំ។"
              : "អតិថិជនមិនអាចមើលម៉ឺនុយ ឬកុម្ម៉ង់បានទេ។ សូមបង់ប្រាក់ $1 ដើម្បីបើកវេបសាយវិញ។"}
          </p>
        </div>
      </div>
      <Link
        href="/subscription"
        className="inline-flex items-center justify-center rounded-full bg-light-error px-5 py-2 font-label text-label-lg text-light-on-error transition-transform duration-state-change ease-state-change active:scale-95"
      >
        បង់ប្រាក់
      </Link>
    </div>
  );
}

/** "ការកុម្ម៉ង់ថ្មី #1024 · $4.25 · 012 345 678 | មើល" */
function NewOrderBanner() {
  const { newOrders, dismissNewOrders, soundBlocked, enableSound, shop } = useShop();
  const router = useRouter();
  if (newOrders.length === 0) return null;
  const latest = newOrders[0];
  const more = newOrders.length - 1;
  return (
    <section
      aria-label="ការជូនដំណឹងការកុម្ម៉ង់ថ្មី"
      aria-live="assertive"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-light-outline-variant bg-light-secondary-container px-4 py-3 sm:px-5 sm:py-3.5"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-primary text-light-on-primary">
          <Icon name="notifications_active" className="text-[20px]" />
        </span>
        <div className="flex min-w-0 flex-col">
          <p className="font-title text-title-md text-light-on-surface tabular-nums">
            ការកុម្ម៉ង់ថ្មី #{latest.orderNo} · {formatUsd(latest.totalUsd)} · {formatPhone(latest.customerPhone)}
          </p>
          {more > 0 && (
            <p className="font-body text-body-sm text-light-on-surface-variant">និង {more} ការកុម្ម៉ង់ផ្សេងទៀត</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {soundBlocked && shop.soundEnabled && (
          <button
            type="button"
            onClick={enableSound}
            className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-lowest px-3 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-container"
          >
            <Icon name="volume_up" className="text-[18px]" />
            បើកសំឡេង
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            dismissNewOrders();
            router.push("/orders");
          }}
          className="inline-flex items-center justify-center rounded-full bg-light-primary px-5 py-2 font-label text-label-lg text-light-on-primary transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-95"
        >
          មើល
        </button>
        <button
          type="button"
          onClick={dismissNewOrders}
          aria-label="បិទការជូនដំណឹង"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-container-high"
        >
          <Icon name="close" className="text-[20px]" />
        </button>
      </div>
    </section>
  );
}

/** Reminds the owner to allow sound when the browser blocked autoplay before any order arrived. */
function SoundHint() {
  const { soundBlocked, enableSound, newOrders, shop } = useShop();
  if (!soundBlocked || !shop.soundEnabled || newOrders.length > 0) return null;
  return (
    <button
      type="button"
      onClick={enableSound}
      className="flex items-center gap-2 self-start rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-high"
    >
      <Icon name="volume_off" className="text-[18px] text-light-primary" />
      កម្មវិធីរុករកបានរារាំងសំឡេង · ចុចដើម្បីបើក
    </button>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const { shop, activeOrderCount } = useShop();

  useEffect(() => setDrawerOpen(false), [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  return (
    <div className="flex min-h-screen bg-light-surface">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-light-outline-variant/60 bg-light-surface-container-lowest p-5 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="ម៉ឺនុយ">
          <div className="absolute inset-0 bg-light-scrim/40" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto bg-light-surface-container-lowest p-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="បិទម៉ឺនុយ"
              className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-container"
            >
              <Icon name="close" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="បើកម៉ឺនុយ"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-light-on-surface hover:bg-light-surface-container"
          >
            <Icon name="menu" />
            {activeOrderCount > 0 && (
              <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-light-error" aria-hidden="true" />
            )}
          </button>
          <span className="min-w-0 flex-1 truncate font-display text-title-lg text-light-on-surface">{shop.name}</span>
          <Link
            href="/orders"
            aria-label="ការកុម្ម៉ង់"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-light-on-surface hover:bg-light-surface-container"
          >
            <Icon name="receipt_long" />
            {activeOrderCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5">
                <Badge count={activeOrderCount} />
              </span>
            )}
          </Link>
        </header>

        <main className="flex w-full min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
          <div className="flex flex-col gap-3 empty:hidden">
            <ClosedBanner />
            <NewOrderBanner />
            <SoundHint />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

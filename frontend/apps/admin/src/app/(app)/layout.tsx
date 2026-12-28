"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, Spinner, cn } from "@mb/ui";
import { AdminAuthProvider, useAdmin } from "@/lib/auth";

const NAV = [
  { href: "/shops", label: "ហាងទាំងអស់", icon: "storefront" },
  { href: "/payments", label: "ការបង់ប្រាក់", icon: "payments" },
  { href: "/payment-qr", label: "QR បង់ប្រាក់", icon: "qr_code_2" },
  { href: "/backups", label: "បម្រុងទុកទិន្នន័យ", icon: "backup" },
];

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2 pt-1">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-light-outline-variant/60 bg-light-surface-container text-light-primary">
        <Icon name="admin_panel_settings" className="text-[22px]" />
      </div>
      <span className="font-title text-title-md text-light-on-surface">អ្នកគ្រប់គ្រងប្រព័ន្ធ</span>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { logout, admin } = useAdmin();
  const item =
    "flex items-center gap-3 rounded-lg px-3.5 py-2.5 font-label text-label-lg transition-colors duration-state-change ease-state-change";
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-col gap-6">
        <Brand />
        <nav aria-label="ម៉ឺនុយអ្នកគ្រប់គ្រងប្រព័ន្ធ" className="flex flex-col gap-1.5">
          {NAV.map((n) => {
            const active = pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  item,
                  active
                    ? "bg-light-primary text-light-on-primary"
                    : "text-light-on-surface-variant hover:bg-light-surface-container",
                )}
              >
                <Icon name={n.icon} className="text-[20px]" />
                <span>{n.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="flex flex-col gap-2 border-t border-light-outline-variant/50 pt-4">
        {admin?.email && (
          <span className="truncate px-3.5 font-mono text-mono-sm text-light-on-surface-variant">{admin.email}</span>
        )}
        <button
          type="button"
          onClick={logout}
          className={cn(item, "text-light-on-surface-variant hover:bg-light-surface-container")}
        >
          <Icon name="logout" className="text-[20px]" />
          <span>ចាកចេញ</span>
        </button>
      </div>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  return (
    <div className="flex min-h-screen bg-light-surface">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-light-outline-variant/60 bg-light-surface-container-lowest p-5 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-light-scrim/40" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-64 bg-light-surface-container-lowest p-5 shadow-lg">
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="បើកម៉ឺនុយ"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <Icon name="menu" className="text-[22px]" />
          </button>
          <span className="font-title text-title-md text-light-on-surface">អ្នកគ្រប់គ្រងប្រព័ន្ធ</span>
        </header>
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="flex max-w-6xl flex-col gap-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthProvider fallback={<Spinner className="min-h-screen" />}>
      <Shell>{children}</Shell>
    </AdminAuthProvider>
  );
}

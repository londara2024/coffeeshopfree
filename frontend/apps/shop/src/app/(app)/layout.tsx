import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { ShopProvider } from "@/lib/shop-context";

export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  return (
    <ShopProvider>
      <AppShell>{children}</AppShell>
    </ShopProvider>
  );
}

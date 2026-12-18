"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { tokenStore } from "@/lib/auth";

/** Guest-only pages: a logged-in owner is sent to the dashboard. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    if (tokenStore.get()) router.replace("/dashboard");
  }, [router]);
  return <>{children}</>;
}

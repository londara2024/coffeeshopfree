"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@mb/ui";
import { tokenStore } from "@/lib/auth";

export default function RootPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(tokenStore.get() ? "/dashboard" : "/login");
  }, [router]);
  return <Spinner className="min-h-screen" />;
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@mb/ui";
import { adminToken } from "@/lib/auth";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(adminToken.get() ? "/shops" : "/login");
  }, [router]);
  return <Spinner className="min-h-screen" />;
}

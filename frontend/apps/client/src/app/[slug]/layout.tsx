import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ShopShell } from "@/components/ShopShell";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/i;

/**
 * Shop data is fetched once on the client (ShopProvider) and shared by every page under
 * /{slug}, so moving between menu / product / cart is instant. Obviously invalid slugs
 * (e.g. "favicon.ico") 404 right away without calling the API.
 */
export default async function ShopLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) notFound();
  return (
    <ShopShell key={slug} slug={slug}>
      {children}
    </ShopShell>
  );
}

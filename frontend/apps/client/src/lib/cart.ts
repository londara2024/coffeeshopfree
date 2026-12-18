import { SIZE_LABEL, type PublicProduct, type PublicShop, type Size } from "@mb/ui";

/** One line in the customer's cart (snapshot of the product at the time it was added). */
export interface CartLine {
  key: string;
  productId: number;
  name: string;
  imageUrl: string | null;
  size: Size;
  sugarLevel: number | null;
  addonIds: number[];
  addonNames: string[];
  note: string | null;
  quantity: number;
  unitPriceUsd: number;
  unitPriceKhr: number;
}

export interface NewLine {
  product: PublicProduct;
  size: Size;
  sugarLevel: number | null;
  addonIds: number[];
  note: string | null;
  quantity: number;
}

export const MAX_QTY = 99;
export const MAX_LINES = 50;

const SIZE_ORDER: Record<Size, number> = { S: 0, M: 1, L: 2, ONE: 3 };

export function sortedSizes(product: PublicProduct) {
  return [...product.sizes].sort((a, b) => SIZE_ORDER[a.size] - SIZE_ORDER[b.size]);
}

export function defaultSize(product: PublicProduct) {
  return product.sizes.find((s) => s.isDefault) ?? sortedSizes(product)[0] ?? null;
}

/** Round a USD amount to cents (avoids 0.1 + 0.2 artifacts). */
export const roundUsd = (n: number) => Math.round(n * 100) / 100;

/** Cart line identity: identical configurations merge into one line. */
export function lineKey(productId: number, size: Size, sugarLevel: number | null, addonIds: number[], note: string | null) {
  const addons = [...addonIds].sort((a, b) => a - b).join(",");
  return `${productId}|${size}|${sugarLevel ?? "-"}|${addons}|${(note ?? "").trim()}`;
}

/** Unit price for a product configuration, or null if the size/add-ons don't exist. */
export function unitPrice(product: PublicProduct, size: Size, addonIds: number[]) {
  const s = product.sizes.find((x) => x.size === size);
  if (!s) return null;
  let usd = s.priceUsd;
  let khr = s.priceKhr;
  for (const id of addonIds) {
    const addon = product.addons.find((a) => a.id === id);
    if (!addon) return null;
    usd += addon.priceUsd;
    khr += addon.priceKhr;
  }
  return { usd: roundUsd(usd), khr: Math.round(khr) };
}

export function buildLine(input: NewLine): CartLine | null {
  const { product, size, sugarLevel, quantity } = input;
  const note = input.note?.trim() ? input.note.trim() : null;
  const addonIds = [...new Set(input.addonIds)].sort((a, b) => a - b);
  const price = unitPrice(product, size, addonIds);
  if (!price) return null;
  return {
    key: lineKey(product.id, size, sugarLevel, addonIds, note),
    productId: product.id,
    name: product.name,
    imageUrl: product.imageUrl,
    size,
    sugarLevel: product.hasSugarLevel ? sugarLevel : null,
    addonIds,
    addonNames: addonIds.map((id) => product.addons.find((a) => a.id === id)?.name ?? ""),
    note,
    quantity: Math.min(MAX_QTY, Math.max(1, quantity)),
    unitPriceUsd: price.usd,
    unitPriceKhr: price.khr,
  };
}

export type LineIssue = "OUT_OF_STOCK" | "UNAVAILABLE" | null;

export interface ResolvedLine extends CartLine {
  issue: LineIssue;
  lineTotalUsd: number;
  lineTotalKhr: number;
}

/** Re-price a stored line against the current menu and flag lines that can't be ordered any more. */
export function resolveLine(line: CartLine, shop: PublicShop | null): ResolvedLine {
  let resolved: CartLine = line;
  let issue: LineIssue = null;
  if (shop) {
    const product = shop.products.find((p) => p.id === line.productId);
    const price = product ? unitPrice(product, line.size, line.addonIds) : null;
    if (!product || !price) {
      issue = "UNAVAILABLE";
    } else {
      if (product.outOfStock) issue = "OUT_OF_STOCK";
      resolved = {
        ...line,
        name: product.name,
        imageUrl: product.imageUrl,
        addonNames: line.addonIds.map((id) => product.addons.find((a) => a.id === id)?.name ?? ""),
        unitPriceUsd: price.usd,
        unitPriceKhr: price.khr,
      };
    }
  }
  return {
    ...resolved,
    issue,
    lineTotalUsd: roundUsd(resolved.unitPriceUsd * resolved.quantity),
    lineTotalKhr: resolved.unitPriceKhr * resolved.quantity,
  };
}

/** "ទំហំ កណ្តាល · ស្ករ 50% · គុជ, គ្រីម" */
export function optionsSummary(line: Pick<CartLine, "size" | "sugarLevel" | "addonNames">) {
  const parts: string[] = [];
  if (line.size !== "ONE") parts.push(`ទំហំ ${SIZE_LABEL[line.size]}`);
  if (line.sugarLevel !== null) parts.push(`ស្ករ ${line.sugarLevel}%`);
  const addons = line.addonNames.filter(Boolean);
  if (addons.length) parts.push(addons.join(", "));
  return parts.join(" · ");
}

const SIZES: Size[] = ["S", "M", "L", "ONE"];

function isCartLine(v: unknown): v is CartLine {
  if (!v || typeof v !== "object") return false;
  const l = v as Record<string, unknown>;
  return (
    typeof l.key === "string" &&
    typeof l.productId === "number" &&
    typeof l.name === "string" &&
    (l.imageUrl === null || typeof l.imageUrl === "string") &&
    SIZES.includes(l.size as Size) &&
    (l.sugarLevel === null || typeof l.sugarLevel === "number") &&
    Array.isArray(l.addonIds) &&
    l.addonIds.every((x) => typeof x === "number") &&
    Array.isArray(l.addonNames) &&
    (l.note === null || typeof l.note === "string") &&
    typeof l.quantity === "number" &&
    l.quantity >= 1 &&
    typeof l.unitPriceUsd === "number" &&
    typeof l.unitPriceKhr === "number"
  );
}

/** Validate cart data read from storage. */
export function parseCart(raw: unknown): CartLine[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(isCartLine).slice(0, MAX_LINES);
}

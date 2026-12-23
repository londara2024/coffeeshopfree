"use client";

import { DEFAULT_SUGAR_LEVEL, Icon, ProductImage, SIZE_LABEL, SUGAR_LEVELS, cn, formatPrice, formatUsd, type PublicProduct, type Size } from "@mb/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { BackToMenuPill, CartPill, DesktopHeader, primaryPillClass } from "@/components/Headers";
import { FavoriteButton } from "@/components/FavoriteButton";
import { QtyStepper } from "@/components/QtyStepper";
import { IconIllustration, StatusScreen } from "@/components/StatusScreen";
import { defaultSize, roundUsd, sortedSizes, unitPrice } from "@/lib/cart";
import { useCart } from "@/lib/cart-context";
import { useShop } from "@/lib/shop-context";
import { useToast } from "@/lib/toast";
import { OUT_OF_STOCK } from "@/lib/use-quick-add";

export default function ProductPage() {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const shop = useShop();
  const product = shop.products.find((p) => String(p.id) === id);

  if (!product) {
    return (
      <StatusScreen illustration={<IconIllustration name="no_drinks" />} title="រកមិនឃើញភេសជ្ជៈនេះទេ" body="ប្រហែលជាហាងបានដកវាចេញពីម៉ឺនុយ">
        <Link href={`/${slug}`} className={primaryPillClass}>
          ត្រឡប់ទៅម៉ឺនុយ
        </Link>
      </StatusScreen>
    );
  }
  return <ProductDetail key={product.id} product={product} slug={slug} />;
}

const SIZE_COLS = ["grid-cols-1", "grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4"];

function ProductDetail({ product, slug }: { product: PublicProduct; slug: string }) {
  const shop = useShop();
  const router = useRouter();
  const { addLine } = useCart();
  const toast = useToast();

  const sizes = sortedSizes(product);
  const [size, setSize] = useState<Size | null>(defaultSize(product)?.size ?? null);
  const [sugar, setSugar] = useState<number>(DEFAULT_SUGAR_LEVEL);
  const [addonIds, setAddonIds] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [qty, setQty] = useState(1);

  const selected = sizes.find((s) => s.size === size) ?? null;
  const unit = size ? unitPrice(product, size, addonIds) : null;
  const totalUsd = unit ? roundUsd(unit.usd * qty) : 0;
  const allAddonsFree = product.addons.every((a) => a.priceUsd === 0 && a.priceKhr === 0);
  const showSizes = sizes.length > 1 || (sizes.length === 1 && sizes[0].size !== "ONE");
  const canAdd = !product.outOfStock && !!unit;

  const toggleAddon = (id: number) => setAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = () => {
    if (!canAdd || !size) return;
    const result = addLine({
      product,
      size,
      sugarLevel: product.hasSugarLevel ? sugar : null,
      addonIds,
      note,
      quantity: qty,
    });
    if (result === "ok") {
      toast(`បានបន្ថែម ${product.name}`);
      router.push(`/${slug}`);
    } else if (result === "full") {
      toast("ការកុម្ម៉ង់មានភេសជ្ជៈច្រើនពេកហើយ", "error");
    } else {
      toast("មិនអាចបន្ថែមភេសជ្ជៈនេះបានទេ", "error");
    }
  };

  const ctaLabel = product.outOfStock ? OUT_OF_STOCK : `បន្ថែមទៅការកុម្ម៉ង់ · ${formatUsd(totalUsd)}`;
  const ctaClass =
    "inline-flex items-center justify-center rounded-full bg-light-primary px-6 py-3.5 font-label text-label-lg text-light-on-primary tabular-nums transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-[0.99] disabled:bg-light-surface-container-highest disabled:text-light-on-surface-variant disabled:active:scale-100";

  return (
    <div className="flex min-h-screen flex-col pb-24 md:pb-0">
      <DesktopHeader slug={slug} name={shop.name} logoUrl={shop.logoUrl}>
        <BackToMenuPill slug={slug} />
        <CartPill slug={slug} />
      </DesktopHeader>

      <div className="mx-auto grid w-full max-w-md grid-cols-1 items-start md:max-w-5xl md:gap-10 md:px-8 md:py-8 lg:grid-cols-12">
        {/* Photo */}
        <div className="lg:col-span-5">
          <div className="relative aspect-square w-full overflow-hidden bg-light-surface-container md:rounded-2xl md:border md:border-light-outline-variant/50 md:shadow-sm">
            <ProductImage src={product.imageUrl} alt={product.name} iconSize={72} />
            <div className="absolute top-4 right-4 left-4 flex items-center justify-between">
              <Link
                href={`/${slug}`}
                aria-label="ត្រឡប់ក្រោយ"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container-lowest/90 text-light-on-surface shadow-sm transition-transform duration-state-change ease-state-change hover:bg-light-surface-container-lowest active:scale-95 md:invisible"
              >
                <Icon name="arrow_back" className="text-[20px]!" />
              </Link>
              <FavoriteButton productId={product.id} name={product.name} size="lg" />
            </div>
            {product.outOfStock && (
              <span className="absolute bottom-4 left-4 rounded-full bg-light-inverse-surface/85 px-3 py-1 font-label text-label-lg text-light-inverse-on-surface">
                {OUT_OF_STOCK}
              </span>
            )}
          </div>
        </div>

        {/* Options */}
        <main className="flex flex-col gap-3.5 px-page-margin pt-4 md:gap-5 md:px-0 md:pt-0 lg:col-span-7">
          <section className="flex flex-col gap-1 md:gap-1.5">
            <h1 className="font-title text-display-lg-mobile text-light-on-surface md:text-headline-md">{product.name}</h1>
            {selected && (
              <p className="font-title text-title-md text-light-primary tabular-nums md:text-title-lg">
                {formatPrice(selected.priceUsd, selected.priceKhr)}
              </p>
            )}
            {product.description && (
              <p className="pt-0.5 font-body text-body-md text-pretty text-light-on-surface-variant md:pt-0">{product.description}</p>
            )}
          </section>

          {showSizes && (
            <section aria-labelledby="size-heading" className="flex flex-col gap-2 md:gap-2.5">
              <h2 id="size-heading" className="font-title text-title-md text-light-on-surface">
                ទំហំ
              </h2>
              <div className={cn("grid gap-2 md:gap-3", SIZE_COLS[Math.min(sizes.length, 4)])}>
                {sizes.map((s) => {
                  const active = s.size === size;
                  return (
                    <button
                      key={s.size}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSize(s.size)}
                      className={cn(
                        "flex min-h-12 flex-col items-center justify-center rounded-xl px-3 py-2 transition-colors duration-state-change ease-state-change active:scale-95 md:px-4 md:py-2.5",
                        active
                          ? "bg-light-primary text-light-on-primary"
                          : "bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:hover:bg-light-surface-container",
                      )}
                    >
                      <span className="font-label text-label-lg">{SIZE_LABEL[s.size]}</span>
                      <span className="font-body text-body-sm tabular-nums">{formatUsd(s.priceUsd)}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {product.hasSugarLevel && (
            <section aria-labelledby="sugar-heading" className="flex flex-col gap-2 md:gap-2.5">
              <h2 id="sugar-heading" className="font-title text-title-md text-light-on-surface">
                កម្រិតស្ករ
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {SUGAR_LEVELS.map((lvl) => {
                  const active = lvl === sugar;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSugar(lvl)}
                      className={cn(
                        "inline-flex min-h-10 items-center justify-center rounded-full px-3.5 py-1.5 font-label text-label-lg tabular-nums transition-colors duration-state-change ease-state-change active:scale-95 md:px-4 md:py-2",
                        active
                          ? "bg-light-primary text-light-on-primary"
                          : "bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high",
                      )}
                    >
                      {lvl}%
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {product.addons.length > 0 && (
            <section aria-labelledby="extras-heading" className="flex flex-col gap-2 md:gap-2.5">
              <div className="flex items-center gap-2">
                <h2 id="extras-heading" className="font-title text-title-md text-light-on-surface">
                  បន្ថែម
                </h2>
                {allAddonsFree && (
                  <span className="inline-flex items-center rounded-full bg-success-container px-2.5 py-0.5 font-label text-label-md text-on-success-container">
                    ឥតគិតថ្លៃ
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:gap-3">
                {product.addons.map((a) => {
                  const free = a.priceUsd === 0 && a.priceKhr === 0;
                  return (
                    <label
                      key={a.id}
                      className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-2.5 transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low has-[:checked]:border-light-primary md:rounded-xl md:py-3"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={addonIds.includes(a.id)}
                          onChange={() => toggleAddon(a.id)}
                          className="h-5 w-5 shrink-0 rounded-sm accent-light-primary"
                        />
                        <span className="font-body text-body-md text-light-on-surface">{a.name}</span>
                      </span>
                      <span className="shrink-0 font-label text-label-md text-on-success-container tabular-nums">
                        {free ? "ឥតគិតថ្លៃ" : `+${formatPrice(a.priceUsd, a.priceKhr)}`}
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <label htmlFor="drink-note" className="font-title text-title-md text-light-on-surface">
              កំណត់ចំណាំ (ស្រេចចិត្ត)
            </label>
            <textarea
              id="drink-note"
              rows={2}
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ឧ. ទឹកកកតិច ឬ សូមដាក់ស្ករតិច..."
              className="w-full rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
          </section>

          {/* Mobile: centered stepper; the CTA is fixed at the bottom. */}
          <section aria-label="ចំនួន" className="flex items-center justify-center pt-1 md:hidden">
            <QtyStepper value={qty} onChange={setQty} />
          </section>

          {/* Web: stepper + CTA inline. */}
          <section className="hidden flex-wrap items-center gap-4 pt-3 md:flex">
            <QtyStepper value={qty} onChange={setQty} />
            <button type="button" onClick={submit} disabled={!canAdd} className={cn(ctaClass, "min-w-56 flex-1 shadow-sm")}>
              {ctaLabel}
            </button>
          </section>
        </main>
      </div>

      <div className="fixed bottom-4 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-page-margin md:hidden">
        <button type="button" onClick={submit} disabled={!canAdd} className={cn(ctaClass, "w-full shadow-lg")}>
          {ctaLabel}
        </button>
      </div>
    </div>
  );
}

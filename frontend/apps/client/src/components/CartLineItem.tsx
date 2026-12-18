"use client";

import { Icon, ProductImage, formatPrice } from "@mb/ui";
import { optionsSummary, type ResolvedLine } from "@/lib/cart";
import { useCart } from "@/lib/cart-context";
import { OUT_OF_STOCK } from "@/lib/use-quick-add";
import { QtyStepper } from "./QtyStepper";

export function CartLineItem({ line }: { line: ResolvedLine }) {
  const { setQuantity, removeLine } = useCart();
  const summary = optionsSummary(line);
  return (
    <article className="flex flex-col gap-2.5 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-lowest p-3 shadow-sm md:gap-3 md:rounded-xl md:p-4">
      <div className="flex items-start gap-3 md:gap-4">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-light-surface-container md:h-20 md:w-20 md:rounded-lg">
          <ProductImage src={line.imageUrl} alt={line.name} iconSize={28} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 font-title text-title-md break-words text-light-on-surface">{line.name}</h2>
            <button
              type="button"
              onClick={() => removeLine(line.key)}
              aria-label={`លុប ${line.name}`}
              className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-light-on-surface-variant transition-colors duration-state-change ease-state-change after:absolute after:-inset-1.5 after:content-[''] hover:bg-light-error-container/40 hover:text-light-error active:scale-90 md:h-8 md:w-8 md:after:-inset-1"
            >
              <Icon name="delete" className="text-[18px]!" />
            </button>
          </div>
          {summary && <p className="font-body text-body-sm text-light-on-surface-variant">{summary}</p>}
          {line.note && (
            <p className="mt-1 inline-flex w-fit max-w-full items-center gap-1.5 rounded-md bg-light-surface-container-low px-2 py-1 font-body text-body-sm text-light-on-surface-variant">
              <Icon name="edit_note" className="shrink-0 text-[15px]! text-light-primary" />
              <span className="min-w-0 break-words">ចំណាំ: {line.note}</span>
            </p>
          )}
          {line.issue && (
            <p className="mt-1 inline-flex items-center gap-1 font-label text-label-md text-light-error">
              <Icon name="error" className="text-[16px]!" />
              {line.issue === "OUT_OF_STOCK" ? OUT_OF_STOCK : "ភេសជ្ជៈនេះមិនមានក្នុងម៉ឺនុយទៀតទេ"}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-light-outline-variant/30 pt-1 md:pt-2">
        <QtyStepper size="sm" value={line.quantity} onChange={(q) => setQuantity(line.key, q)} />
        <span className="font-title text-title-md text-light-on-surface tabular-nums">
          {formatPrice(line.lineTotalUsd, line.lineTotalKhr)}
        </span>
      </div>
    </article>
  );
}

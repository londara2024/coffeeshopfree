"use client";

import { cn, formatPrice, formatTime, Icon, ORDER_STATUS_LABEL, SIZE_LABEL, type OrderItem, type ShopOrder } from "@mb/ui";
import { formatPhone } from "@/lib/validation";
import { ButtonSpinner } from "./fields";

const STATUS_BADGE: Record<ShopOrder["status"], string> = {
  NEW: "bg-light-primary text-light-on-primary",
  PREPARING: "bg-light-secondary-container text-light-on-secondary-container",
  COMPLETED: "bg-success-container text-on-success-container",
  CANCELLED: "bg-light-error-container text-light-on-error-container",
};

const ORDER_TYPE_LABEL: Record<ShopOrder["orderType"], string> = {
  DINE_IN: "ទិញផ្ទាល",
  TAKEAWAY: "កាម៉ង",
};

function itemDetails(item: OrderItem): string {
  const parts: string[] = [];
  if (item.size !== "ONE") parts.push(SIZE_LABEL[item.size]);
  if (item.sugarLevel !== null) parts.push(`ស្ករ ${item.sugarLevel}%`);
  parts.push(...item.addons);
  return parts.join(" · ");
}

export type OrderAction = { status?: ShopOrder["status"]; paid?: boolean };

export function OrderCard({
  order,
  busy,
  onUpdate,
}: {
  order: ShopOrder;
  /** Which field is being saved, if any. */
  busy: "status" | "paid" | null;
  onUpdate: (patch: OrderAction) => void;
}) {
  const active = order.status === "NEW" || order.status === "PREPARING";
  return (
    <article
      className={cn(
        "flex h-full flex-col justify-between gap-4 rounded-xl p-5 shadow-sm",
        active
          ? "border-2 border-light-primary/60 bg-light-surface-container-low"
          : "border border-light-outline-variant/60 bg-light-surface-container-lowest",
        order.status === "CANCELLED" && "opacity-70",
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-headline text-title-lg text-light-on-surface tabular-nums">#{order.orderNo}</span>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-label-md",
                STATUS_BADGE[order.status],
              )}
            >
              {ORDER_STATUS_LABEL[order.status]}
            </span>
          </div>
          <span className="shrink-0 font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {formatTime(order.createdAt)}
          </span>
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 font-title text-title-md text-light-on-surface">
              <Icon name="person" className="text-[16px] text-light-on-surface-variant" />
              <span className="truncate">{order.customerName || "អតិថិជន"}</span>
            </span>
            <a
              href={`tel:${order.customerPhone}`}
              className="inline-flex items-center gap-1.5 font-body text-body-md text-light-on-surface-variant tabular-nums hover:text-light-primary"
            >
              <Icon name="call" className="text-[16px] text-light-on-surface-variant" />
              <span>{formatPhone(order.customerPhone)}</span>
            </a>
            <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
              <Icon name={order.orderType === "DINE_IN" ? "table_restaurant" : "takeout_dining"} className="text-[16px]" />
              <span>{ORDER_TYPE_LABEL[order.orderType]}</span>
            </span>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {order.paymentMethod === "KHQR" ? (
              <span className="inline-flex items-center rounded-full bg-khqr-red px-2.5 py-0.5 font-headline text-label-md text-on-khqr-red">
                KHQR
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-light-surface-container px-2.5 py-0.5 font-label text-label-md text-light-on-surface-variant">
                សាច់ប្រាក់
              </span>
            )}
            {order.paymentMethod === "KHQR" && (
              <button
                type="button"
                disabled={busy !== null || order.status === "CANCELLED"}
                onClick={() => onUpdate({ paid: !order.paid })}
                aria-pressed={order.paid}
                title={order.paid ? "ចុចដើម្បីសម្គាល់ថាមិនទាន់បង់" : "ចុចដើម្បីសម្គាល់ថាបានបង់"}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-label-md transition-colors duration-state-change ease-state-change disabled:opacity-60",
                  order.paid
                    ? "bg-success-container text-on-success-container"
                    : "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container",
                )}
              >
                {busy === "paid" ? (
                  <ButtonSpinner />
                ) : (
                  <Icon name={order.paid ? "check_circle" : "radio_button_unchecked"} className="text-[14px]" />
                )}
                {order.paid ? "បានបង់" : "មិនទាន់បង់"}
              </button>
            )}
          </div>
        </div>

        <ul className="flex flex-col gap-1.5 border-t border-light-outline-variant/50 pt-2">
          {order.items.map((item, i) => {
            const details = itemDetails(item);
            return (
              <li key={i} className="font-body text-body-sm text-light-on-surface">
                {item.productName} ×{item.quantity}
                {details && (
                  <>
                    {" · "}
                    <span className="text-light-on-surface-variant">{details}</span>
                  </>
                )}
                {item.note && (
                  <div className="mt-0.5 flex w-fit items-center gap-1 rounded-md bg-light-surface-container px-2 py-0.5 text-light-on-surface-variant">
                    <Icon name="edit_note" className="shrink-0 text-[14px] text-light-primary" />
                    <span>ចំណាំ: {item.note}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-light-outline-variant/50 pt-3">
        <div className="flex flex-col">
          <span className="font-body text-body-sm text-light-on-surface-variant">សរុប</span>
          <span className="font-title text-title-md text-light-primary tabular-nums">
            {formatPrice(order.totalUsd, order.totalKhr)}
          </span>
        </div>
        {active ? (
          <div className="flex items-center gap-2">
            {order.status === "NEW" && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => onUpdate({ status: "PREPARING" })}
                className="inline-flex items-center gap-1 rounded-full bg-light-secondary-container px-3 py-1.5 font-label text-label-md text-light-on-secondary-container transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-high disabled:opacity-60"
              >
                <Icon name="coffee_maker" className="text-[16px]" />
                <span>ចាប់ផ្តើមធ្វើ</span>
              </button>
            )}
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => onUpdate({ status: "COMPLETED" })}
              className="inline-flex items-center gap-1 rounded-full bg-light-primary px-3 py-1.5 font-label text-label-md text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container disabled:opacity-60"
            >
              {busy === "status" ? <ButtonSpinner /> : <Icon name="check" className="text-[16px]" />}
              <span>រួចរាល់</span>
            </button>
          </div>
        ) : order.status === "COMPLETED" ? (
          <span className="inline-flex items-center gap-1 font-label text-label-md text-on-success-container">
            <Icon name="check_circle" className="text-[16px]" />
            <span>រួចរាល់{order.completedAt ? ` · ${formatTime(order.completedAt)}` : ""}</span>
          </span>
        ) : null}
      </div>
    </article>
  );
}

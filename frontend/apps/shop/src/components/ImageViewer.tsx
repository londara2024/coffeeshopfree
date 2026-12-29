"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@mb/ui";

/** Full-size popup for an image (e.g. the payment QR). Closes on the X, Escape or a click outside. */
export function ImageViewer({ src, alt, onClose }: { src: string | null; alt: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const latest = useRef(onClose);
  latest.current = onClose;

  useEffect(() => {
    if (!src) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [src]);

  if (!src) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/70 p-4">
      <div className="absolute inset-0" aria-hidden="true" onClick={onClose} />
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="block max-h-[85vh] w-auto max-w-[min(92vw,28rem)] rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest shadow-2xl"
        />
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="បិទ"
          className="absolute -top-3 -right-3 flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface shadow-md transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
        >
          <Icon name="close" className="text-[22px]" />
        </button>
      </div>
    </div>
  );
}

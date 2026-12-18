"use client";

import { useState } from "react";
import { Icon, type ShopProfile } from "@mb/ui";
import { profileUpdateBody, useShop } from "@/lib/shop-context";
import { unlockAudio, playBeep } from "@/lib/sound";
import { errorMessage } from "@/lib/validation";

/** "សំឡេងការកុម្ម៉ង់ថ្មី: បើក/បិទ" — saved immediately with PUT /shop/me. */
export function SoundToggle() {
  const { shop, setShop, api } = useShop();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = shop.soundEnabled;

  async function toggle() {
    const next = !on;
    setBusy(true);
    setError(null);
    if (next) {
      // The click is a user gesture: unlock audio and play a preview.
      if (await unlockAudio()) void playBeep();
    }
    try {
      setShop(await api<ShopProfile>("/shop/me", { method: "PUT", body: profileUpdateBody(shop, { soundEnabled: next }) }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        aria-pressed={on}
        disabled={busy}
        onClick={() => void toggle()}
        className="inline-flex items-center gap-2 rounded-full border border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-lg text-light-on-surface shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low disabled:opacity-60"
      >
        <Icon name={on ? "volume_up" : "volume_off"} className="text-[20px] text-light-primary" />
        <span>សំឡេងការកុម្ម៉ង់ថ្មី: {on ? "បើក" : "បិទ"}</span>
      </button>
      {error && <span className="font-body text-body-sm text-light-error">{error}</span>}
    </div>
  );
}

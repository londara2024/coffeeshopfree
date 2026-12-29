"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  cn,
  ErrorBanner,
  Icon,
  ProductImage,
  type PaymentQrType,
  type ShopProfile,
} from "@mb/ui";
import { ButtonSpinner, FieldError, Switch } from "@/components/fields";
import { SuccessBanner } from "@/components/states";
import { ImageViewer } from "@/components/ImageViewer";
import { stripProtocol } from "@/lib/config";
import { useShop } from "@/lib/shop-context";
import { SecurityPanel } from "./SecurityPanel";
import { TelegramPanel } from "./TelegramPanel";
import { card, inputClass, inputErrorClass } from "@/lib/ui";
import {
  errorMessage,
  fieldErrors,
  formatPhone,
  normalizePhone,
  validateImageFile,
  validatePhone,
} from "@/lib/validation";

const QR_TABS: { key: PaymentQrType; label: string }[] = [
  { key: "ABA", label: "ABA" },
  { key: "KHQR", label: "KHQR" },
];

const sectionCls = cn(card, "flex flex-col gap-5 p-5 sm:p-6");
const fieldLabel = "font-label text-label-lg text-light-on-surface";

export default function SettingsPage() {
  const { shop, setShop, api, upload } = useShop();

  const [name, setName] = useState(shop.name);
  const [phone, setPhone] = useState(formatPhone(shop.phone));
  const [qrType, setQrType] = useState<PaymentQrType>(
    shop.paymentQrType ?? "KHQR",
  );
  const [sound, setSound] = useState(shop.soundEnabled);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewQr, setViewQr] = useState(false);

  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const qrInput = useRef<HTMLInputElement>(null);

  // ABA and KHQR each have their own image; the tab saved with «រក្សាទុក» is the one customers see.
  const qrForTab = (qrType === "ABA" ? shop.paymentQrAbaUrl : shop.paymentQrKhqrUrl) ?? null;

  async function onUpload(kind: "logo" | "qr", file: File | undefined) {
    if (!file) return;
    const setBusy = kind === "logo" ? setLogoBusy : setQrBusy;
    const setErr = kind === "logo" ? setLogoError : setQrError;
    setErr(null);
    const err = validateImageFile(file);
    if (err) {
      setErr(err);
      return;
    }
    setBusy(true);
    try {
      const profile = await upload<ShopProfile>(
        kind === "logo" ? "/shop/me/logo" : `/shop/me/payment-qr?type=${qrType}`,
        file,
      );
      setShop(profile);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
      const input = kind === "logo" ? logoInput.current : qrInput.current;
      if (input) input.value = "";
    }
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "សូមបញ្ចូលឈ្មោះហាង";
    const p = validatePhone(phone);
    if (p) next.phone = p;
    setErrors(next);
    setFormError(null);
    setSaved(false);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const profile = await api<ShopProfile>("/shop/me", {
        method: "PUT",
        body: {
          name: name.trim(),
          phone: normalizePhone(phone),
          soundEnabled: sound,
          paymentQrType: qrType,
        },
      });
      setShop(profile);
      setSaved(true);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const dirty =
    name !== shop.name ||
    normalizePhone(phone) !== shop.phone ||
    qrType !== (shop.paymentQrType ?? "KHQR") ||
    sound !== shop.soundEnabled;

  return (
    <div className="flex w-full flex-col gap-6">
      <form
        onSubmit={onSave}
        noValidate
        className="flex w-full max-w-3xl flex-col gap-6"
      >
        <header>
          <h1 className="font-title text-headline-md text-light-on-surface">
            ការកំណត់
          </h1>
        </header>

        {/* Shop info */}
        <section aria-labelledby="shop-info-heading" className={sectionCls}>
          <h2
            id="shop-info-heading"
            className="font-title text-title-lg text-light-on-surface"
          >
            ព័ត៌មានហាង
          </h2>

          <div className="flex items-center gap-4">
            <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-light-outline-variant/60">
              <ProductImage src={shop.logoUrl} alt={shop.name} iconSize={26} />
              {logoBusy && (
                <span className="absolute inset-0 flex items-center justify-center bg-light-scrim/30 text-light-on-primary">
                  <ButtonSpinner />
                </span>
              )}
            </span>
            <div className="flex flex-col gap-1.5">
              <input
                ref={logoInput}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={(e) => void onUpload("logo", e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={logoBusy}
                onClick={() => logoInput.current?.click()}
                className="inline-flex items-center gap-1.5 self-start rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60"
              >
                <Icon name="photo_camera" className="text-[18px]" />
                <span>ប្តូរ</span>
              </button>
              <span className="font-body text-body-md text-light-on-surface-variant">
                JPG ឬ PNG តិចជាង 2MB
              </span>
            </div>
          </div>
          <FieldError>{logoError}</FieldError>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="shop-name" className={fieldLabel}>
                ឈ្មោះហាង
              </label>
              <input
                id="shop-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={cn(inputClass, errors.name && inputErrorClass)}
              />
              <FieldError>{errors.name}</FieldError>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="shop-phone" className={fieldLabel}>
                លេខទូរស័ព្ទហាង
              </label>
              <input
                id="shop-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={cn(
                  inputClass,
                  "font-mono tabular-nums",
                  errors.phone && inputErrorClass,
                )}
              />
              <FieldError>{errors.phone}</FieldError>
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <label htmlFor="shop-address" className={fieldLabel}>
                អាសយដ្ឋានហាង
              </label>
              <div className="relative flex items-center">
                <input
                  id="shop-address"
                  readOnly
                  value={stripProtocol(shop.menuUrl)}
                  className="w-full cursor-default rounded-lg border border-light-outline-variant/80 bg-light-surface-container px-3.5 py-2.5 pr-10 font-mono text-body-md text-light-on-surface-variant outline-none"
                />
                <Icon
                  name="lock"
                  className="pointer-events-none absolute right-3.5 text-[18px] text-light-on-surface-variant"
                />
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                អាសយដ្ឋានហាងមិនអាចផ្លាស់ប្តូរបានទេ
              </p>
            </div>
          </div>
        </section>

        {/* Customer payment */}
        <section aria-labelledby="payment-heading" className={sectionCls}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="payment-heading"
              className="font-title text-title-lg text-light-on-surface"
            >
              ការបង់ប្រាក់ពីអតិថិជន
            </h2>
            <div
              className="inline-flex rounded-full bg-light-surface-container p-0.5"
              role="tablist"
              aria-label="ប្រភេទ QR"
            >
              {QR_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={qrType === t.key}
                  onClick={() => setQrType(t.key)}
                  className={cn(
                    "rounded-full px-4 py-1.5 font-label text-label-lg transition-colors duration-state-change ease-state-change",
                    qrType === t.key
                      ? "bg-light-primary text-light-on-primary"
                      : "text-light-on-surface-variant hover:text-light-on-surface",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            {qrForTab ? (
              // Uploaded QR image (already has its own design): show it as it is, with only a border.
              <div className="relative w-44 max-w-full shrink-0">
                <button
                  type="button"
                  onClick={() => setViewQr(true)}
                  aria-label="មើល QR ទំហំធំ"
                  title="ចុចដើម្បីមើលទំហំធំ"
                  className="block w-full cursor-zoom-in rounded-xl transition-opacity duration-state-change ease-state-change hover:opacity-90"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrForTab}
                    alt="QR បង់ប្រាក់"
                    className="block h-auto w-full rounded-xl border border-light-outline-variant shadow-sm"
                  />
                </button>
                {qrBusy && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-light-scrim/30 text-light-on-primary">
                    <ButtonSpinner />
                  </span>
                )}
              </div>
            ) : (
              <div className="w-40 shrink-0 overflow-hidden rounded-xl border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
                <div
                  className={cn(
                    "flex items-center justify-between px-3 py-2",
                    qrType === "KHQR"
                      ? "bg-khqr-red text-on-khqr-red"
                      : "bg-light-tertiary-container text-light-on-tertiary",
                  )}
                >
                  <span className="font-display text-label-lg tracking-wide">
                    {qrType}
                  </span>
                  <Icon name="qr_code_2" className="text-[18px]" />
                </div>
                <div className="flex flex-col items-center gap-2 p-3">
                  <span className="w-full truncate text-center font-display text-label-md text-light-on-surface">
                    {shop.name}
                  </span>
                  <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-md bg-light-surface-container">
                    <span className="px-2 text-center font-body text-body-sm text-light-on-surface-variant">
                      មិនទាន់មាន QR
                    </span>
                    {qrBusy && (
                      <span className="absolute inset-0 flex items-center justify-center bg-light-scrim/30 text-light-on-primary">
                        <ButtonSpinner />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <ImageViewer
              src={viewQr ? qrForTab : null}
              alt="QR បង់ប្រាក់"
              onClose={() => setViewQr(false)}
            />

            <div className="flex w-full flex-1 flex-col gap-3">
              <input
                ref={qrInput}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={(e) => void onUpload("qr", e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={qrBusy}
                onClick={() => qrInput.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-light-outline-variant bg-light-surface px-5 py-6 text-center transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
                  <Icon name="upload" className="text-[22px]" />
                </span>
                <span className="font-label text-label-lg text-light-on-surface">
                  {qrForTab ? `ប្តូររូបភាព ${qrType} QR` : `បញ្ចូលរូបភាព ${qrType} QR`}
                </span>
                <span className="font-body text-body-md text-light-on-surface-variant">
                  JPG ឬ PNG តិចជាង 2MB
                </span>
              </button>
              <FieldError>{qrError}</FieldError>
              <p className="flex items-center gap-1.5 font-body text-body-md text-light-on-surface-variant">
                <Icon
                  name="info"
                  className="shrink-0 text-[18px] text-light-primary"
                />
                <span>
                  ជ្រើស ABA ឬ KHQR រួចចុច «រក្សាទុក» — អតិថិជនដែលបង់ដោយស្កេន QR នឹងឃើញរូបដែលបានជ្រើស
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Telegram */}
        <section aria-labelledby="telegram-heading" className={sectionCls}>
          <h2
            id="telegram-heading"
            className="font-title text-title-lg text-light-on-surface"
          >
            ការជូនដំណឹងតាម Telegram
          </h2>

          <TelegramPanel />

          <div className="flex items-center justify-between gap-4 border-t border-light-outline-variant/50 pt-4">
            <span
              id="dashboard-sound-label"
              className="font-body text-body-md text-light-on-surface"
            >
              សំឡេងនៅលើផ្ទាំងគ្រប់គ្រង
            </span>
            <Switch
              checked={sound}
              onChange={setSound}
              labelledBy="dashboard-sound-label"
            />
          </div>
        </section>

        {formError && <ErrorBanner>{formError}</ErrorBanner>}
        {saved && !dirty && <SuccessBanner>បានរក្សាទុកការកំណត់</SuccessBanner>}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-light-primary px-6 py-3 font-label text-label-lg text-light-on-primary shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-primary/90 disabled:opacity-60"
          >
            {saving && <ButtonSpinner />}
            <span>រក្សាទុក</span>
          </button>
        </div>
      </form>

      <SecurityPanel />
    </div>
  );
}

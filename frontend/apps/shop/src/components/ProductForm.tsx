"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  cn,
  ErrorBanner,
  Icon,
  SIZE_LABEL,
  formatUsd,
  type ProductRequest,
  type ProductSize,
  type ShopCategory,
  type ShopProduct,
  type Size,
} from "@mb/ui";
import { KHR_PER_USD } from "@/lib/config";
import { useShop } from "@/lib/shop-context";
import { btnPrimary, btnSecondary, card, inputClass, inputErrorClass, labelClass } from "@/lib/ui";
import { errorMessage, fieldErrors, validateImageFile } from "@/lib/validation";
import { ButtonSpinner, FieldError, Switch } from "./fields";

type SizeKey = Exclude<Size, "ONE">;
const SIZE_KEYS: SizeKey[] = ["S", "M", "L"];

type PriceRow = { enabled: boolean; usd: string; khr: string; khrAuto: boolean };
type Addon = { name: string; priceUsd: number; priceKhr: number };
type Mode = "sizes" | "single";

const emptyRow = (enabled: boolean): PriceRow => ({ enabled, usd: "", khr: "", khrAuto: true });

function rowFrom(s: ProductSize | undefined, enabled: boolean): PriceRow {
  if (!s) return emptyRow(enabled);
  return { enabled, usd: String(s.priceUsd), khr: String(s.priceKhr), khrAuto: false };
}

/** Keep digits and one dot, max 2 decimals. */
function cleanUsd(v: string): string {
  const s = v.replace(/[^\d.]/g, "");
  const [int, ...rest] = s.split(".");
  if (rest.length === 0) return int;
  return `${int}.${rest.join("").slice(0, 2)}`;
}

function usdToKhr(usd: string): string {
  const n = Number.parseFloat(usd);
  return Number.isFinite(n) && n >= 0 ? String(Math.round(n * KHR_PER_USD)) : "";
}

function withUsd(row: PriceRow, usd: string): PriceRow {
  const v = cleanUsd(usd);
  return row.khrAuto || row.khr === "" ? { ...row, usd: v, khr: usdToKhr(v), khrAuto: true } : { ...row, usd: v };
}

function withKhr(row: PriceRow, khr: string): PriceRow {
  const v = khr.replace(/\D/g, "").slice(0, 9);
  return { ...row, khr: v, khrAuto: v === "" };
}

function PriceInputs({
  row,
  label,
  error,
  onChange,
  disabled,
}: {
  row: PriceRow;
  label: string;
  error?: boolean;
  onChange: (row: PriceRow) => void;
  disabled?: boolean;
}) {
  const box = cn(
    "flex items-center overflow-hidden rounded-lg bg-light-surface-container-lowest",
    error ? "border-2 border-light-error" : "border border-light-outline-variant focus-within:border-light-primary",
    disabled && "opacity-50",
  );
  return (
    <>
      <div className={box}>
        <span className="border-r border-light-outline-variant/60 bg-light-surface-container px-3 py-2 font-headline text-body-md text-light-on-surface-variant">
          $
        </span>
        <input
          aria-label={`តម្លៃ${label} (USD)`}
          inputMode="decimal"
          placeholder="0.00"
          disabled={disabled}
          value={row.usd}
          onChange={(e) => onChange(withUsd(row, e.target.value))}
          className="w-full min-w-0 border-none bg-transparent px-3 py-2 font-body text-body-md text-light-on-surface outline-none tabular-nums"
        />
      </div>
      <div className={box}>
        <input
          aria-label={`តម្លៃ${label} (KHR)`}
          inputMode="numeric"
          placeholder="0"
          disabled={disabled}
          value={row.khr ? Number(row.khr).toLocaleString("en-US") : ""}
          onChange={(e) => onChange(withKhr(row, e.target.value))}
          className="w-full min-w-0 border-none bg-transparent px-3 py-2 font-body text-body-md text-light-on-surface outline-none tabular-nums"
        />
        <span className="border-l border-light-outline-variant/60 bg-light-surface-container px-3 py-2 font-body text-body-md text-light-on-surface-variant">
          ៛
        </span>
      </div>
    </>
  );
}

export function ProductForm({ product, categories }: { product?: ShopProduct; categories: ShopCategory[] }) {
  const router = useRouter();
  const { api, upload } = useShop();
  const isEdit = !!product;

  const initialSingle = product?.sizes.length === 1 && product.sizes[0].size === "ONE";
  const [name, setName] = useState(product?.name ?? "");
  const [categoryId, setCategoryId] = useState<string>(
    product ? (product.categoryId === null ? "" : String(product.categoryId)) : categories[0] ? String(categories[0].id) : "",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(product?.imageUrl ?? null);
  const [hasSugarLevel, setHasSugarLevel] = useState(product?.hasSugarLevel ?? true);
  const [visible, setVisible] = useState(product?.visible ?? true);
  const [outOfStock, setOutOfStock] = useState(product?.outOfStock ?? false);
  const [mode, setMode] = useState<Mode>(initialSingle ? "single" : "sizes");
  const [rows, setRows] = useState<Record<SizeKey, PriceRow>>(() => {
    if (!product || initialSingle) return { S: emptyRow(true), M: emptyRow(true), L: emptyRow(true) };
    const find = (k: SizeKey) => product.sizes.find((s) => s.size === k);
    return { S: rowFrom(find("S"), !!find("S")), M: rowFrom(find("M"), !!find("M")), L: rowFrom(find("L"), !!find("L")) };
  });
  const [single, setSingle] = useState<PriceRow>(() =>
    initialSingle && product ? rowFrom(product.sizes[0], true) : emptyRow(true),
  );
  const [defaultSize, setDefaultSize] = useState<SizeKey>(() => {
    const d = product?.sizes.find((s) => s.isDefault)?.size;
    return d && d !== "ONE" ? d : "M";
  });
  const [addons, setAddons] = useState<Addon[]>(
    product?.addons.map((a) => ({ name: a.name, priceUsd: a.priceUsd, priceKhr: a.priceKhr })) ?? [],
  );
  const [addonDraft, setAddonDraft] = useState("");
  const [addingAddon, setAddingAddon] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const enabledKeys = SIZE_KEYS.filter((k) => rows[k].enabled);
  const effectiveDefault: SizeKey | undefined = enabledKeys.includes(defaultSize) ? defaultSize : enabledKeys[0];

  async function onPickImage(file: File | undefined) {
    if (!file) return;
    setImageError(null);
    const err = validateImageFile(file);
    if (err) {
      setImageError(err);
      return;
    }
    setUploading(true);
    try {
      const res = await upload<{ url: string }>("/shop/uploads", file);
      setImageUrl(res.url);
    } catch (e) {
      setImageError(errorMessage(e));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function commitAddon() {
    const n = addonDraft.trim();
    if (!n) {
      setAddingAddon(false);
      return;
    }
    if (addons.some((a) => a.name === n)) {
      setErrors((e) => ({ ...e, addons: "ជម្រើសនេះមានរួចហើយ" }));
      return;
    }
    setAddons((a) => [...a, { name: n, priceUsd: 0, priceKhr: 0 }]);
    setAddonDraft("");
    setErrors(({ addons: _x, ...rest }) => rest);
  }

  function onAddonKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitAddon();
    } else if (e.key === "Escape") {
      setAddonDraft("");
      setAddingAddon(false);
    }
  }

  function validateRow(row: PriceRow): boolean {
    const usd = Number.parseFloat(row.usd);
    return row.usd !== "" && Number.isFinite(usd) && usd > 0;
  }

  function toSize(size: Size, row: PriceRow, isDefault: boolean): ProductSize {
    const priceUsd = Math.round(Number.parseFloat(row.usd) * 100) / 100;
    const priceKhr = row.khr ? Number.parseInt(row.khr, 10) : Math.round(priceUsd * KHR_PER_USD);
    return { size, priceUsd, priceKhr, isDefault };
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "សូមបញ្ចូលឈ្មោះផលិតផល";
    else if (name.trim().length > 100) next.name = "ឈ្មោះវែងពេក";

    let sizes: ProductSize[] = [];
    if (mode === "single") {
      if (!validateRow(single)) next["price-ONE"] = "សូមបញ្ចូលតម្លៃជាដុល្លារ (ធំជាង 0)";
      else sizes = [toSize("ONE", single, true)];
    } else if (enabledKeys.length === 0) {
      next.sizes = "សូមបើកយ៉ាងហោចណាស់ទំហំមួយ";
    } else {
      for (const k of enabledKeys) {
        if (!validateRow(rows[k])) next[`price-${k}`] = `សូមបញ្ចូលតម្លៃទំហំ${SIZE_LABEL[k]} (ធំជាង 0)`;
      }
      sizes = enabledKeys.map((k) => toSize(k, rows[k], k === effectiveDefault));
    }

    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) {
      setFormError("សូមពិនិត្យព័ត៌មានដែលបានបញ្ចូលម្តងទៀត");
      return;
    }

    const body: ProductRequest = {
      name: name.trim(),
      categoryId: categoryId ? Number(categoryId) : null,
      description: description.trim() || null,
      imageUrl,
      hasSugarLevel,
      visible,
      outOfStock,
      sizes,
      addons,
    };

    setSaving(true);
    try {
      if (isEdit) await api<ShopProduct>(`/shop/products/${product.id}`, { method: "PUT", body });
      else await api<ShopProduct>("/shop/products", { method: "POST", body });
      router.push("/products");
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
      setSaving(false);
    }
  }

  const priceErrors = Object.entries(errors).filter(([k]) => k.startsWith("price-") || k === "sizes");

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
      {/* Image */}
      <section aria-label="រូបភាពផលិតផល" className="flex flex-col gap-3 lg:col-span-4">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          className="hidden"
          onChange={(e) => void onPickImage(e.target.files?.[0])}
        />
        {imageUrl ? (
          <div className={cn(card, "flex flex-col gap-3 p-4")}>
            <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-light-surface-container">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl} alt={name || "រូបភាពផលិតផល"} className="h-full w-full object-cover" />
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-light-scrim/30 text-light-on-primary">
                  <ButtonSpinner />
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className={cn(btnSecondary, "flex-1 px-4 py-2.5")}
              >
                <Icon name="photo_camera" className="text-[18px]" />
                <span>ប្តូររូបភាព</span>
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setImageUrl(null)}
                aria-label="ដករូបភាពចេញ"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-light-error-container/50 text-light-error hover:bg-light-error-container"
              >
                <Icon name="delete" className="text-[18px]" />
              </button>
            </div>
          </div>
        ) : (
          <div className={cn(card, "flex flex-col gap-2 p-4")}>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-2.5 rounded-lg border-2 border-dashed border-light-outline-variant bg-light-surface-container-low p-6 text-center transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
                {uploading ? <ButtonSpinner /> : <Icon name="photo_camera" className="text-[26px]" />}
              </span>
              <span className="font-title text-title-md text-light-on-surface">
                {uploading ? "កំពុងបញ្ចូល…" : "បញ្ចូលរូបភាព"}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">JPG ឬ PNG តិចជាង 2MB</span>
            </button>
          </div>
        )}
        <FieldError>{imageError}</FieldError>
      </section>

      {/* Form */}
      <section className={cn(card, "flex flex-col gap-6 p-5 sm:p-7 lg:col-span-8")}>
        <header>
          <h1 className="font-title text-display-lg-mobile text-light-on-surface">
            {isEdit ? "កែប្រែផលិតផល" : "បន្ថែមផលិតផល"}
          </h1>
        </header>

        <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
          {formError && <ErrorBanner>{formError}</ErrorBanner>}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="product-name" className={labelClass}>
              ឈ្មោះផលិតផល
            </label>
            <input
              id="product-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ឧ. ឡាតេទឹកកក"
              aria-invalid={errors.name ? true : undefined}
              className={cn(inputClass, errors.name && inputErrorClass)}
            />
            <FieldError>{errors.name}</FieldError>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="product-type" className={labelClass}>
              ប្រភេទផលិតផល
            </label>
            <select
              id="product-type"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={cn(inputClass, errors.categoryId && inputErrorClass)}
            >
              <option value="">គ្មានប្រភេទ</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {categories.length === 0 && (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                មិនទាន់មានប្រភេទទេ ·{" "}
                <Link href="/categories" className="text-light-primary hover:underline">
                  បង្កើតប្រភេទ
                </Link>
              </p>
            )}
            <FieldError>{errors.categoryId}</FieldError>
          </div>

          {/* Prices */}
          <div className="flex flex-col gap-3 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-low p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={labelClass}>{mode === "sizes" ? "តម្លៃតាមទំហំ" : "តម្លៃ"}</span>
              <div className="inline-flex rounded-full bg-light-surface-container p-0.5" role="radiogroup" aria-label="របៀបកំណត់តម្លៃ">
                {(
                  [
                    ["sizes", "តាមទំហំ"],
                    ["single", "តម្លៃតែមួយ"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setMode(m)}
                    className={cn(
                      "rounded-full px-3 py-1 font-label text-label-md transition-colors duration-state-change ease-state-change",
                      mode === m ? "bg-light-primary text-light-on-primary" : "text-light-on-surface-variant hover:text-light-on-surface",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              USD / KHR · តម្លៃរៀលបំពេញស្វ័យប្រវត្តិ ($1 = {KHR_PER_USD.toLocaleString("en-US")}៛) ហើយអាចកែបាន
            </p>

            {mode === "single" ? (
              <div className="grid grid-cols-2 gap-3">
                <PriceInputs row={single} label="" error={!!errors["price-ONE"]} onChange={setSingle} />
              </div>
            ) : (
              SIZE_KEYS.map((k) => {
                const row = rows[k];
                return (
                  <div key={k} className="grid grid-cols-2 items-center gap-3 sm:grid-cols-12">
                    <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-4 sm:justify-start">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.enabled}
                          onChange={(e) => setRows((r) => ({ ...r, [k]: { ...r[k], enabled: e.target.checked } }))}
                          className="h-4 w-4 accent-light-primary"
                          aria-label={`បើកទំហំ${SIZE_LABEL[k]}`}
                        />
                        <span
                          className={cn(
                            "inline-flex items-center justify-center rounded-full px-3 py-1 font-label text-label-md",
                            row.enabled ? "bg-light-surface-container text-light-on-surface" : "bg-transparent text-light-on-surface-variant line-through",
                          )}
                        >
                          {SIZE_LABEL[k]}
                        </span>
                      </label>
                      <label
                        className={cn(
                          "flex items-center gap-1.5 font-body text-body-sm",
                          row.enabled ? "cursor-pointer text-light-on-surface-variant" : "pointer-events-none opacity-40",
                        )}
                      >
                        <input
                          type="radio"
                          name="default-size"
                          disabled={!row.enabled}
                          checked={effectiveDefault === k}
                          onChange={() => setDefaultSize(k)}
                          className="h-4 w-4 accent-light-primary"
                        />
                        លំនាំដើម
                      </label>
                    </div>
                    <div className="contents sm:*:col-span-4">
                      <PriceInputs
                        row={row}
                        label={SIZE_LABEL[k]}
                        disabled={!row.enabled}
                        error={!!errors[`price-${k}`]}
                        onChange={(nr) => setRows((r) => ({ ...r, [k]: nr }))}
                      />
                    </div>
                  </div>
                );
              })
            )}
            {priceErrors.map(([k, msg]) => (
              <FieldError key={k}>{msg}</FieldError>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="product-desc" className={labelClass}>
              ការពិពណ៌នា
            </label>
            <textarea
              id="product-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="បញ្ចូលការពិពណ៌នាខ្លី..."
              className={inputClass}
            />
          </div>

          {/* Add-ons + sugar */}
          <div className="flex flex-col gap-3 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-low p-4">
            <span className={labelClass}>ជម្រើសបន្ថែម (ឥតគិតថ្លៃ)</span>
            <div className="flex flex-wrap items-center gap-2">
              {addons.map((a) => (
                <span
                  key={a.name}
                  className="inline-flex items-center gap-1.5 rounded-full bg-light-secondary-container px-3.5 py-1.5 font-label text-label-md text-light-on-secondary-container"
                >
                  <span>
                    {a.name}
                    {a.priceUsd > 0 ? ` +${formatUsd(a.priceUsd)}` : ""}
                  </span>
                  <button
                    type="button"
                    aria-label={`ដកចេញ ${a.name}`}
                    onClick={() => setAddons((list) => list.filter((x) => x.name !== a.name))}
                    className="inline-flex items-center justify-center rounded-full p-0.5 hover:bg-light-surface-container-high"
                  >
                    <Icon name="close" className="text-[16px]" />
                  </button>
                </span>
              ))}
              {addingAddon ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-light-primary bg-light-surface-container-lowest py-0.5 pl-3 pr-1">
                  <input
                    autoFocus
                    value={addonDraft}
                    onChange={(e) => setAddonDraft(e.target.value)}
                    onKeyDown={onAddonKey}
                    placeholder="ឧ. គុជ"
                    aria-label="ឈ្មោះជម្រើសបន្ថែម"
                    maxLength={50}
                    className="w-28 border-none bg-transparent p-0 font-label text-label-md text-light-on-surface outline-none"
                  />
                  <button
                    type="button"
                    onClick={commitAddon}
                    aria-label="បន្ថែម"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-light-primary text-light-on-primary"
                  >
                    <Icon name="check" className="text-[16px]" />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingAddon(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
                >
                  + បន្ថែម
                </button>
              )}
            </div>
            <FieldError>{errors.addons}</FieldError>

            <div className="flex items-center justify-between gap-3 border-t border-light-outline-variant/40 pt-2">
              <span id="sugar-label" className="font-body text-body-md text-light-on-surface">
                បង្ហាញកម្រិតស្ករ
              </span>
              <Switch checked={hasSugarLevel} onChange={setHasSugarLevel} labelledBy="sugar-label" />
            </div>
          </div>

          <div className="flex flex-col divide-y divide-light-outline-variant/40 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-low">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span id="visible-label" className={labelClass}>
                បង្ហាញលើម៉ឺនុយ
              </span>
              <Switch checked={visible} onChange={setVisible} labelledBy="visible-label" />
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="flex flex-col">
                <span id="stock-label" className={labelClass}>
                  អស់ស្តុក
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">អតិថិជនឃើញ ប៉ុន្តែមិនអាចកុម្ម៉ង់បាន</span>
              </span>
              <Switch checked={outOfStock} onChange={setOutOfStock} labelledBy="stock-label" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link href="/products" className={btnSecondary}>
              បោះបង់
            </Link>
            <button type="submit" disabled={saving || uploading} className={cn(btnPrimary, "px-7")}>
              {saving && <ButtonSpinner />}
              <span>រក្សាទុក</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

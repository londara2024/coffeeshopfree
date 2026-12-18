"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, cn, ErrorBanner, Icon, type ShopAuthResponse } from "@mb/ui";
import { AuthShell, submitBtn } from "@/components/AuthShell";
import { CoffeeIllustration } from "@/components/Brand";
import { ButtonSpinner, FieldError, IconField, PasswordField } from "@/components/fields";
import { tokenStore } from "@/lib/auth";
import { MENU_BASE_URL, stripProtocol } from "@/lib/config";
import { useDebounced } from "@/lib/useLoad";
import {
  cleanSlug,
  errorMessage,
  fieldErrors,
  normalizePhone,
  validatePassword,
  validatePhone,
  validateSlug,
} from "@/lib/validation";

type SlugState = "idle" | "invalid" | "checking" | "available" | "taken" | "error";

const BENEFITS = [
  { icon: "qr_code_2", text: "ម៉ឺនុយអនឡាញសម្រាប់ហាងអ្នក" },
  { icon: "send", text: "ទទួលការកុម្ម៉ង់តាម Telegram" },
  { icon: "verified", text: "ឥតគិតថ្លៃ ៣ ខែ បន្ទាប់មកត្រឹមតែ $1 ក្នុងមួយខែ" },
];

function SlugStatus({ state }: { state: SlugState }) {
  if (state === "available")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 font-label text-label-md text-on-success-container">
        <Icon name="check_circle" className="text-[14px]" />
        <span>អាចប្រើបាន</span>
      </span>
    );
  if (state === "taken")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-light-error-container px-2.5 py-0.5 font-label text-label-md text-light-on-error-container">
        <Icon name="cancel" className="text-[14px]" />
        <span>មានគេប្រើរួចហើយ</span>
      </span>
    );
  if (state === "checking")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container px-2.5 py-0.5 font-label text-label-md text-light-on-surface-variant">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
        <span>កំពុងពិនិត្យ…</span>
      </span>
    );
  return null;
}

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [slugState, setSlugState] = useState<SlugState>("idle");

  const debouncedSlug = useDebounced(slug, 450);

  // Suggest a slug from a Latin shop name until the owner edits the slug.
  useEffect(() => {
    if (!slugTouched) setSlug(cleanSlug(name.trim()).replace(/-+/g, "-").replace(/^-|-$/g, ""));
  }, [name, slugTouched]);

  // Live availability check.
  useEffect(() => {
    if (!debouncedSlug) {
      setSlugState("idle");
      return;
    }
    if (validateSlug(debouncedSlug)) {
      setSlugState("invalid");
      return;
    }
    const ctrl = new AbortController();
    setSlugState("checking");
    apiFetch<{ available: boolean }>(`/auth/shop/slug-available?slug=${encodeURIComponent(debouncedSlug)}`, {
      signal: ctrl.signal,
    })
      .then((r) => setSlugState(r.available ? "available" : "taken"))
      .catch(() => {
        if (!ctrl.signal.aborted) setSlugState("error");
      });
    return () => ctrl.abort();
  }, [debouncedSlug]);

  const pending = slug !== debouncedSlug;
  const slugError =
    errors.slug ??
    (slugState === "taken" && !pending ? "អាសយដ្ឋាននេះមានគេប្រើរួចហើយ សូមជ្រើសរើសផ្សេង" : null) ??
    (slugState === "invalid" && !pending && slug ? validateSlug(slug) : null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "សូមបញ្ចូលឈ្មោះហាង";
    const s = validateSlug(slug);
    if (s) next.slug = s;
    else if (slugState === "taken") next.slug = "អាសយដ្ឋាននេះមានគេប្រើរួចហើយ សូមជ្រើសរើសផ្សេង";
    const p = validatePhone(phone);
    if (p) next.phone = p;
    const pw = validatePassword(password);
    if (pw) next.password = pw;
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const res = await apiFetch<ShopAuthResponse>("/auth/shop/register", {
        method: "POST",
        body: { name: name.trim(), slug, phone: normalizePhone(phone), password },
      });
      tokenStore.set(res.token);
      router.replace("/dashboard");
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      aside={
        <div className="flex flex-col gap-8">
          <div className="flex h-36 w-36 items-center justify-center rounded-2xl border border-light-on-primary/15 bg-light-primary-container shadow-sm">
            <CoffeeIllustration />
          </div>
          <ul className="flex flex-col gap-4">
            {BENEFITS.map((b) => (
              <li key={b.icon} className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-primary-container text-light-on-primary">
                  <Icon name={b.icon} className="text-[20px]" />
                </span>
                <span className="font-title text-title-md text-light-on-primary">{b.text}</span>
              </li>
            ))}
          </ul>
        </div>
      }
    >
      <header className="flex flex-col gap-1">
        <h1 className="font-title text-display-lg-mobile text-light-on-surface">ចុះឈ្មោះហាងរបស់អ្នក</h1>
      </header>

      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {formError && <ErrorBanner>{formError}</ErrorBanner>}

        <IconField
          id="shop-name"
          label="ឈ្មោះហាង"
          icon="storefront"
          placeholder="Morning Bean"
          autoComplete="organization"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="shop-slug" className="font-title text-title-md text-light-on-surface">
              អាសយដ្ឋានហាង
            </label>
            <SlugStatus state={pending && slug ? "checking" : slugState} />
          </div>
          <div
            className={cn(
              "flex items-center overflow-hidden rounded-lg bg-light-surface-container-lowest transition-colors duration-state-change ease-state-change",
              slugError
                ? "border-2 border-light-error"
                : "border border-light-outline-variant focus-within:border-light-primary",
            )}
          >
            <span className="max-w-[55%] shrink-0 truncate border-r border-light-outline-variant/60 bg-light-surface-container px-3 py-3 font-mono text-mono-sm text-light-on-surface-variant">
              {stripProtocol(MENU_BASE_URL)}/
            </span>
            <input
              id="shop-slug"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="morningbean"
              value={slug}
              aria-invalid={slugError ? true : undefined}
              aria-describedby="shop-slug-error"
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(cleanSlug(e.target.value));
                setErrors(({ slug: _drop, ...rest }) => rest);
              }}
              className="w-full min-w-0 border-none bg-transparent px-3 py-3 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-on-surface-variant"
            />
          </div>
          <FieldError id="shop-slug-error">{slugError}</FieldError>
          {slugState === "error" && !slugError && (
            <p className="font-body text-body-sm text-light-on-surface-variant">មិនអាចពិនិត្យអាសយដ្ឋានបានទេ</p>
          )}
        </div>

        <IconField
          id="register-phone"
          label="លេខទូរស័ព្ទ"
          icon="call"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="012 345 678"
          inputClassName="tabular-nums"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={errors.phone}
        />

        <PasswordField
          id="register-password"
          label="ពាក្យសម្ងាត់"
          autoComplete="new-password"
          placeholder="បង្កើតពាក្យសម្ងាត់"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        <button type="submit" disabled={submitting || (slugState === "taken" && !pending)} className={submitBtn}>
          {submitting && <ButtonSpinner />}
          <span>ចុះឈ្មោះ</span>
        </button>

        <p className="pt-1 text-center font-body text-body-md text-light-on-surface-variant">
          មានគណនីរួចហើយ?
          <Link href="/login" className="ml-1 font-label text-label-lg text-light-primary hover:underline">
            ចូលគណនី
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch, ErrorBanner, type ShopAuthResponse } from "@mb/ui";
import { AuthShell, submitBtn } from "@/components/AuthShell";
import { CoffeeIllustration } from "@/components/Brand";
import { ButtonSpinner, IconField, PasswordField } from "@/components/fields";
import { tokenStore } from "@/lib/auth";
import { errorMessage, fieldErrors, normalizePhone, validatePhone } from "@/lib/validation";

const INVALID = "លេខទូរស័ព្ទ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [credError, setCredError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    const phoneErr = validatePhone(phone);
    if (phoneErr) next.phone = phoneErr;
    if (!password) next.password = "សូមបញ្ចូលពាក្យសម្ងាត់";
    setErrors(next);
    setCredError(null);
    setFormError(null);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const res = await apiFetch<ShopAuthResponse>("/auth/shop/login", {
        method: "POST",
        body: { phone: normalizePhone(phone), password },
      });
      tokenStore.set(res.token);
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError && (err.code === "INVALID_CREDENTIALS" || err.status === 401)) {
        setCredError(INVALID);
      } else {
        setErrors(fieldErrors(err));
        setFormError(errorMessage(err));
      }
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      aside={
        <>
          <div className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-xl border border-light-on-primary/15 bg-linear-to-br from-light-primary-container to-light-inverse-surface shadow-lg">
            <CoffeeIllustration size={168} />
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="text-balance font-title text-display-lg-mobile text-light-on-primary">
              គ្រប់គ្រងហាងកាហ្វេរបស់អ្នក ដោយងាយស្រួល
            </h2>
            <p className="text-pretty font-body text-body-md text-light-on-primary-container">
              ពិនិត្យការកុម្ម៉ង់ពីភ្ញៀវតាម QR កែប្រែម៉ឺនុយភេសជ្ជៈ និងគ្រប់គ្រងការបើកបិទហាងក្នុងកន្លែងតែមួយ។
            </p>
          </div>
        </>
      }
    >
      <header className="flex flex-col gap-1">
        <h1 className="font-title text-display-lg-mobile text-light-on-surface">ចូលគណនី</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">សូមបញ្ចូលព័ត៌មានម្ចាស់ហាងដើម្បីបន្ត</p>
      </header>

      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {formError && <ErrorBanner>{formError}</ErrorBanner>}
        <IconField
          id="login-phone"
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
          id="login-password"
          label="ពាក្យសម្ងាត់"
          autoComplete="current-password"
          placeholder="បញ្ចូលពាក្យសម្ងាត់"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password ?? credError}
        />

        <div className="flex justify-end">
          <Link href="/forgot-password" className="font-label text-label-lg text-light-primary hover:underline">
            ភ្លេចពាក្យសម្ងាត់?
          </Link>
        </div>

        <button type="submit" disabled={submitting} className={submitBtn}>
          {submitting && <ButtonSpinner />}
          <span>ចូលគណនី</span>
        </button>

        <p className="pt-2 text-center font-body text-body-md text-light-on-surface-variant">
          មិនទាន់មានគណនី?
          <Link href="/register" className="ml-1 font-label text-label-lg text-light-primary hover:underline">
            ចុះឈ្មោះ
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

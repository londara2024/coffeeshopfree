"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { apiFetch, cn, ErrorBanner, Icon } from "@mb/ui";
import { submitBtn } from "@/components/AuthShell";
import { BrandMark } from "@/components/Brand";
import { ButtonSpinner, FieldError, IconField, PasswordField } from "@/components/fields";
import { SuccessBanner } from "@/components/states";
import { errorMessage, fieldErrors, normalizePhone, validatePassword, validatePhone } from "@/lib/validation";

type Step = 1 | 2 | 3 | 4;
const RESEND_SECONDS = 60;

function StepDots({ step, onGo }: { step: Step; onGo: (s: Step) => void }) {
  return (
    <nav aria-label="ជំហានផ្លាស់ប្តូរពាក្យសម្ងាត់" className="flex items-center justify-center gap-3">
      {([1, 2, 3] as const).map((n, i) => (
        <div key={n} className="flex items-center gap-3">
          {i > 0 && <span className="h-0.5 w-8 bg-light-outline-variant" aria-hidden="true" />}
          <button
            type="button"
            disabled={n >= step || step === 4}
            onClick={() => onGo(n)}
            aria-current={n === step ? "step" : undefined}
            aria-label={`ជំហានទី ${n}`}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full font-headline text-label-lg tabular-nums transition-colors duration-state-change ease-state-change",
              n === step || (step === 4 && n === 3)
                ? "bg-light-primary text-light-on-primary"
                : n < step
                  ? "bg-light-secondary-container text-light-on-secondary-container hover:bg-light-surface-container-high"
                  : "bg-light-surface-container text-light-on-surface-variant",
            )}
          >
            {n < step ? <Icon name="check" className="text-[16px]" /> : n}
          </button>
        </div>
      ))}
    </nav>
  );
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>(1);
  const [phone, setPhone] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === 2) boxes.current[0]?.focus();
  }, [step]);

  function reset() {
    setErrors({});
    setFormError(null);
    setNotice(null);
  }

  async function sendCode(isResend = false) {
    reset();
    const p = validatePhone(phone);
    if (p) {
      setErrors({ phone: p });
      return;
    }
    setBusy(true);
    try {
      await apiFetch<void>("/auth/shop/forgot-password/request", {
        method: "POST",
        body: { phone: normalizePhone(phone) },
      });
      setCooldown(RESEND_SECONDS);
      if (isResend) {
        setDigits(["", "", "", "", "", ""]);
        setNotice("បានផ្ញើលេខកូដថ្មីទៅ Telegram របស់អ្នក");
      }
      setStep(2);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault();
    reset();
    const code = digits.join("");
    if (!/^\d{6}$/.test(code)) {
      setErrors({ code: "សូមបញ្ចូលលេខកូដ ៦ ខ្ទង់" });
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ resetToken: string }>("/auth/shop/forgot-password/verify", {
        method: "POST",
        body: { phone: normalizePhone(phone), code },
      });
      setResetToken(res.resetToken);
      setStep(3);
    } catch (err) {
      setErrors({ code: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    reset();
    const next: Record<string, string> = {};
    const pw = validatePassword(password);
    if (pw) next.newPassword = pw;
    if (!confirm) next.confirm = "សូមបញ្ជាក់ពាក្យសម្ងាត់ថ្មី";
    else if (confirm !== password) next.confirm = "ពាក្យសម្ងាត់មិនដូចគ្នាទេ";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await apiFetch<void>("/auth/shop/forgot-password/reset", {
        method: "POST",
        body: { resetToken, newPassword: password },
      });
      setStep(4);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function setDigit(i: number, value: string) {
    const v = value.replace(/\D/g, "");
    if (v.length > 1) {
      fillFrom(i, v);
      return;
    }
    setDigits((d) => d.map((x, j) => (j === i ? v : x)));
    if (v && i < 5) boxes.current[i + 1]?.focus();
  }

  function fillFrom(start: number, text: string) {
    const chars = text.replace(/\D/g, "").slice(0, 6 - start).split("");
    setDigits((d) => d.map((x, j) => (j >= start && j - start < chars.length ? chars[j - start] : x)));
    boxes.current[Math.min(start + chars.length, 5)]?.focus();
  }

  function onKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) boxes.current[i + 1]?.focus();
  }

  function onPaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    fillFrom(i, e.clipboardData.getData("text"));
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-light-surface p-4 py-8 sm:p-6 lg:p-12">
      <Link href="/login" className="flex items-center gap-3">
        <BrandMark />
        <span className="font-display text-headline-md text-light-on-surface">Morning Bean</span>
      </Link>

      <main className="flex w-full max-w-md flex-col gap-6 rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-6 shadow-sm sm:p-8">
        <StepDots
          step={step}
          onGo={(s) => {
            reset();
            setStep(s);
          }}
        />

        {formError && <ErrorBanner>{formError}</ErrorBanner>}
        {notice && <SuccessBanner>{notice}</SuccessBanner>}

        {step === 1 && (
          <form
            className="flex flex-col gap-5"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void sendCode();
            }}
          >
            <header className="flex flex-col gap-1 text-center">
              <h1 className="font-title text-display-lg-mobile text-light-on-surface">ភ្លេចពាក្យសម្ងាត់</h1>
              <p className="font-body text-body-md text-light-on-surface-variant">បញ្ចូលលេខទូរស័ព្ទរបស់អ្នកដើម្បីទទួលលេខកូដ</p>
            </header>
            <IconField
              id="forgot-phone"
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
            <button type="submit" disabled={busy} className={submitBtn}>
              {busy && <ButtonSpinner />}
              <span>ផ្ញើលេខកូដ</span>
            </button>
          </form>
        )}

        {step === 2 && (
          <form className="flex flex-col gap-5" noValidate onSubmit={verifyCode}>
            <header className="flex flex-col gap-1.5 text-center">
              <h1 className="font-title text-display-lg-mobile text-light-on-surface">បញ្ចូលលេខកូដ</h1>
              <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
                យើងបានផ្ញើលេខកូដទៅ Telegram របស់អ្នក
              </p>
            </header>
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-6 gap-2" role="group" aria-label="លេខកូដ ៦ ខ្ទង់">
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      boxes.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    maxLength={i === 0 ? 6 : 1}
                    aria-label={`ខ្ទង់ទី ${i + 1}`}
                    value={d}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => onKeyDown(i, e)}
                    onPaste={(e) => onPaste(i, e)}
                    onFocus={(e) => e.target.select()}
                    className={cn(
                      "h-12 w-full rounded-lg bg-light-surface-container-lowest text-center font-headline text-title-lg text-light-on-surface tabular-nums outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary",
                      errors.code ? "border-2 border-light-error" : "border border-light-outline-variant",
                    )}
                  />
                ))}
              </div>
              <FieldError>{errors.code}</FieldError>
            </div>
            <button type="submit" disabled={busy} className={submitBtn}>
              {busy && <ButtonSpinner />}
              <span>បន្ត</span>
            </button>
            <div className="text-center">
              <button
                type="button"
                disabled={busy || cooldown > 0}
                onClick={() => void sendCode(true)}
                className="font-label text-label-lg text-light-primary hover:underline disabled:text-light-on-surface-variant disabled:no-underline"
              >
                {cooldown > 0 ? `ផ្ញើម្តងទៀត (${cooldown}s)` : "ផ្ញើម្តងទៀត"}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form className="flex flex-col gap-5" noValidate onSubmit={savePassword}>
            <header className="flex flex-col gap-1 text-center">
              <h1 className="font-title text-display-lg-mobile text-light-on-surface">ពាក្យសម្ងាត់ថ្មី</h1>
              <p className="font-body text-body-md text-light-on-surface-variant">កំណត់ពាក្យសម្ងាត់ថ្មីសម្រាប់គណនីរបស់អ្នក</p>
            </header>
            <div className="flex flex-col gap-4">
              <PasswordField
                id="new-password"
                label="ពាក្យសម្ងាត់ថ្មី"
                autoComplete="new-password"
                placeholder="បញ្ចូលពាក្យសម្ងាត់ថ្មី"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.newPassword}
              />
              <PasswordField
                id="confirm-password"
                label="បញ្ជាក់ពាក្យសម្ងាត់ថ្មី"
                autoComplete="new-password"
                placeholder="បញ្ចូលពាក្យសម្ងាត់ម្តងទៀត"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                error={errors.confirm}
              />
            </div>
            <button type="submit" disabled={busy} className={submitBtn}>
              {busy && <ButtonSpinner />}
              <span>រក្សាទុក</span>
            </button>
          </form>
        )}

        {step === 4 && (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-container text-on-success-container">
              <Icon name="check_circle" size={30} />
            </span>
            <h1 className="font-title text-title-lg text-light-on-surface">បានផ្លាស់ប្តូរពាក្យសម្ងាត់ដោយជោគជ័យ</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">សូមចូលគណនីដោយប្រើពាក្យសម្ងាត់ថ្មី</p>
            <Link href="/login" className={submitBtn}>
              ចូលគណនី
            </Link>
          </div>
        )}

        {step !== 4 && (
          <p className="text-center font-body text-body-md text-light-on-surface-variant">
            <Link href="/login" className="font-label text-label-lg text-light-primary hover:underline">
              ត្រឡប់ទៅចូលគណនី
            </Link>
          </p>
        )}
      </main>
    </div>
  );
}

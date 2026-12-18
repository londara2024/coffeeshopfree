"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, ErrorBanner, Icon } from "@mb/ui";
import { adminToken, loginAdmin } from "@/lib/auth";
import { inputClass } from "@/components/ui";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (adminToken.get()) router.replace("/shops");
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("សូមបញ្ចូលអ៊ីមែល និងពាក្យសម្ងាត់");
      return;
    }
    if (code && !/^\d{6}$/.test(code)) {
      setError("លេខកូដផ្ទៀងផ្ទាត់ត្រូវមាន ៦ ខ្ទង់");
      return;
    }
    setSubmitting(true);
    try {
      await loginAdmin(email, password, code);
      router.replace("/shops");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "មានបញ្ហា សូមព្យាយាមម្តងទៀត");
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-light-surface p-6">
      <section
        aria-labelledby="admin-login-title"
        className="flex w-full max-w-md flex-col gap-6 rounded-2xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-8 shadow-sm"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-light-outline-variant/60 bg-light-surface-container text-light-primary">
            <Icon name="admin_panel_settings" className="text-[24px]" />
          </div>
          <h1 id="admin-login-title" className="text-balance font-title text-title-lg text-light-on-surface">
            ចូលគណនីអ្នកគ្រប់គ្រងប្រព័ន្ធ
          </h1>
        </div>

        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-email" className="font-label text-label-lg text-light-on-surface">
              អ៊ីមែល
            </label>
            <input
              id="admin-email"
              type="email"
              placeholder="admin@platform.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-password" className="font-label text-label-lg text-light-on-surface">
              ពាក្យសម្ងាត់
            </label>
            <div className="relative flex items-center">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="បង្ហាញ ឬលាក់ពាក្យសម្ងាត់"
                className="absolute right-2.5 rounded-md p-1 text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface"
              >
                <Icon name={showPassword ? "visibility_off" : "visibility"} className="text-[20px]" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-otp" className="font-label text-label-lg text-light-on-surface">
              លេខកូដផ្ទៀងផ្ទាត់
            </label>
            <input
              id="admin-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className={`${inputClass} text-center font-mono text-title-md tracking-widest tabular-nums`}
            />
            <span className="font-body text-body-md text-light-on-surface-variant">
              បញ្ចូលលេខកូដ ៦ ខ្ទង់សម្រាប់ការផ្ទៀងផ្ទាត់ ២ ជំហាន
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-lg bg-light-primary px-4 py-3 font-label text-label-lg text-light-on-primary shadow-sm transition-colors duration-state-change ease-state-change hover:bg-light-primary/90 disabled:opacity-60"
          >
            {submitting ? "កំពុងចូល…" : "ចូលគណនី"}
          </button>
        </form>
      </section>
    </main>
  );
}

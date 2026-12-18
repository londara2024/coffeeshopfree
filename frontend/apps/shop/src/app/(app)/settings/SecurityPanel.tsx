"use client";

import { useState, type FormEvent } from "react";
import { cn, ErrorBanner, Icon } from "@mb/ui";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ButtonSpinner, PasswordField } from "@/components/fields";
import { SuccessBanner } from "@/components/states";
import { tokenStore } from "@/lib/auth";
import { useShop } from "@/lib/shop-context";
import { card } from "@/lib/ui";
import { errorMessage, fieldErrors, validatePassword } from "@/lib/validation";

/**
 * Change password + "log out on all devices". Both end every other login on the server;
 * changing the password returns a new token so this device stays logged in.
 */
export function SecurityPanel() {
  const { api, logout } = useShop();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const [askLogoutAll, setAskLogoutAll] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const onChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setDone(false);
    setFormError(null);
    const errs: Record<string, string> = {};
    if (!current) errs.currentPassword = "សូមបញ្ចូលពាក្យសម្ងាត់បច្ចុប្បន្ន";
    const nextErr = validatePassword(next);
    if (nextErr) errs.newPassword = nextErr;
    else if (next !== confirm) errs.confirm = "ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នា";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const res = await api<{ token: string }>("/shop/me/password", {
        method: "PUT",
        body: { currentPassword: current, newPassword: next },
      });
      tokenStore.set(res.token); // old tokens (other phones, this one too) no longer work
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
    } catch (err) {
      const f = fieldErrors(err);
      if (Object.keys(f).length) setErrors(f);
      else setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onLogoutAll = async () => {
    setLogoutBusy(true);
    setLogoutError(null);
    try {
      await api<void>("/shop/me/logout-all", { method: "POST" });
      logout();
    } catch (err) {
      setLogoutError(errorMessage(err));
      setLogoutBusy(false);
    }
  };

  return (
    <section aria-labelledby="security-heading" className={cn(card, "flex w-full max-w-3xl flex-col gap-5 p-5 sm:p-6")}>
      <h2 id="security-heading" className="font-title text-title-lg text-light-on-surface">
        សុវត្ថិភាពគណនី
      </h2>

      <form onSubmit={onChangePassword} noValidate className="flex flex-col gap-4">
        <PasswordField
          id="current-password"
          label="ពាក្យសម្ងាត់បច្ចុប្បន្ន"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          error={errors.currentPassword}
          maxLength={100}
        />
        <PasswordField
          id="new-password"
          label="ពាក្យសម្ងាត់ថ្មី"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          error={errors.newPassword}
          maxLength={72}
        />
        <PasswordField
          id="confirm-password"
          label="បញ្ជាក់ពាក្យសម្ងាត់ថ្មី"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
          maxLength={72}
        />
        <p className="flex items-center gap-1.5 font-body text-body-md text-light-on-surface-variant">
          <Icon name="info" className="shrink-0 text-[18px] text-light-primary" />
          <span>ឧបករណ៍ផ្សេងទៀតទាំងអស់នឹងត្រូវចាកចេញ</span>
        </p>
        {formError && <ErrorBanner>{formError}</ErrorBanner>}
        {done && <SuccessBanner>បានប្តូរពាក្យសម្ងាត់</SuccessBanner>}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-light-primary px-5 py-2.5 font-label text-label-lg text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary/90 disabled:opacity-60"
          >
            {busy && <ButtonSpinner />}
            <span>ប្តូរពាក្យសម្ងាត់</span>
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-light-outline-variant/50 pt-4">
        <span className="font-body text-body-md text-light-on-surface">ចាកចេញពីឧបករណ៍ទាំងអស់</span>
        <button
          type="button"
          onClick={() => setAskLogoutAll(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-light-error px-4 py-2 font-label text-label-lg text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error/10"
        >
          <Icon name="logout" className="text-[18px]" />
          <span>ចាកចេញទាំងអស់</span>
        </button>
      </div>

      <ConfirmDialog
        open={askLogoutAll}
        title="ចាកចេញពីឧបករណ៍ទាំងអស់?"
        description="ទូរស័ព្ទ និងកុំព្យូទ័រទាំងអស់ រួមទាំងឧបករណ៍នេះ នឹងត្រូវចូលម្តងទៀត"
        confirmLabel="ចាកចេញ"
        icon="logout"
        busy={logoutBusy}
        error={logoutError}
        onConfirm={onLogoutAll}
        onCancel={() => setAskLogoutAll(false)}
      />
    </section>
  );
}

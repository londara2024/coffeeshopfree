"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cn, Icon } from "@mb/ui";

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-center gap-1.5 pt-0.5 font-body text-body-sm text-light-error">
      <Icon name="error" className="shrink-0 text-[16px]" />
      <span>{children}</span>
    </p>
  );
}

type IconFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
  id: string;
  label: ReactNode;
  icon: string;
  error?: string | null;
  right?: ReactNode;
  labelExtra?: ReactNode;
  inputClassName?: string;
};

/** Auth-screen input: label, leading icon, optional trailing slot and error line. */
export function IconField({ id, label, icon, error, right, labelExtra, inputClassName, ...input }: IconFieldProps) {
  const errId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-title text-title-md text-light-on-surface">
          {label}
        </label>
        {labelExtra}
      </div>
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-lg bg-light-surface-container-lowest px-3.5 py-3 transition-colors duration-state-change ease-state-change",
          error
            ? "border-2 border-light-error focus-within:border-light-error"
            : "border border-light-outline-variant focus-within:border-light-primary",
        )}
      >
        <Icon name={icon} className="shrink-0 text-[20px] text-light-on-surface-variant" />
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          className={cn(
            "w-full min-w-0 border-none bg-transparent p-0 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-on-surface-variant",
            inputClassName,
          )}
          {...input}
        />
        {right}
      </div>
      <FieldError id={errId}>{error}</FieldError>
    </div>
  );
}

/** IconField with a lock icon and show/hide toggle. */
export function PasswordField(props: Omit<IconFieldProps, "icon" | "type" | "right">) {
  const [visible, setVisible] = useState(false);
  return (
    <IconField
      {...props}
      icon="lock"
      type={visible ? "text" : "password"}
      right={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label="បង្ហាញ ឬលាក់ពាក្យសម្ងាត់"
          aria-pressed={visible}
          className="inline-flex shrink-0 items-center justify-center text-light-on-surface-variant hover:text-light-on-surface"
        >
          <Icon name={visible ? "visibility_off" : "visibility"} className="text-[20px]" />
        </button>
      }
    />
  );
}

/** On/off switch from the designs (h-6 w-11). */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  labelledBy,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-50",
        checked ? "bg-light-primary" : "bg-light-outline-variant",
      )}
    >
      <span
        className={cn(
          "inline-block h-4 w-4 transform rounded-full shadow-sm transition-transform duration-state-change ease-state-change",
          checked ? "translate-x-6 bg-light-on-primary" : "translate-x-1 bg-light-surface-container-lowest",
        )}
      />
    </button>
  );
}

/** Small inline spinner for buttons. */
export function ButtonSpinner() {
  return <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />;
}

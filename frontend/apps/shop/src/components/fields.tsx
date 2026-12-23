"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { cn, Icon } from "@mb/ui";
import { inputErrorClass, selectClass } from "@/lib/ui";

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-center gap-1.5 pt-0.5 font-body text-body-sm text-light-error">
      <Icon name="error" className="shrink-0 text-[16px]" />
      <span>{children}</span>
    </p>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Rounded dropdown, same size as the text inputs (inputClass). Custom-drawn (not a native
 * <select>) so the open list has rounded corners too. Keyboard: Enter / Space / ↑ ↓ open it,
 * ↑ ↓ Home End move, Enter picks, Esc / Tab close. A <label htmlFor={id}> names it.
 */
export function Select<T extends string>({
  id,
  value,
  options,
  onChange,
  invalid,
  className,
}: {
  id: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  invalid?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = `${id}-list`;
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const selected = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
  };
  const pick = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    if (!open) {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    const moves: Record<string, () => number> = {
      ArrowDown: () => Math.min(last, active + 1),
      ArrowUp: () => Math.max(0, active - 1),
      Home: () => 0,
      End: () => last,
    };
    if (moves[e.key]) {
      e.preventDefault();
      setActive(moves[e.key]());
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-invalid={invalid ? true : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(selectClass, "flex items-center text-left", open && "border-light-primary", invalid && inputErrorClass)}
      >
        <span className="truncate">{selected?.label ?? ""}</span>
      </button>
      <Icon
        name="expand_more"
        className={cn(
          "pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[20px] text-light-on-surface-variant transition-transform duration-state-change ease-state-change",
          open && "rotate-180",
        )}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={id}
          className="absolute top-full right-0 left-0 z-30 mt-1.5 max-h-64 min-w-max overflow-y-auto rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-1.5 shadow-lg"
        >
          {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault() /* keep focus on the button */}
                onClick={() => pick(i)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 font-body text-body-md text-light-on-surface",
                  i === active && "bg-light-surface-container",
                  isSelected && "font-title text-light-primary",
                )}
              >
                <span>{o.label}</span>
                {isSelected && <Icon name="check" className="text-[18px] text-light-primary" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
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

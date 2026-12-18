import { cn, Icon } from "@mb/ui";

/** Platform mark (round, used where the designs show the Morning Bean logo). */
export function BrandMark({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border",
        onDark
          ? "border-light-on-primary/30 bg-light-on-primary text-light-primary"
          : "border-light-outline-variant/60 bg-light-primary text-light-on-primary",
        className ?? "h-10 w-10",
      )}
      aria-hidden="true"
    >
      <Icon name="coffee" filled size={22} />
    </span>
  );
}

/** Coffee cup illustration from the register screen. */
export function CoffeeIllustration({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <path d="M34 26C34 22 37 20 37 16" stroke="#FFDBC7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M46 24C46 19 49 17 49 13" stroke="#FFDBC7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M58 26C58 22 61 20 61 16" stroke="#FFDBC7" strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M24 36H68V56C68 67.0457 59.0457 76 48 76H44C32.9543 76 24 67.0457 24 56V36Z"
        fill="#FFF8F5"
        stroke="#FFDBC7"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M68 42H73C77.4183 42 81 45.5817 81 50C81 54.4183 77.4183 58 73 58H68"
        stroke="#FFDBC7"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <ellipse cx="46" cy="36" rx="22" ry="4.5" fill="#805437" />
      <ellipse cx="46" cy="78" rx="28" ry="4" fill="#E9B08C" fillOpacity="0.35" />
    </svg>
  );
}

/** Telegram paper-plane glyph from the settings design. */
export function TelegramGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

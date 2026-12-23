/** Shared class strings taken from the Stitch designs. */
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-3 font-label text-label-lg shadow-sm transition-transform duration-state-change ease-state-change active:scale-95 hover:bg-light-primary-container disabled:opacity-60 disabled:pointer-events-none";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container text-light-on-surface px-6 py-3 font-label text-label-lg hover:bg-light-surface-container-high transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:pointer-events-none";
export const btnOutline =
  "inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface px-5 py-3 font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:pointer-events-none";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-full bg-light-error text-light-on-error px-5 py-2.5 font-label text-label-lg transition-transform duration-state-change ease-state-change active:scale-95 disabled:opacity-60 disabled:pointer-events-none";

export const card = "bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 shadow-sm";

/** Plain bordered text input (forms inside the dashboard). */
export const inputClass =
  "w-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant outline-none focus:border-light-primary transition-colors duration-state-change ease-state-change";
export const inputErrorClass = "border-2 border-light-error focus:border-light-error";
/** Dropdown trigger (<Select> in components/fields.tsx): same rounded border, padding and 44 px height as inputClass. */
export const selectClass = `${inputClass} h-11 cursor-pointer pr-10`;

export const labelClass = "font-title text-title-md text-light-on-surface";

export const pageTitle = "font-title text-display-lg-mobile text-light-on-surface";

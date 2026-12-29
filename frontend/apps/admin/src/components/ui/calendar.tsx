"use client";

// shadcn/ui Calendar (react-day-picker v9), themed with this app's colours, Khmer month and
// weekday names (date-fns "km") and Khmer digits.
import { format } from "date-fns";
import { useEffect, useRef, type ComponentProps } from "react";
import { DayPicker, getDefaultClassNames, type DayButton } from "react-day-picker";
import { km } from "react-day-picker/locale";
import { cn, Icon, khmerDigits } from "@mb/ui";

const navButton =
  "inline-flex h-9 w-9 items-center justify-center rounded-full text-light-on-surface transition-colors hover:bg-light-surface-container disabled:pointer-events-none disabled:opacity-40";

export function Calendar({ className, classNames, showOutsideDays = true, formatters, components, ...props }: ComponentProps<typeof DayPicker>) {
  const d = getDefaultClassNames();
  return (
    <DayPicker
      locale={km}
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      formatters={{
        formatCaption: (month) => `${format(month, "LLLL", { locale: km })} ${khmerDigits(month.getFullYear())}`,
        formatDay: (day) => khmerDigits(day.getDate()),
        ...formatters,
      }}
      classNames={{
        root: cn("w-fit", d.root),
        months: cn("relative flex flex-col gap-4", d.months),
        month: cn("flex w-full flex-col gap-4", d.month),
        nav: cn("absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1", d.nav),
        button_previous: cn(navButton, d.button_previous),
        button_next: cn(navButton, d.button_next),
        month_caption: cn("flex h-9 w-full items-center justify-center px-10", d.month_caption),
        caption_label: cn("select-none font-title text-title-md text-light-on-surface", d.caption_label),
        month_grid: "w-full border-collapse",
        weekdays: cn("flex", d.weekdays),
        weekday: cn("flex-1 select-none font-label text-label-md text-light-on-surface-variant", d.weekday),
        week: cn("mt-1 flex w-full", d.week),
        day: cn("relative aspect-square w-full select-none p-0.5 text-center", d.day),
        today: cn("[&>button]:font-title [&>button]:text-light-primary", d.today),
        outside: cn("[&>button]:text-light-on-surface-variant/50", d.outside),
        disabled: cn("[&>button]:opacity-35", d.disabled),
        hidden: cn("invisible", d.hidden),
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className: chevronClass }) => (
          <Icon name={orientation === "left" ? "chevron_left" : "chevron_right"} className={cn("text-[20px]", chevronClass)} />
        ),
        DayButton: CalendarDayButton,
        ...components,
      }}
      {...props}
    />
  );
}

function CalendarDayButton({ className, day, modifiers, ...props }: ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);
  return (
    <button
      ref={ref}
      data-day={day.date.toLocaleDateString()}
      className={cn(
        "flex aspect-square w-full min-w-9 items-center justify-center rounded-full font-body text-body-md tabular-nums text-light-on-surface transition-colors hover:bg-light-surface-container focus-visible:outline-2 focus-visible:outline-light-primary disabled:pointer-events-none",
        modifiers.selected && "bg-light-primary text-light-on-primary! hover:bg-light-primary",
        className,
      )}
      {...props}
    />
  );
}

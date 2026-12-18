package com.morningbean.common;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

/** Server time zone helpers. All business day/month boundaries use Asia/Phnom_Penh. */
public final class AppTime {
    public static final ZoneId ZONE = ZoneId.of("Asia/Phnom_Penh");

    private AppTime() {}

    public static OffsetDateTime toOffset(Instant instant) {
        return instant == null ? null : instant.truncatedTo(ChronoUnit.SECONDS).atZone(ZONE).toOffsetDateTime();
    }

    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }

    public static Instant startOfDay(LocalDate date) {
        return date.atStartOfDay(ZONE).toInstant();
    }

    public static Instant startOfNextDay(LocalDate date) {
        return date.plusDays(1).atStartOfDay(ZONE).toInstant();
    }

    public static Instant startOfMonth(YearMonth month) {
        return month.atDay(1).atStartOfDay(ZONE).toInstant();
    }

    public static Instant startOfNextMonth(YearMonth month) {
        return startOfMonth(month.plusMonths(1));
    }

    public static YearMonth currentMonth() {
        return YearMonth.now(ZONE);
    }

    public static LocalDate localDate(Instant instant) {
        return instant.atZone(ZONE).toLocalDate();
    }
}

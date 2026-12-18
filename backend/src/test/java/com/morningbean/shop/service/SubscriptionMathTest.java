package com.morningbean.shop.service;

import com.morningbean.admin.service.AdminService;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class SubscriptionMathTest {
    private static final Instant NOW = Instant.parse("2026-12-08T02:42:00Z"); // 09:42 in Phnom Penh

    @Test
    void trialDaysUsedAndLeft() {
        Instant trialEnd = NOW.plus(23, ChronoUnit.DAYS).minusSeconds(5);
        assertThat(SubscriptionService.daysLeft(trialEnd, NOW)).isEqualTo(23);
        assertThat(SubscriptionService.trialDaysUsed(trialEnd, 90, NOW)).isEqualTo(67);
        assertThat(SubscriptionService.daysLeft(NOW.minusSeconds(1), NOW)).isZero();
        assertThat(SubscriptionService.trialDaysUsed(NOW.minus(Duration.ofDays(10)), 90, NOW)).isEqualTo(90);
    }

    @Test
    void approvalExtendsFromExpiryWhenStillActive() {
        Instant expires = Instant.parse("2026-12-31T17:00:00Z"); // 2027-01-01 00:00 +07
        AdminService.Period p = AdminService.extend(expires, NOW, 1);
        assertThat(p.start()).isEqualTo(LocalDate.of(2027, 1, 1));
        assertThat(p.end()).isEqualTo(LocalDate.of(2027, 1, 31));
        assertThat(p.newExpiresAt()).isEqualTo(Instant.parse("2027-01-31T17:00:00Z"));
    }

    @Test
    void approvalExtendsFromNowWhenExpired() {
        Instant expired = NOW.minus(40, ChronoUnit.DAYS);
        AdminService.Period p = AdminService.extend(expired, NOW, 2);
        assertThat(p.start()).isEqualTo(LocalDate.of(2026, 12, 8));
        assertThat(p.end()).isEqualTo(LocalDate.of(2027, 2, 7));
        assertThat(p.newExpiresAt()).isEqualTo(NOW.atZone(com.morningbean.common.AppTime.ZONE).plusMonths(2).toInstant());
    }
}

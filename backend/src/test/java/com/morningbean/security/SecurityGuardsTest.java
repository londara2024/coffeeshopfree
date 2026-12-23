package com.morningbean.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.morningbean.common.InputRules;
import com.morningbean.common.TooManyRequestsException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class SecurityGuardsTest {

    /** Clock the test can move forward. */
    static final class MutableClock extends Clock {
        Instant now = Instant.parse("2026-12-16T00:00:00Z");

        void advance(Duration d) { now = now.plus(d); }

        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    @Test
    void rateLimiterAllowsUpToLimitThenBlocksUntilWindowEnds() {
        MutableClock clock = new MutableClock();
        RateLimiter rl = new RateLimiter(clock);
        for (int i = 0; i < 3; i++) assertThat(rl.hit("k", 3, Duration.ofMinutes(1))).isZero();
        long retry = rl.hit("k", 3, Duration.ofMinutes(1));
        assertThat(retry).isBetween(1L, 60L);
        assertThat(rl.hit("other", 3, Duration.ofMinutes(1))).as("keys are independent").isZero();
        clock.advance(Duration.ofSeconds(61));
        assertThat(rl.hit("k", 3, Duration.ofMinutes(1))).as("new window").isZero();
    }

    @Test
    void rateLimiterCleanupDropsExpiredWindows() {
        MutableClock clock = new MutableClock();
        RateLimiter rl = new RateLimiter(clock);
        rl.hit("a", 1, Duration.ofSeconds(10));
        clock.advance(Duration.ofSeconds(11));
        rl.cleanup();
        assertThat(rl.size()).isZero();
    }

    @Test
    void loginGuardLocksAfterFiveFailuresAndUnlocksLater() {
        MutableClock clock = new MutableClock();
        LoginGuard g = new LoginGuard(clock);
        for (int i = 0; i < LoginGuard.MAX_FAILURES - 1; i++) {
            g.checkNotLocked("shop:012");
            g.onFailure("shop:012");
        }
        g.checkNotLocked("shop:012"); // 4 failures: still allowed
        g.onFailure("shop:012");      // 5th: locked
        assertThatThrownBy(() -> g.checkNotLocked("shop:012"))
                .isInstanceOf(TooManyRequestsException.class)
                .hasMessageContaining("15");
        g.checkNotLocked("shop:099"); // other accounts unaffected
        clock.advance(LoginGuard.LOCK.plusSeconds(1));
        g.checkNotLocked("shop:012"); // lock expired
    }

    @Test
    void loginGuardSuccessResetsFailures() {
        LoginGuard g = new LoginGuard(new MutableClock());
        for (int i = 0; i < 4; i++) g.onFailure("a");
        g.onSuccess("a");
        for (int i = 0; i < 4; i++) g.onFailure("a");
        g.checkNotLocked("a"); // only 4 since the success
    }

    @Test
    void loginGuardFailuresOutsideWindowDoNotAddUp() {
        MutableClock clock = new MutableClock();
        LoginGuard g = new LoginGuard(clock);
        for (int i = 0; i < 4; i++) g.onFailure("a");
        clock.advance(LoginGuard.WINDOW.plusSeconds(1));
        g.onFailure("a");
        g.checkNotLocked("a");
    }

    @Test
    void sensitiveEndpointsGetTheirOwnRule() {
        assertThat(RateLimitFilter.match("POST", "/api/auth/shop/login").name()).isEqualTo("shop-login");
        assertThat(RateLimitFilter.match("POST", "/api/auth/admin/login").name()).isEqualTo("admin-login");
        assertThat(RateLimitFilter.match("POST", "/api/auth/shop/forgot-password/request").name()).isEqualTo("reset-request");
        assertThat(RateLimitFilter.match("POST", "/api/auth/shop/forgot-password/verify").name()).isEqualTo("reset-code");
        assertThat(RateLimitFilter.match("POST", "/api/public/shops/morningbean/orders").name()).isEqualTo("place-order");
        assertThat(RateLimitFilter.match("POST", "/api/public/orders").name()).isEqualTo("place-order");
        assertThat(RateLimitFilter.match("POST", "/api/public/shops/morningbean/orders/lookup").name()).isEqualTo("order-lookup");
        assertThat(RateLimitFilter.match("PUT", "/api/shop/telegram/bot").name()).isEqualTo("telegram");
        assertThat(RateLimitFilter.match("POST", "/api/shop/me/logo").name()).isEqualTo("upload");
        assertThat(RateLimitFilter.match("GET", "/api/public/shops/x").name()).isEqualTo("public-read");
        assertThat(RateLimitFilter.match("GET", "/api/shop/orders").name()).isEqualTo("api");
        assertThat(RateLimitFilter.match("GET", "/api/auth/shop/login").name()).as("method matters").isEqualTo("api");
    }

    @Test
    void passwordsLongerThan72BytesAreRejectedNotCrashing() {
        assertThat(InputRules.isValidPassword("123456")).isTrue();
        assertThat(InputRules.isValidPassword("a".repeat(72))).isTrue();
        assertThat(InputRules.isValidPassword("a".repeat(73))).isFalse();
        assertThat(InputRules.isValidPassword("ក".repeat(24))).as("24 Khmer letters = 72 bytes").isTrue();
        assertThat(InputRules.isValidPassword("ក".repeat(25))).as("25 Khmer letters = 75 bytes").isFalse();
    }
}

package com.morningbean.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {
    private static final String SECRET = "test-secret-test-secret-test-secret-0123456789";
    private static final Instant T0 = Instant.parse("2026-12-08T02:00:00Z");

    private JwtService service(Instant now) {
        return new JwtService(SECRET, Duration.ofDays(7), Duration.ofHours(12), Duration.ofMinutes(15),
                Clock.fixed(now, ZoneOffset.UTC));
    }

    @Test
    void issuesAndParsesShopToken() {
        String token = service(T0).issueAccessToken(42, Role.SHOP);
        assertThat(service(T0.plus(Duration.ofDays(6))).parseAccessToken(token))
                .contains(new AuthPrincipal(42, Role.SHOP));
    }

    @Test
    void tokenUsesHs256AndRoleClaim() {
        String token = service(T0).issueAccessToken(7, Role.ADMIN);
        String headerJson = new String(java.util.Base64.getUrlDecoder().decode(token.split("\\.")[0]));
        String payloadJson = new String(java.util.Base64.getUrlDecoder().decode(token.split("\\.")[1]));
        assertThat(headerJson).contains("\"alg\":\"HS256\"");
        assertThat(payloadJson).contains("\"sub\":\"7\"").contains("\"role\":\"ADMIN\"").contains("\"exp\"");
    }

    @Test
    void shopTokenExpiresAfterSevenDaysAdminAfterTwelveHours() {
        String shop = service(T0).issueAccessToken(1, Role.SHOP);
        String admin = service(T0).issueAccessToken(1, Role.ADMIN);
        assertThat(service(T0.plus(Duration.ofDays(7)).plusSeconds(1)).parseAccessToken(shop)).isEmpty();
        assertThat(service(T0.plus(Duration.ofHours(11))).parseAccessToken(admin)).isPresent();
        assertThat(service(T0.plus(Duration.ofHours(12)).plusSeconds(1)).parseAccessToken(admin)).isEmpty();
    }

    @Test
    void rejectsTamperedOrForeignTokens() {
        String token = service(T0).issueAccessToken(1, Role.SHOP);
        String tampered = token.substring(0, token.length() - 2) + (token.endsWith("A") ? "BB" : "AA");
        assertThat(service(T0).parseAccessToken(tampered)).isEmpty();

        JwtService other = new JwtService("another-secret-another-secret-another-secret", Duration.ofDays(7),
                Duration.ofHours(12), Duration.ofMinutes(15), Clock.fixed(T0, ZoneOffset.UTC));
        assertThat(other.parseAccessToken(token)).isEmpty();
        assertThat(service(T0).parseAccessToken("garbage")).isEmpty();
        assertThat(service(T0).parseAccessToken(null)).isEmpty();
    }

    @Test
    void resetTokenIsNotAnAccessToken() {
        JwtService s = service(T0);
        String reset = s.issueResetToken(5, 99);
        assertThat(s.parseAccessToken(reset)).isEmpty();
        assertThat(s.parseResetToken(reset)).contains(new JwtService.ResetClaims(5, 99));
        assertThat(service(T0.plus(Duration.ofMinutes(16))).parseResetToken(reset)).isEmpty();
        // and an access token is not a reset token
        assertThat(s.parseResetToken(s.issueAccessToken(5, Role.SHOP))).isEmpty();
    }

    @Test
    void rejectsShortSecret() {
        assertThatThrownBy(() -> new JwtService("too-short", Duration.ofDays(1), Duration.ofHours(1),
                Duration.ofMinutes(1), Clock.systemUTC())).isInstanceOf(IllegalStateException.class);
    }
}

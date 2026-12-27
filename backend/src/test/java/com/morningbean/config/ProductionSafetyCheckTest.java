package com.morningbean.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProductionSafetyCheckTest {

    private static AppProperties props(String secret, boolean seed, String encKey, List<String> cors, String env) {
        return props(secret, seed, encKey, cors, env, "morningbean@devb");
    }

    private static AppProperties props(String secret, boolean seed, String encKey, List<String> cors, String env, String bakong) {
        return props(secret, seed, encKey, cors, env, bakong, "https://api.example.com", "https://menu.example.com");
    }

    private static AppProperties props(String secret, boolean seed, String encKey, List<String> cors, String env, String bakong,
                                       String publicBaseUrl, String clientBaseUrl) {
        return props(secret, seed, encKey, cors, env, bakong, publicBaseUrl, clientBaseUrl, false);
    }

    private static AppProperties props(String secret, boolean seed, String encKey, List<String> cors, String env, String bakong,
                                       String publicBaseUrl, String clientBaseUrl, boolean allowHttpUrls) {
        return props(secret, seed, encKey, cors, env, bakong, publicBaseUrl, clientBaseUrl, allowHttpUrls, false);
    }

    private static AppProperties props(String secret, boolean seed, String encKey, List<String> cors, String env, String bakong,
                                       String publicBaseUrl, String clientBaseUrl, boolean allowHttpUrls, boolean allowSwagger) {
        return new AppProperties(
                new AppProperties.Jwt(secret, Duration.ofDays(7), Duration.ofHours(12), Duration.ofMinutes(15)),
                new AppProperties.Cors(cors), publicBaseUrl, clientBaseUrl, "./uploads",
                new AppProperties.Telegram("", "Bot", "dev-webhook-secret", "https://api.telegram.org"),
                encKey, new AppProperties.Platform("", bakong, "MORNING BEAN", "PHNOM PENH"), new AppProperties.Seed(seed), env,
                new AppProperties.Security(true, allowHttpUrls, allowSwagger));
    }

    @Test
    void devDefaultsAreAllReported() {
        AppProperties p = props(ProductionSafetyCheck.DEV_JWT_SECRET, true, "", List.of("http://localhost:3000"), "production");
        List<String> problems = ProductionSafetyCheck.problems(p, true, "morningbean");
        assertThat(problems).hasSize(7); // jwt, seed, encryption key, swagger, cors, db password, demo bakong
        assertThat(p.isProduction()).isTrue();
    }

    @Test
    void properProductionSettingsPass() {
        AppProperties p = props("x".repeat(48), false, "y".repeat(40), List.of("https://shop.example.com"), "production",
                "morningbean@aclb");
        assertThat(ProductionSafetyCheck.problems(p, false, "a-long-random-db-password")).isEmpty();
    }

    @Test
    void missingOrBrokenKhqrIsReported() {
        AppProperties none = props("x".repeat(48), false, "y".repeat(40), List.of("https://shop.example.com"), "production", "");
        assertThat(ProductionSafetyCheck.problems(none, false, "a-long-random-db-password"))
                .singleElement().asString().contains("KHQR");
    }

    @Test
    void allowHttpUrlsAcceptsPrivateNetworkHttpButNeverLocalhost() {
        AppProperties lan = props("x".repeat(48), false, "y".repeat(40), List.of("http://192.168.18.30:3000"), "production",
                "morningbean@aclb", "http://192.168.18.30:8081", "http://192.168.18.30:3000", true);
        assertThat(ProductionSafetyCheck.problems(lan, false, "a-long-random-db-password")).isEmpty();

        AppProperties local = props("x".repeat(48), false, "y".repeat(40), List.of("http://192.168.18.30:3000"), "production",
                "morningbean@aclb", "http://localhost:8081", "http://127.0.0.1:3000", true);
        assertThat(ProductionSafetyCheck.problems(local, false, "a-long-random-db-password")).hasSize(2);
    }

    @Test
    void swaggerInProductionNeedsExplicitOptIn() {
        AppProperties off = props("x".repeat(48), false, "y".repeat(40), List.of("https://shop.example.com"), "production",
                "morningbean@aclb", "https://api.example.com", "https://menu.example.com", false, false);
        assertThat(ProductionSafetyCheck.problems(off, true, "a-long-random-db-password"))
                .singleElement().asString().startsWith("SWAGGER_ENABLED");

        AppProperties on = props("x".repeat(48), false, "y".repeat(40), List.of("https://shop.example.com"), "production",
                "morningbean@aclb", "https://api.example.com", "https://menu.example.com", false, true);
        assertThat(ProductionSafetyCheck.problems(on, true, "a-long-random-db-password")).isEmpty();
    }

    @Test
    void localhostOrHttpSiteAddressesAreReported() {
        AppProperties p = props("x".repeat(48), false, "y".repeat(40), List.of("https://shop.example.com"), "production",
                "morningbean@aclb", "http://api.example.com", "http://localhost:3003");
        assertThat(ProductionSafetyCheck.problems(p, false, "a-long-random-db-password"))
                .hasSize(2)
                .anySatisfy(s -> assertThat(s).startsWith("CLIENT_BASE_URL"))
                .anySatisfy(s -> assertThat(s).startsWith("PUBLIC_BASE_URL"));
    }

    @Test
    void devEnvOnlyWarns() {
        AppProperties p = props(ProductionSafetyCheck.DEV_JWT_SECRET, true, "", List.of("http://localhost:3000"), "dev");
        assertThat(p.isProduction()).isFalse();
        new ProductionSafetyCheck(p, new org.springframework.mock.env.MockEnvironment()).check(); // no exception
    }
}

package com.morningbean.config;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        @DefaultValue Jwt jwt,
        @DefaultValue Cors cors,
        @DefaultValue("http://localhost:8081") String publicBaseUrl,
        @DefaultValue("http://localhost:3000") String clientBaseUrl,
        @DefaultValue("./uploads") String uploadDir,
        @DefaultValue Telegram telegram,
        @DefaultValue("") String encryptionKey,
        @DefaultValue Platform platform,
        @DefaultValue Seed seed,
        @DefaultValue("dev") String env,
        @DefaultValue Security security) {

    public record Jwt(@DefaultValue("dev-only-morning-bean-jwt-secret-change-me-0123456789") String secret,
                      @DefaultValue("7d") Duration shopTokenTtl,
                      @DefaultValue("12h") Duration adminTokenTtl,
                      @DefaultValue("15m") Duration resetTokenTtl) {}

    public record Cors(@DefaultValue({"http://localhost:3000", "http://localhost:3001", "http://localhost:3002"})
                       List<String> allowedOrigins) {}

    public record Telegram(@DefaultValue("") String botToken,
                           @DefaultValue("MorningBeanBot") String botUsername,
                           @DefaultValue("") String webhookSecret,
                           @DefaultValue("https://api.telegram.org") String apiBaseUrl) {}

    /**
     * Where shops pay the monthly fee. Either give a full KHQR payload copied from your bank
     * ({@code khqrPayload}), or just your Bakong account id and we build the KHQR ourselves.
     */
    public record Platform(@DefaultValue("") String khqrPayload,
                           @DefaultValue("") String bakongAccount,
                           @DefaultValue("MORNING BEAN") String merchantName,
                           @DefaultValue("PHNOM PENH") String city) {

        /** A KHQR that bank apps will accept, or null when none is configured or it's broken. */
        public String effectiveKhqr() {
            if (khqrPayload != null && !khqrPayload.isBlank()) {
                String p = khqrPayload.trim();
                return com.morningbean.common.Khqr.isValid(p) ? p : null;
            }
            if (bakongAccount == null || bakongAccount.isBlank()) return null;
            try {
                return com.morningbean.common.Khqr.build(bakongAccount.trim(), merchantName, city, com.morningbean.common.Khqr.USD);
            } catch (IllegalArgumentException e) {
                return null;
            }
        }
    }

    public record Seed(@DefaultValue("true") boolean enabled) {}

    /**
     * @param allowHttpUrls lets APP_ENV=production accept http:// (not localhost) site addresses, for a
     *                      server on a private home/office network without https. Off by default.
     * @param allowSwagger  lets APP_ENV=production run with SWAGGER_ENABLED=true (API description public
     *                      to everyone who can reach the API). Off by default.
     */
    public record Security(@DefaultValue("true") boolean rateLimitEnabled,
                           @DefaultValue("false") boolean allowHttpUrls,
                           @DefaultValue("false") boolean allowSwagger) {}

    /** APP_ENV=production turns on the strict startup checks (see ProductionSafetyCheck). */
    public boolean isProduction() {
        return "production".equalsIgnoreCase(env) || "prod".equalsIgnoreCase(env);
    }

    public String publicBase() {
        return stripSlash(publicBaseUrl);
    }

    public String clientBase() {
        return stripSlash(clientBaseUrl);
    }

    private static String stripSlash(String s) {
        return s.endsWith("/") ? s.substring(0, s.length() - 1) : s;
    }
}

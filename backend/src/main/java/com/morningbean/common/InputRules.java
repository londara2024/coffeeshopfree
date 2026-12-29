package com.morningbean.common;

import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/** Phone / slug / password normalisation and validation shared by services. */
public final class InputRules {
    private InputRules() {}

    public static final Pattern SLUG = Pattern.compile("^[a-z0-9-]{3,40}$");
    public static final Pattern PHONE = Pattern.compile("^[0-9]{8,15}$");
    public static final int PASSWORD_MIN = 6;

    public static final Set<String> RESERVED_SLUGS = Set.of(
            "admin", "administrator", "api", "swagger", "swagger-ui", "login", "logout", "register", "signup", "signin", "auth",
            "dashboard", "shop", "shops", "public", "uploads", "upload", "static", "assets", "app", "www",
            "help", "support", "about", "terms", "privacy", "settings", "orders", "order", "menu", "products",
            "categories", "subscription", "telegram", "webhook", "health", "actuator", "favicon", "robots",
            "sitemap", "null", "undefined", "root", "system", "morning-bean", "platform", "billing", "payments",
            "forgot-password", "reset-password", "qr", "new", "edit");

    private static final SecureRandom RANDOM = new SecureRandom();

    /** Strips whitespace and common separators ({@code - . ( ) +}); does not validate. */
    public static String normalizePhone(String raw) {
        if (raw == null) return null;
        return raw.replaceAll("[\\s\\-.()+]", "");
    }

    public static boolean isValidPhone(String normalized) {
        return normalized != null && PHONE.matcher(normalized).matches();
    }

    public static String normalizeSlug(String raw) {
        return raw == null ? null : raw.trim().toLowerCase(Locale.ROOT);
    }

    /** @return null when valid, otherwise the Khmer error message. */
    public static String slugError(String slug) {
        if (slug == null || !SLUG.matcher(slug).matches()) return Msg.SLUG_INVALID;
        if (slug.startsWith("-") || slug.endsWith("-") || RESERVED_SLUGS.contains(slug)) return Msg.SLUG_RESERVED;
        return null;
    }

    /** BCrypt only uses (and Spring only accepts) the first 72 bytes of a password. */
    public static final int PASSWORD_MAX_BYTES = 72;

    public static boolean isValidPassword(String password) {
        return password != null && password.length() >= PASSWORD_MIN && fitsBcrypt(password);
    }

    /** True when BCrypt can hash it; longer input would make the encoder throw (500). */
    public static boolean fitsBcrypt(String password) {
        return password != null && password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= PASSWORD_MAX_BYTES;
    }

    public static String randomHex(int bytes) {
        byte[] b = new byte[bytes];
        RANDOM.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }

    /** Six digit numeric code, zero padded. */
    public static String randomOtp() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    public static String trimToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}

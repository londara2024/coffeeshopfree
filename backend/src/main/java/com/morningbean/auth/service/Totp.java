package com.morningbean.auth.service;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** RFC 6238 TOTP (HMAC-SHA1, 30 s step) and RFC 4648 base32 decoding, without external libraries. */
public final class Totp {
    public static final int STEP_SECONDS = 30;
    public static final int DIGITS = 6;
    private static final int[] POW10 = {1, 10, 100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000};

    private Totp() {}

    /** RFC 4226 HOTP value for a counter, truncated to {@code digits} decimal digits. */
    public static String hotp(byte[] key, long counter, int digits) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(counter).array());
            int offset = hash[hash.length - 1] & 0x0f;
            int binary = ((hash[offset] & 0x7f) << 24)
                    | ((hash[offset + 1] & 0xff) << 16)
                    | ((hash[offset + 2] & 0xff) << 8)
                    | (hash[offset + 3] & 0xff);
            int otp = binary % POW10[digits];
            return String.format("%0" + digits + "d", otp);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA1 unavailable", e);
        }
    }

    public static String generate(byte[] key, long epochSeconds, int digits) {
        return hotp(key, Math.floorDiv(epochSeconds, STEP_SECONDS), digits);
    }

    /** Verifies a 6-digit code against the current step and one step before/after. */
    public static boolean verify(String base32Secret, String code, long epochSeconds) {
        if (base32Secret == null || code == null) return false;
        String c = code.replaceAll("\\s", "");
        if (!c.matches("\\d{" + DIGITS + "}")) return false;
        byte[] key;
        try {
            key = base32Decode(base32Secret);
        } catch (IllegalArgumentException e) {
            return false;
        }
        if (key.length == 0) return false;
        long counter = Math.floorDiv(epochSeconds, STEP_SECONDS);
        boolean ok = false;
        for (long i = -1; i <= 1; i++) {
            String expected = hotp(key, counter + i, DIGITS);
            // constant-time compare; keep looping to avoid timing leaks
            ok |= MessageDigest.isEqual(expected.getBytes(), c.getBytes());
        }
        return ok;
    }

    /** RFC 4648 base32 decode; ignores case, spaces, hyphens and '=' padding. */
    public static byte[] base32Decode(String input) {
        String s = input.replaceAll("[\\s=-]", "").toUpperCase(Locale.ROOT);
        ByteBuffer out = ByteBuffer.allocate(s.length() * 5 / 8);
        int buffer = 0;
        int bits = 0;
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            int val;
            if (ch >= 'A' && ch <= 'Z') val = ch - 'A';
            else if (ch >= '2' && ch <= '7') val = ch - '2' + 26;
            else throw new IllegalArgumentException("Invalid base32 character: " + ch);
            buffer = (buffer << 5) | val;
            bits += 5;
            if (bits >= 8) {
                out.put((byte) ((buffer >> (bits - 8)) & 0xff));
                bits -= 8;
            }
        }
        byte[] result = new byte[out.position()];
        out.flip();
        out.get(result);
        return result;
    }
}

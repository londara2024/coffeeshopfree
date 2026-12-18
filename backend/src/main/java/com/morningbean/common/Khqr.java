package com.morningbean.common;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Builds and checks KHQR (Bakong) payment codes. KHQR is the EMVCo merchant-presented QR format:
 * a list of TLV fields (2-digit tag, 2-digit length, value) that ends with tag 63, a CRC16-CCITT
 * checksum. Bank apps refuse a code whose checksum is wrong, so we never hand out an unchecked one.
 *
 * <p>We build the <b>static</b> form (no amount). The customer types the amount in the bank app.
 */
public final class Khqr {
    public static final String USD = "840";
    public static final String KHR = "116";
    /** Bakong account ids look like {@code name@bank}, e.g. {@code morningbean@aclb}. */
    private static final Pattern ACCOUNT = Pattern.compile("^[A-Za-z0-9._-]{1,40}@[A-Za-z0-9]{2,10}$");
    private static final Pattern PLAIN = Pattern.compile("^[\\x20-\\x7E]+$");

    private Khqr() {}

    /**
     * Static individual KHQR for a Bakong account.
     *
     * @throws IllegalArgumentException when an input can't be encoded (bad account id, name/city too long or not ASCII)
     */
    public static String build(String bakongAccountId, String merchantName, String city, String currency) {
        if (bakongAccountId == null || !ACCOUNT.matcher(bakongAccountId).matches())
            throw new IllegalArgumentException("Bakong account id must look like name@bank");
        requirePlain("merchant name", merchantName, 25);
        requirePlain("city", city, 15);
        if (!USD.equals(currency) && !KHR.equals(currency))
            throw new IllegalArgumentException("currency must be 840 (USD) or 116 (KHR)");

        StringBuilder sb = new StringBuilder()
                .append(tlv("00", "01"))                       // payload format indicator
                .append(tlv("01", "11"))                       // 11 = static QR (reusable)
                .append(tlv("29", tlv("00", bakongAccountId))) // individual Bakong account
                .append(tlv("52", "5999"))                     // merchant category: misc. retail
                .append(tlv("53", currency))
                .append(tlv("58", "KH"))
                .append(tlv("59", merchantName))
                .append(tlv("60", city))
                .append("6304");
        return sb.append(crc16(sb.toString())).toString();
    }

    /** True when the payload is well-formed TLV, has the required KHQR fields and a correct checksum. */
    public static boolean isValid(String payload) {
        if (payload == null || payload.length() < 20 || payload.length() > 512 || !PLAIN.matcher(payload).matches()) return false;
        Map<String, String> fields = parse(payload);
        if (fields == null) return false;
        String crc = fields.get("63");
        if (crc == null || crc.length() != 4 || !payload.endsWith("6304" + crc)) return false;
        if (!crc.equalsIgnoreCase(crc16(payload.substring(0, payload.length() - 4)))) return false;
        if (!"01".equals(fields.get("00")) || !"KH".equals(fields.get("58"))) return false;
        String cur = fields.get("53");
        if (!USD.equals(cur) && !KHR.equals(cur)) return false;
        return fields.containsKey("29") || fields.containsKey("30"); // individual or merchant account info
    }

    /** Top-level TLV fields in order, or null if the structure is broken. */
    static Map<String, String> parse(String payload) {
        Map<String, String> out = new LinkedHashMap<>();
        int i = 0;
        while (i < payload.length()) {
            if (i + 4 > payload.length()) return null;
            String tag = payload.substring(i, i + 2);
            int len;
            try {
                len = Integer.parseInt(payload.substring(i + 2, i + 4));
            } catch (NumberFormatException e) {
                return null;
            }
            if (!tag.chars().allMatch(Character::isDigit) || i + 4 + len > payload.length()) return null;
            out.put(tag, payload.substring(i + 4, i + 4 + len));
            i += 4 + len;
        }
        return out;
    }

    /** CRC16-CCITT (poly 0x1021, init 0xFFFF), 4 upper-case hex digits. */
    public static String crc16(String data) {
        int crc = 0xFFFF;
        for (byte b : data.getBytes(StandardCharsets.UTF_8)) {
            crc ^= (b & 0xFF) << 8;
            for (int k = 0; k < 8; k++) {
                crc = (crc & 0x8000) != 0 ? (crc << 1) ^ 0x1021 : crc << 1;
                crc &= 0xFFFF;
            }
        }
        return String.format("%04X", crc);
    }

    private static String tlv(String tag, String value) {
        if (value.length() > 99) throw new IllegalArgumentException("field " + tag + " too long");
        return tag + String.format("%02d", value.length()) + value;
    }

    private static void requirePlain(String what, String v, int max) {
        if (v == null || v.isBlank() || v.length() > max || !PLAIN.matcher(v).matches())
            throw new IllegalArgumentException(what + " must be 1-" + max + " plain Latin characters");
    }
}

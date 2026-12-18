package com.morningbean.auth.service;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import static org.assertj.core.api.Assertions.assertThat;

class TotpTest {
    /** RFC 6238 Appendix B shared secret for HMAC-SHA1 (ASCII "12345678901234567890"). */
    private static final byte[] RFC_KEY = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);
    /** Same key in base32. */
    private static final String RFC_KEY_BASE32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

    @ParameterizedTest
    @CsvSource({
            "59, 94287082",
            "1111111109, 07081804",
            "1111111111, 14050471",
            "1234567890, 89005924",
            "2000000000, 69279037",
            "20000000000, 65353130"})
    void rfc6238Sha1Vectors(long time, String expected) {
        assertThat(Totp.generate(RFC_KEY, time, 8)).isEqualTo(expected);
    }

    @Test
    void rfc4226HotpVectors() {
        String[] expected = {"755224", "287082", "359152", "969429", "338314",
                "254676", "287922", "162583", "399871", "520489"};
        for (int i = 0; i < expected.length; i++) {
            assertThat(Totp.hotp(RFC_KEY, i, 6)).isEqualTo(expected[i]);
        }
    }

    @Test
    void base32Decode() {
        assertThat(Totp.base32Decode(RFC_KEY_BASE32)).isEqualTo(RFC_KEY);
        assertThat(Totp.base32Decode("jbsw y3dp ehpk 3pxp")).isEqualTo(
                new byte[]{'H', 'e', 'l', 'l', 'o', '!', (byte) 0xDE, (byte) 0xAD, (byte) 0xBE, (byte) 0xEF});
        assertThat(Totp.base32Decode("MZXW6===")).isEqualTo("foo".getBytes(StandardCharsets.US_ASCII));
    }

    @Test
    void verifyAcceptsCurrentAndAdjacentStepsOnly() {
        long t = 1_111_111_111L;
        String code = Totp.generate(RFC_KEY, t, 6);
        assertThat(Totp.verify(RFC_KEY_BASE32, code, t)).isTrue();
        assertThat(Totp.verify(RFC_KEY_BASE32, code, t + 30)).isTrue();
        assertThat(Totp.verify(RFC_KEY_BASE32, code, t - 30)).isTrue();
        assertThat(Totp.verify(RFC_KEY_BASE32, code, t + 90)).isFalse();
        assertThat(Totp.verify(RFC_KEY_BASE32, code, t - 90)).isFalse();
    }

    @Test
    void verifyRejectsMalformedInput() {
        assertThat(Totp.verify(RFC_KEY_BASE32, null, 59)).isFalse();
        assertThat(Totp.verify(RFC_KEY_BASE32, "12345", 59)).isFalse();
        assertThat(Totp.verify(RFC_KEY_BASE32, "abcdef", 59)).isFalse();
        assertThat(Totp.verify("not base32 !!", "123456", 59)).isFalse();
        assertThat(Totp.verify(null, "123456", 59)).isFalse();
    }
}

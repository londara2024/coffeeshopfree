package com.morningbean.common;

import com.morningbean.shop.service.UploadService;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class InputRulesTest {

    @Test
    void slugRules() {
        assertThat(InputRules.slugError("morningbean")).isNull();
        assertThat(InputRules.slugError("brown-roast-2")).isNull();
        assertThat(InputRules.slugError("ab")).isEqualTo(Msg.SLUG_INVALID);
        assertThat(InputRules.slugError("a".repeat(41))).isEqualTo(Msg.SLUG_INVALID);
        assertThat(InputRules.slugError("Morning")).isEqualTo(Msg.SLUG_INVALID);
        assertThat(InputRules.slugError("café")).isEqualTo(Msg.SLUG_INVALID);
        assertThat(InputRules.slugError("my_shop")).isEqualTo(Msg.SLUG_INVALID);
        assertThat(InputRules.slugError("admin")).isEqualTo(Msg.SLUG_RESERVED);
        assertThat(InputRules.slugError("api")).isEqualTo(Msg.SLUG_RESERVED);
        assertThat(InputRules.slugError("login")).isEqualTo(Msg.SLUG_RESERVED);
        assertThat(InputRules.slugError("-shop")).isEqualTo(Msg.SLUG_RESERVED);
        assertThat(InputRules.normalizeSlug("  MorningBean ")).isEqualTo("morningbean");
    }

    @Test
    void phoneRules() {
        assertThat(InputRules.normalizePhone("012 345 678")).isEqualTo("012345678");
        assertThat(InputRules.normalizePhone("+855-12-345-678")).isEqualTo("85512345678");
        assertThat(InputRules.isValidPhone("012345678")).isTrue();
        assertThat(InputRules.isValidPhone("1234567")).isFalse();
        assertThat(InputRules.isValidPhone("1234567890123456")).isFalse();
        assertThat(InputRules.isValidPhone("01234567a")).isFalse();
        assertThat(InputRules.isValidPhone(null)).isFalse();
    }

    @Test
    void otpAndTokens() {
        for (int i = 0; i < 200; i++) {
            assertThat(InputRules.randomOtp()).matches("\\d{6}");
        }
        assertThat(InputRules.randomHex(16)).matches("[0-9a-f]{32}");
        assertThat(InputRules.isValidPassword("12345")).isFalse();
        assertThat(InputRules.isValidPassword("123456")).isTrue();
    }

    @Test
    void imageMagicBytes() {
        byte[] jpg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0, 0, 0};
        byte[] png = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        byte[] gif = {'G', 'I', 'F', '8', '9', 'a', 0, 0};
        assertThat(UploadService.detect(jpg, 8)).isEqualTo(UploadService.ImageType.JPEG);
        assertThat(UploadService.detect(png, 8)).isEqualTo(UploadService.ImageType.PNG);
        assertThat(UploadService.detect(gif, 8)).isNull();
        assertThat(UploadService.detect(png, 4)).isNull();
    }
}

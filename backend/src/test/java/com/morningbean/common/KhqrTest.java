package com.morningbean.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class KhqrTest {

    @Test
    void crcMatchesTheStandardCheckValue() {
        // CRC-16/CCITT-FALSE check value for "123456789" is 29B1
        assertThat(Khqr.crc16("123456789")).isEqualTo("29B1");
    }

    @Test
    void builtCodeIsValidAndHasTheRightFields() {
        String qr = Khqr.build("morningbean@aclb", "MORNING BEAN", "PHNOM PENH", Khqr.USD);
        assertThat(qr).startsWith("000201010211").contains("2920" + "0016morningbean@aclb")
                .contains("5303840").contains("5802KH").contains("5912MORNING BEAN").contains("6010PHNOM PENH");
        assertThat(Khqr.isValid(qr)).isTrue();
    }

    @Test
    void wrongChecksumIsRejected() {
        String qr = Khqr.build("morningbean@aclb", "MORNING BEAN", "PHNOM PENH", Khqr.USD);
        String broken = qr.substring(0, qr.length() - 4) + "ABCD";
        assertThat(Khqr.isValid(broken)).isFalse();
        // the old hard-coded default payload (fake checksum) is caught too
        assertThat(Khqr.isValid("00020101021129370016morningbean@aclb01091234567895204599953038405802KH"
                + "5912MORNING BEAN6010PHNOM PENH6304ABCD")).isFalse();
    }

    @Test
    void garbageIsRejected() {
        assertThat(Khqr.isValid(null)).isFalse();
        assertThat(Khqr.isValid("hello")).isFalse();
        assertThat(Khqr.isValid("0002019999")).isFalse();
    }

    @Test
    void badInputsAreRefused() {
        assertThatThrownBy(() -> Khqr.build("no-at-sign", "A", "B", Khqr.USD)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Khqr.build("a@aclb", "X".repeat(26), "B", Khqr.USD)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Khqr.build("a@aclb", "ហាង", "B", Khqr.USD)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Khqr.build("a@aclb", "A", "B", "999")).isInstanceOf(IllegalArgumentException.class);
    }
}

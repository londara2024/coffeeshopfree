package com.morningbean.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class SecretCipherTest {
    private static final String TOKEN = "123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw";

    @Test
    void encryptThenDecryptGivesTheSameText() {
        SecretCipher c = new SecretCipher("test-key");
        String stored = c.encrypt(TOKEN);
        assertThat(stored).startsWith("v1:").doesNotContain(TOKEN);
        assertThat(c.decrypt(stored)).isEqualTo(TOKEN);
    }

    @Test
    void sameTextEncryptsDifferentlyEachTime() {
        SecretCipher c = new SecretCipher("test-key");
        assertThat(c.encrypt(TOKEN)).isNotEqualTo(c.encrypt(TOKEN));
    }

    @Test
    void wrongKeyOrTamperedValueIsRejected() {
        String stored = new SecretCipher("key-one").encrypt(TOKEN);
        assertThatThrownBy(() -> new SecretCipher("key-two").decrypt(stored)).isInstanceOf(IllegalStateException.class);

        char last = stored.charAt(stored.length() - 2);
        String tampered = stored.substring(0, stored.length() - 2) + (last == 'A' ? 'B' : 'A') + stored.charAt(stored.length() - 1);
        assertThatThrownBy(() -> new SecretCipher("key-one").decrypt(tampered)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new SecretCipher("key-one").decrypt("plain-text")).isInstanceOf(IllegalStateException.class);
    }
}

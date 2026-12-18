package com.morningbean.telegram.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ShopTelegramRulesTest {
    private static final String TOKEN = "123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw";

    @Test
    void acceptsOnlyBotFatherShapedTokens() {
        assertThat(ShopTelegramService.TOKEN.matcher(TOKEN).matches()).isTrue();
        assertThat(ShopTelegramService.TOKEN.matcher("MorningBeanBot").matches()).isFalse();
        assertThat(ShopTelegramService.TOKEN.matcher("123456789:short").matches()).isFalse();
        assertThat(ShopTelegramService.TOKEN.matcher("abc:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw").matches()).isFalse();
        assertThat(ShopTelegramService.TOKEN.matcher(TOKEN + " ").matches()).isFalse();
    }

    @Test
    void urlGuardRejectsTokensThatCouldAlterThePath() {
        assertThat(TelegramService.SAFE_TOKEN.matcher(TOKEN).matches()).isTrue();
        assertThat(TelegramService.SAFE_TOKEN.matcher("1:a/../../x").matches()).isFalse();
        assertThat(TelegramService.SAFE_TOKEN.matcher("1:a?x=1").matches()).isFalse();
        assertThat(TelegramService.SAFE_TOKEN.matcher("1:a%2F").matches()).isFalse();
    }

    @Test
    void hintShowsBotIdAndLastFourCharactersOnly() {
        assertThat(ShopTelegramService.hint(TOKEN)).isEqualTo("123456789:…Dsaw").doesNotContain("AAHdq");
    }

    @Test
    void tokenIsRemovedFromErrorMessages() {
        String msg = "I/O error on POST request for \"https://api.telegram.org/bot" + TOKEN + "/getMe\": timed out";
        assertThat(TelegramService.safe(msg, TOKEN)).doesNotContain(TOKEN).contains("<bot-token>");
    }
}

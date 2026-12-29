package com.morningbean.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ShopPaymentQrTest {

    private static Shop shop(PaymentQrType type, String khqr, String aba) {
        Shop s = new Shop();
        s.setPaymentQrType(type);
        s.setPaymentQrUrl(khqr);
        s.setPaymentQrAbaUrl(aba);
        return s;
    }

    @Test
    void customersSeeTheChosenKind() {
        assertThat(shop(PaymentQrType.ABA, "k.png", "a.png").customerPaymentQrUrl()).isEqualTo("a.png");
        assertThat(shop(PaymentQrType.KHQR, "k.png", "a.png").customerPaymentQrUrl()).isEqualTo("k.png");
        assertThat(shop(null, "k.png", "a.png").customerPaymentQrUrl()).isEqualTo("k.png");
    }

    @Test
    void fallsBackToTheOtherImageWhenTheChosenOneIsMissing() {
        Shop s = shop(PaymentQrType.ABA, "k.png", null);
        assertThat(s.customerPaymentQrUrl()).isEqualTo("k.png");
        assertThat(s.customerPaymentQrType()).isEqualTo(PaymentQrType.KHQR);

        Shop t = shop(PaymentQrType.KHQR, null, "a.png");
        assertThat(t.customerPaymentQrUrl()).isEqualTo("a.png");
        assertThat(t.customerPaymentQrType()).isEqualTo(PaymentQrType.ABA);
    }

    @Test
    void noImage() {
        Shop s = shop(PaymentQrType.ABA, null, null);
        assertThat(s.customerPaymentQrUrl()).isNull();
        assertThat(s.customerPaymentQrType()).isEqualTo(PaymentQrType.ABA);
    }
}

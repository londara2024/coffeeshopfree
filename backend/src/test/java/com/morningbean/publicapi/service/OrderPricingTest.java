package com.morningbean.publicapi.service;

import com.morningbean.common.ApiException;
import com.morningbean.domain.Product;
import com.morningbean.domain.ProductAddon;
import com.morningbean.domain.ProductSize;
import com.morningbean.domain.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OrderPricingTest {

    private static Product latte() {
        Product p = new Product();
        ReflectionTestUtils.setField(p, "id", 1L);
        p.setName("ឡាតេទឹកកក");
        p.setHasSugarLevel(true);
        p.addSize(new ProductSize(Size.S, new BigDecimal("1.25"), 5000, false));
        p.addSize(new ProductSize(Size.M, new BigDecimal("1.50"), 6000, true));
        p.addSize(new ProductSize(Size.L, new BigDecimal("2.00"), 8000, false));
        ProductAddon pearl = new ProductAddon("គុជ", BigDecimal.ZERO, 0, 1);
        ReflectionTestUtils.setField(pearl, "id", 7L);
        ProductAddon cheese = new ProductAddon("ក្រែមឈីស", new BigDecimal("0.25"), 1000, 2);
        ReflectionTestUtils.setField(cheese, "id", 8L);
        p.addAddon(pearl);
        p.addAddon(cheese);
        return p;
    }

    @Test
    void pricesFromSizeRowTimesQuantity() {
        var line = OrderPricing.price(latte(), Size.M, 50, 2, List.of(7L), "items[0]");
        assertThat(line.unitPriceUsd()).isEqualByComparingTo("1.50");
        assertThat(line.unitPriceKhr()).isEqualTo(6000);
        assertThat(line.lineTotalUsd()).isEqualByComparingTo("3.00");
        assertThat(line.lineTotalKhr()).isEqualTo(12000);
        assertThat(line.addons()).extracting(ProductAddon::getName).containsExactly("គុជ");
        assertThat(line.sugarLevel()).isEqualTo(50);
    }

    @Test
    void addsAddonPricesAndIgnoresDuplicateAddonIds() {
        var line = OrderPricing.price(latte(), Size.L, 100, 3, List.of(8L, 8L, 7L), "items[0]");
        assertThat(line.unitPriceUsd()).isEqualByComparingTo("2.25");
        assertThat(line.unitPriceKhr()).isEqualTo(9000);
        assertThat(line.lineTotalUsd()).isEqualByComparingTo("6.75");
        assertThat(line.lineTotalKhr()).isEqualTo(27000);
        assertThat(line.addons()).hasSize(2);
    }

    @Test
    void defaultsToDefaultSizeWhenNoneRequested() {
        var line = OrderPricing.price(latte(), null, 0, 1, null, "items[0]");
        assertThat(line.size().getSize()).isEqualTo(Size.M);
    }

    @Test
    void rejectsUnknownSizeAddonAndSugar() {
        Product p = latte();
        assertThatThrownBy(() -> OrderPricing.price(p, Size.ONE, 50, 1, null, "items[0]"))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getCode()).isEqualTo("VALIDATION");
                    assertThat(e.getFields()).containsKey("items[0].size");
                });
        assertThatThrownBy(() -> OrderPricing.price(p, Size.M, 50, 1, List.of(99L), "items[1]"))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getFields()).containsKey("items[1].addonIds"));
        assertThatThrownBy(() -> OrderPricing.price(p, Size.M, 30, 1, null, "items[0]"))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getFields()).containsKey("items[0].sugarLevel"));
        assertThatThrownBy(() -> OrderPricing.price(p, Size.M, null, 1, null, "items[0]"))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> OrderPricing.price(p, Size.M, 50, 100, null, "items[0]"))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void sugarIsNullForProductsWithoutSugarLevel() {
        Product croissant = new Product();
        croissant.setHasSugarLevel(false);
        croissant.addSize(new ProductSize(Size.ONE, new BigDecimal("1.75"), 7000, true));
        var line = OrderPricing.price(croissant, Size.ONE, 50, 1, null, "items[0]");
        assertThat(line.sugarLevel()).isNull();
        assertThat(line.lineTotalKhr()).isEqualTo(7000);
    }

    @Test
    void rejectsOutOfStockHiddenAndDeletedProducts() {
        Product out = latte();
        out.setOutOfStock(true);
        assertThatThrownBy(() -> OrderPricing.price(out, Size.M, 50, 1, null, "items[0]")).isInstanceOf(ApiException.class);
        Product hidden = latte();
        hidden.setVisible(false);
        assertThatThrownBy(() -> OrderPricing.price(hidden, Size.M, 50, 1, null, "items[0]")).isInstanceOf(ApiException.class);
        Product deleted = latte();
        deleted.setDeletedAt(Instant.now());
        assertThatThrownBy(() -> OrderPricing.price(deleted, Size.M, 50, 1, null, "items[0]")).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> OrderPricing.price(null, Size.M, 50, 1, null, "items[0]"))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getFields()).containsKey("items[0].productId"));
    }
}

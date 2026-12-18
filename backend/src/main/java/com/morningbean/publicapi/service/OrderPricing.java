package com.morningbean.publicapi.service;

import com.morningbean.common.ApiException;
import com.morningbean.common.Msg;
import com.morningbean.domain.Product;
import com.morningbean.domain.ProductAddon;
import com.morningbean.domain.ProductSize;
import com.morningbean.domain.Size;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Pure price computation for one order line. Prices always come from the database rows of the product;
 * anything the client sends except ids, size, sugar level and quantity is ignored.
 */
public final class OrderPricing {
    public static final Set<Integer> SUGAR_LEVELS = Set.of(0, 25, 50, 75, 100);

    private OrderPricing() {}

    public record PricedLine(ProductSize size, List<ProductAddon> addons, Integer sugarLevel, int quantity,
                             BigDecimal unitPriceUsd, int unitPriceKhr, BigDecimal lineTotalUsd, int lineTotalKhr) {}

    /**
     * @param field field prefix used in validation errors, e.g. {@code items[0]}
     * @throws ApiException {@code 400 VALIDATION} when the product can't be ordered as requested
     */
    /** Upper bound for one order (and one line): far above any real café order, far below int overflow. */
    public static final long MAX_ORDER_KHR = 400_000_000L;
    public static final BigDecimal MAX_ORDER_USD = new BigDecimal("100000.00");

    public static PricedLine price(Product product, Size requestedSize, Integer sugarLevel, int quantity,
                                   List<Long> addonIds, String field) {
        if (product == null || product.getDeletedAt() != null || !product.isVisible()) {
            throw ApiException.validation(field + ".productId", Msg.PRODUCT_UNAVAILABLE);
        }
        if (product.isOutOfStock()) {
            throw ApiException.validation(field + ".productId", Msg.PRODUCT_OUT_OF_STOCK);
        }
        if (quantity < 1 || quantity > 99) {
            throw ApiException.validation(field + ".quantity", Msg.QUANTITY_RANGE);
        }

        ProductSize size = resolveSize(product, requestedSize);
        if (size == null) {
            throw ApiException.validation(field + ".size", Msg.SIZE_INVALID);
        }

        Integer sugar;
        if (product.isHasSugarLevel()) {
            if (sugarLevel == null || !SUGAR_LEVELS.contains(sugarLevel)) {
                throw ApiException.validation(field + ".sugarLevel", Msg.SUGAR_INVALID);
            }
            sugar = sugarLevel;
        } else {
            sugar = null; // not applicable: ignore whatever the client sent
        }

        List<ProductAddon> chosen = new ArrayList<>();
        if (addonIds != null) {
            for (Long id : new LinkedHashSet<>(addonIds)) {
                ProductAddon addon = product.getAddons().stream()
                        .filter(a -> a.getId() != null && a.getId().equals(id))
                        .findFirst()
                        .orElseThrow(() -> ApiException.validation(field + ".addonIds", Msg.ADDON_INVALID));
                chosen.add(addon);
            }
        }

        BigDecimal unitUsd = size.getPriceUsd();
        long unitKhr = size.getPriceKhr();
        for (ProductAddon a : chosen) {
            unitUsd = unitUsd.add(a.getPriceUsd() == null ? BigDecimal.ZERO : a.getPriceUsd());
            unitKhr += a.getPriceKhr();
        }
        unitUsd = unitUsd.setScale(2, RoundingMode.HALF_UP);
        BigDecimal lineUsd = unitUsd.multiply(BigDecimal.valueOf(quantity)).setScale(2, RoundingMode.HALF_UP);
        long lineKhr = unitKhr * quantity;
        if (unitKhr > MAX_ORDER_KHR || lineKhr > MAX_ORDER_KHR || lineUsd.compareTo(MAX_ORDER_USD) > 0) {
            throw ApiException.validation(field + ".quantity", Msg.ORDER_TOO_LARGE);
        }
        return new PricedLine(size, List.copyOf(chosen), sugar, quantity,
                unitUsd, Math.toIntExact(unitKhr), lineUsd, Math.toIntExact(lineKhr));
    }

    /** The requested size row, or the default row (else the first) when no size was requested. */
    public static ProductSize resolveSize(Product product, Size requested) {
        List<ProductSize> sizes = product.getSizes();
        if (sizes.isEmpty()) return null;
        if (requested == null) {
            return sizes.stream().filter(ProductSize::isDefaultSize).findFirst().orElse(sizes.get(0));
        }
        return sizes.stream().filter(s -> s.getSize() == requested).findFirst().orElse(null);
    }
}

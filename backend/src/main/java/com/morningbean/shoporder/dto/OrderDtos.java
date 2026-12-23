package com.morningbean.shoporder.dto;

import com.morningbean.domain.OrderStatus;
import com.morningbean.domain.OrderType;
import com.morningbean.domain.PaymentMethod;
import com.morningbean.domain.PaymentQrType;
import com.morningbean.domain.Size;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Orders: customer checkout, public confirmation and owner order screens. */
public final class OrderDtos {
    private OrderDtos() {}

    public record OrderItemDto(
            Long productId, String productName, Size size, Integer sugarLevel, int quantity, String note,
            List<String> addons, BigDecimal unitPriceUsd, int unitPriceKhr, BigDecimal lineTotalUsd, int lineTotalKhr) {}

    public record ShopOrder(
            long id, int orderNo, String customerName, String customerPhone, OrderType orderType,
            PaymentMethod paymentMethod, boolean paid, OrderStatus status, BigDecimal totalUsd, int totalKhr,
            OffsetDateTime createdAt, OffsetDateTime completedAt, List<OrderItemDto> items) {}

    public record Counts(long all, long active, long completed) {}

    public record ShopOrderList(Counts counts, List<ShopOrder> orders) {}

    public record OrderPatchRequest(OrderStatus status, Boolean paid) {}

    public record CreateOrderItem(
            @NotNull(message = "សូមជ្រើសរើសផលិតផល") Long productId,
            Size size,
            Integer sugarLevel,
            @NotNull(message = "ចំនួនត្រូវនៅចន្លោះ ១ ដល់ ៩៩") @Min(value = 1, message = "ចំនួនត្រូវនៅចន្លោះ ១ ដល់ ៩៩")
            @Max(value = 99, message = "ចំនួនត្រូវនៅចន្លោះ ១ ដល់ ៩៩") Integer quantity,
            @jakarta.validation.constraints.Size(max = 255, message = "ចំណាំវែងពេក") String note,
            @jakarta.validation.constraints.Size(max = 30, message = "ជម្រើសបន្ថែមច្រើនពេក")
            List<@NotNull Long> addonIds) {}

    /** Customer order history: the phone used when ordering, or an order number (#1024), or both. */
    public record OrderLookupRequest(
            @jakarta.validation.constraints.Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String phone,
            @Min(value = 0, message = "លេខកុម្ម៉ង់មិនត្រឹមត្រូវ") @Max(value = 99_999_999, message = "លេខកុម្ម៉ង់មិនត្រឹមត្រូវ") Integer orderNo) {}

    public record CreateOrderRequest(
            @jakarta.validation.constraints.Size(max = 100, message = "ឈ្មោះវែងពេក") String customerName,
            @NotBlank(message = "សូមបញ្ចូលលេខទូរស័ព្ទ") @jakarta.validation.constraints.Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String customerPhone,
            @NotNull(message = "សូមជ្រើសរើសប្រភេទការកុម្ម៉ង់") OrderType orderType,
            @NotNull(message = "សូមជ្រើសរើសវិធីបង់ប្រាក់") PaymentMethod paymentMethod,
            @NotNull(message = "ការកុម្ម៉ង់ត្រូវមាន ១ ដល់ ៥០ មុខ")
            @jakarta.validation.constraints.Size(min = 1, max = 50, message = "ការកុម្ម៉ង់ត្រូវមាន ១ ដល់ ៥០ មុខ")
            List<@Valid @NotNull CreateOrderItem> items) {}

    /**
     * Public order without a slug: the shop is chosen by shopId and/or shopName.
     * At least one is required. If both are sent they must point to the same shop.
     */
    public record PlaceOrderRequest(
            @jakarta.validation.constraints.Positive(message = "រកមិនឃើញហាង") Long shopId,
            @jakarta.validation.constraints.Size(max = 150, message = "ឈ្មោះហាងវែងពេក") String shopName,
            @jakarta.validation.constraints.Size(max = 100, message = "ឈ្មោះវែងពេក") String customerName,
            @NotBlank(message = "សូមបញ្ចូលលេខទូរស័ព្ទ") @jakarta.validation.constraints.Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String customerPhone,
            @NotNull(message = "សូមជ្រើសរើសប្រភេទការកុម្ម៉ង់") OrderType orderType,
            @NotNull(message = "សូមជ្រើសរើសវិធីបង់ប្រាក់") PaymentMethod paymentMethod,
            @NotNull(message = "ការកុម្ម៉ង់ត្រូវមាន ១ ដល់ ៥០ មុខ")
            @jakarta.validation.constraints.Size(min = 1, max = 50, message = "ការកុម្ម៉ង់ត្រូវមាន ១ ដល់ ៥០ មុខ")
            List<@Valid @NotNull CreateOrderItem> items) {

        public CreateOrderRequest toCreateOrderRequest() {
            return new CreateOrderRequest(customerName, customerPhone, orderType, paymentMethod, items);
        }
    }

    public record PublicOrderShop(String name, String slug, PaymentQrType paymentQrType, String paymentQrUrl) {}

    public record PublicOrder(
            int orderNo, String token, OrderStatus status, BigDecimal totalUsd, int totalKhr, OrderType orderType,
            PaymentMethod paymentMethod, OffsetDateTime createdAt, String telegramUrl, PublicOrderShop shop,
            List<OrderItemDto> items) {}
}

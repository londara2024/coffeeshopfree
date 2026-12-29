package com.morningbean.shop.dto;

import com.morningbean.domain.ClosedReason;
import com.morningbean.domain.PaymentQrType;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.SubscriptionMethod;
import com.morningbean.domain.SubscriptionPaymentStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/** Shop-owner profile, dashboard and subscription payloads. */
public final class ShopDtos {
    private ShopDtos() {}

    public record ShopProfile(
            long id, String name, String slug, String phone, String logoUrl,
            PaymentQrType paymentQrType, String paymentQrUrl,
            String paymentQrKhqrUrl, String paymentQrAbaUrl,
            String telegramUsername, boolean telegramLinked, boolean soundEnabled,
            PlanStatus planStatus, ClosedReason closedReason,
            OffsetDateTime trialEndsAt, OffsetDateTime expiresAt, String menuUrl) {}

    public record UpdateShopRequest(
            @NotBlank(message = "សូមបញ្ចូលឈ្មោះហាង") @Size(max = 150, message = "ឈ្មោះហាងវែងពេក") String name,
            @NotBlank(message = "សូមបញ្ចូលលេខទូរស័ព្ទ") @Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String phone,
            Boolean soundEnabled,
            PaymentQrType paymentQrType) {}

    public record UrlResponse(String url) {}

    /**
     * Telegram status for the Settings page. The bot token itself is never returned, only {@code tokenHint}.
     *
     * @param ownBot               the shop connected its own bot
     * @param botUsername          own bot's username (without @), or null
     * @param platformBotAvailable a platform fallback bot is configured on the server
     * @param activeBotUsername    bot that will send this shop's messages (own bot first), or null
     * @param linked               the owner's chat is linked, so messages can be delivered
     */
    public record TelegramSettings(
            boolean ownBot, String botUsername, String botName, String tokenHint,
            boolean platformBotAvailable, String activeBotUsername,
            boolean linked, String linkedUsername, OffsetDateTime linkedAt) {}

    public record SaveTelegramBotRequest(
            @NotBlank(message = "សូមបញ្ចូល Bot Token") @Size(max = 100, message = "Token វែងពេក") String botToken) {}

    public record Totals(long orderCount, BigDecimal totalUsd, long totalKhr) {}

    public record TopProduct(Long productId, String productName, String imageUrl, long quantity) {}

    public record Dashboard(Totals today, Totals month, List<TopProduct> topProducts, long activeOrderCount) {}

    public record SubscriptionPaymentDto(
            long id, OffsetDateTime createdAt, BigDecimal amountUsd, SubscriptionMethod method, String referenceNo,
            SubscriptionPaymentStatus status, LocalDate periodStart, LocalDate periodEnd, String rejectReason) {}

    public record Subscription(
            PlanStatus planStatus, ClosedReason closedReason, OffsetDateTime trialEndsAt, OffsetDateTime expiresAt,
            int trialDays, long daysUsed, long daysLeft, BigDecimal monthlyFeeUsd, String platformKhqrPayload,
            String platformQrImageUrl, String platformPayLink, List<SubscriptionPaymentDto> payments) {}

    public record CreatePaymentRequest(
            @NotBlank(message = "សូមបញ្ចូលលេខយោង") @Size(max = 64, message = "លេខយោងវែងពេក") String referenceNo,
            @NotNull(message = "សូមជ្រើសរើសវិធីបង់ប្រាក់") SubscriptionMethod method) {}
}

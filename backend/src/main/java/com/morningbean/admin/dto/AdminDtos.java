package com.morningbean.admin.dto;

import com.morningbean.domain.ClosedReason;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.SubscriptionMethod;
import com.morningbean.domain.SubscriptionPaymentStatus;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Admin panel payloads. */
public final class AdminDtos {
    private AdminDtos() {}

    public record AdminShop(
            long id, String name, String slug, String menuUrl, String phone, PlanStatus planStatus,
            ClosedReason closedReason, OffsetDateTime expiresAt, OffsetDateTime createdAt) {}

    /** {@code AdminShop + { orderCount, productCount }}. */
    public record AdminShopDetail(
            long id, String name, String slug, String menuUrl, String phone, PlanStatus planStatus,
            ClosedReason closedReason, OffsetDateTime expiresAt, OffsetDateTime createdAt,
            long orderCount, long productCount) {}

    public record ShopSummary(long total, long free, long paid, long closed) {}

    public record AdminShopPage(
            ShopSummary summary, List<AdminShop> items, int page, int size, long totalItems, int totalPages) {}

    public record AdminPayment(
            long id, OffsetDateTime createdAt, long shopId, String shopName, BigDecimal amountUsd,
            SubscriptionMethod method, String referenceNo, SubscriptionPaymentStatus status,
            OffsetDateTime reviewedAt, String rejectReason) {}

    /** totalRevenueUsd / verifiedCount: every approved payment, all time. */
    public record PaymentSummary(BigDecimal revenueThisMonthUsd, long pendingCount,
                                 BigDecimal totalRevenueUsd, long verifiedCount) {}

    public record AdminPaymentPage(
            PaymentSummary summary, List<AdminPayment> items, int page, int size, long totalItems, int totalPages) {}

    /** New expiry day (Asia/Phnom_Penh), e.g. "2027-01-31". */
    public record UpdateExpiryRequest(@jakarta.validation.constraints.NotNull(message = "សូមជ្រើសរើសថ្ងៃ") java.time.LocalDate expiresOn) {}

    public record RejectRequest(@Size(max = 255, message = "មូលហេតុវែងពេក") String reason) {}

    /**
     * Where shops pay the subscription. {@code qrImageUrl}: uploaded QR image or a link to one (shown
     * instead of the KHQR built from the server settings). {@code payLink}: optional payment link.
     * {@code khqrPayload}: the KHQR from PLATFORM_BAKONG_ACCOUNT / PLATFORM_KHQR_PAYLOAD, used when no
     * image is set (read-only here).
     */
    /** A database backup made by the db-backup container (gzipped SQL from pg_dump). */
    public record BackupFile(String name, long sizeBytes, OffsetDateTime createdAt) {}

    /** {@code available}: the backup folder is set up; {@code lastRequestAt}: last "Backup now". */
    public record BackupList(boolean available, List<BackupFile> items, OffsetDateTime lastRequestAt) {}

    /** What was removed with the shop (rows deleted by the database's ON DELETE CASCADE). */
    public record DeletedShop(long id, String name, String slug, long orders, long products, long payments) {}

    public record PaymentQrSettings(String qrImageUrl, String payLink, String khqrPayload) {}

    /** Empty or null = remove. Links must start with https:// or http://. */
    public record UpdatePaymentQrRequest(
            @Size(max = 255, message = "តំណវែងពេក (អតិបរមា 255 តួ)") String qrImageUrl,
            @Size(max = 255, message = "តំណវែងពេក (អតិបរមា 255 តួ)") String payLink) {}
}

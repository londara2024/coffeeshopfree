package com.morningbean.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "shops")
public class Shop {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "slug", nullable = false, length = 60)
    private String slug;

    @Column(name = "phone", nullable = false, length = 20)
    private String phone;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "logo_url", length = 500)
    private String logoUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_qr_type", length = 10)
    private PaymentQrType paymentQrType;

    /** KHQR payment image. */
    @Column(name = "payment_qr_url", length = 500)
    private String paymentQrUrl;

    /** ABA payment image. */
    @Column(name = "payment_qr_aba_url", length = 500)
    private String paymentQrAbaUrl;

    @Column(name = "telegram_chat_id", length = 64)
    private String telegramChatId;

    @Column(name = "telegram_username", length = 64)
    private String telegramUsername;

    @Column(name = "telegram_linked_at")
    private Instant telegramLinkedAt;

    @Column(name = "telegram_link_token", length = 64)
    private String telegramLinkToken;

    @Column(name = "sound_enabled", nullable = false)
    private boolean soundEnabled = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "plan_status", nullable = false, length = 10)
    private PlanStatus planStatus = PlanStatus.FREE;

    @Enumerated(EnumType.STRING)
    @Column(name = "closed_reason", length = 10)
    private ClosedReason closedReason;

    @Column(name = "trial_ends_at", nullable = false)
    private Instant trialEndsAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "next_order_no", nullable = false)
    private int nextOrderNo = 1001;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    /** Raised to invalidate every login token issued before (see V3 migration). */
    @Column(name = "token_version", nullable = false)
    private int tokenVersion;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public boolean isOpen() {
        return planStatus != PlanStatus.CLOSED;
    }

    public boolean isTelegramLinked() {
        return telegramChatId != null && !telegramChatId.isBlank();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getLogoUrl() { return logoUrl; }
    public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }
    public PaymentQrType getPaymentQrType() { return paymentQrType; }
    public void setPaymentQrType(PaymentQrType paymentQrType) { this.paymentQrType = paymentQrType; }
    public String getPaymentQrUrl() { return paymentQrUrl; }
    public void setPaymentQrUrl(String paymentQrUrl) { this.paymentQrUrl = paymentQrUrl; }
    public String getPaymentQrAbaUrl() { return paymentQrAbaUrl; }
    public void setPaymentQrAbaUrl(String paymentQrAbaUrl) { this.paymentQrAbaUrl = paymentQrAbaUrl; }

    /** The QR customers see: the chosen kind's image, or the other one when that is missing. */
    public String customerPaymentQrUrl() {
        if (paymentQrType == PaymentQrType.ABA) return paymentQrAbaUrl != null ? paymentQrAbaUrl : paymentQrUrl;
        return paymentQrUrl != null ? paymentQrUrl : paymentQrAbaUrl;
    }

    /** The kind of {@link #customerPaymentQrUrl()} (null when the shop has no QR image). */
    public PaymentQrType customerPaymentQrType() {
        String url = customerPaymentQrUrl();
        if (url == null) return paymentQrType;
        return url.equals(paymentQrAbaUrl) ? PaymentQrType.ABA : PaymentQrType.KHQR;
    }
    public String getTelegramChatId() { return telegramChatId; }
    public void setTelegramChatId(String telegramChatId) { this.telegramChatId = telegramChatId; }
    public String getTelegramUsername() { return telegramUsername; }
    public void setTelegramUsername(String telegramUsername) { this.telegramUsername = telegramUsername; }
    public Instant getTelegramLinkedAt() { return telegramLinkedAt; }
    public void setTelegramLinkedAt(Instant telegramLinkedAt) { this.telegramLinkedAt = telegramLinkedAt; }
    public String getTelegramLinkToken() { return telegramLinkToken; }
    public void setTelegramLinkToken(String telegramLinkToken) { this.telegramLinkToken = telegramLinkToken; }
    public boolean isSoundEnabled() { return soundEnabled; }
    public void setSoundEnabled(boolean soundEnabled) { this.soundEnabled = soundEnabled; }
    public PlanStatus getPlanStatus() { return planStatus; }
    public void setPlanStatus(PlanStatus planStatus) { this.planStatus = planStatus; }
    public ClosedReason getClosedReason() { return closedReason; }
    public void setClosedReason(ClosedReason closedReason) { this.closedReason = closedReason; }
    public Instant getTrialEndsAt() { return trialEndsAt; }
    public void setTrialEndsAt(Instant trialEndsAt) { this.trialEndsAt = trialEndsAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public int getNextOrderNo() { return nextOrderNo; }
    public void setNextOrderNo(int nextOrderNo) { this.nextOrderNo = nextOrderNo; }
    public Instant getLastLoginAt() { return lastLoginAt; }
    public void setLastLoginAt(Instant lastLoginAt) { this.lastLoginAt = lastLoginAt; }
    public int getTokenVersion() { return tokenVersion; }
    /** Log out every device: all tokens with an older version stop working. */
    public void bumpTokenVersion() { this.tokenVersion++; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}

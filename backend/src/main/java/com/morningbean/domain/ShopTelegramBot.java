package com.morningbean.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

/** The shop owner's own Telegram bot. The token is stored encrypted ({@code tokenCipher}). */
@Entity
@Table(name = "shop_telegram_bots")
public class ShopTelegramBot {
    @Id
    @Column(name = "shop_id")
    private Long shopId;

    @Column(name = "bot_id", nullable = false)
    private Long botId;

    @Column(name = "bot_username", nullable = false, length = 64)
    private String botUsername;

    @Column(name = "bot_name", length = 128)
    private String botName;

    @Column(name = "token_cipher", nullable = false, columnDefinition = "TEXT")
    private String tokenCipher;

    @Column(name = "token_hint", nullable = false, length = 32)
    private String tokenHint;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public Long getShopId() { return shopId; }
    public void setShopId(Long shopId) { this.shopId = shopId; }
    public Long getBotId() { return botId; }
    public void setBotId(Long botId) { this.botId = botId; }
    public String getBotUsername() { return botUsername; }
    public void setBotUsername(String botUsername) { this.botUsername = botUsername; }
    public String getBotName() { return botName; }
    public void setBotName(String botName) { this.botName = botName; }
    public String getTokenCipher() { return tokenCipher; }
    public void setTokenCipher(String tokenCipher) { this.tokenCipher = tokenCipher; }
    public String getTokenHint() { return tokenHint; }
    public void setTokenHint(String tokenHint) { this.tokenHint = tokenHint; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

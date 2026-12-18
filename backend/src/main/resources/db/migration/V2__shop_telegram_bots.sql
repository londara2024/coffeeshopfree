-- =====================================================================
-- V2: each shop owner connects their OWN Telegram bot (SaaS: one bot per client).
-- The owner pastes the token from @BotFather in Settings; the backend checks it
-- with Telegram (getMe) and stores it encrypted (AES-GCM, never returned by the API).
-- Linking the owner's chat uses getUpdates, so no public webhook is needed.
-- =====================================================================
CREATE TABLE shop_telegram_bots (
  shop_id       BIGINT       PRIMARY KEY,
  bot_id        BIGINT       NOT NULL,
  bot_username  VARCHAR(64)  NOT NULL,
  bot_name      VARCHAR(128) NULL,
  token_cipher  TEXT         NOT NULL,
  token_hint    VARCHAR(32)  NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT uq_tgbot_bot_id UNIQUE (bot_id),
  CONSTRAINT fk_tgbot_shop FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
);

COMMENT ON TABLE  shop_telegram_bots              IS 'Telegram bot owned by a shop (one per shop, one shop per bot)';
COMMENT ON COLUMN shop_telegram_bots.token_cipher IS 'Bot token encrypted with AES-GCM (key: APP_ENCRYPTION_KEY)';
COMMENT ON COLUMN shop_telegram_bots.token_hint   IS 'Masked token for display, e.g. 123456:…wxyz';

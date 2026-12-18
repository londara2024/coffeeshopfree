-- V3: revocable logins + duplicate-order protection

-- Every access token carries the account's token_version ("ver" claim). Raising the number
-- (password change / reset, "log out on all devices") makes every older token invalid at once.
ALTER TABLE shops  ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE admins ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shops  ADD CONSTRAINT chk_shops_token_version  CHECK (token_version >= 0);
ALTER TABLE admins ADD CONSTRAINT chk_admins_token_version CHECK (token_version >= 0);

COMMENT ON COLUMN shops.token_version  IS 'Raised on password change/reset or logout-all; older JWTs stop working';
COMMENT ON COLUMN admins.token_version IS 'Raised on password change or logout-all; older JWTs stop working';

-- Customers on weak mobile data retry or double-tap "send order". The client sends the same
-- Idempotency-Key for every retry of one checkout; the API then returns the first order instead
-- of creating a second one.
ALTER TABLE orders ADD COLUMN idempotency_key VARCHAR(64) NULL;
CREATE UNIQUE INDEX uq_orders_idempotency ON orders (shop_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

COMMENT ON COLUMN orders.idempotency_key IS 'Client checkout id (Idempotency-Key header); same key = same order';

-- Customer order history: look up a shop's orders by the customer's phone, newest first.
CREATE INDEX idx_orders_shop_phone ON orders (shop_id, customer_phone, created_at DESC);

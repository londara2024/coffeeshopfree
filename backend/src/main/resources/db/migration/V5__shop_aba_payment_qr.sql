-- A shop can keep two customer payment QR images: KHQR (payment_qr_url) and ABA (payment_qr_aba_url).
-- payment_qr_type says which one customers see.
ALTER TABLE shops ADD COLUMN payment_qr_aba_url VARCHAR(500) NULL;

-- An image uploaded earlier as ABA moves to the ABA column.
UPDATE shops SET payment_qr_aba_url = payment_qr_url, payment_qr_url = NULL WHERE payment_qr_type = 'ABA';

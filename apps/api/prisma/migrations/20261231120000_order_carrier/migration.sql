-- ORD-15: hãng vận chuyển của đơn, để khách biết tra mã vận đơn ở đâu. Đơn cũ để trống
CREATE TYPE "carrier" AS ENUM ('GHN', 'GHTK', 'VIETTEL_POST', 'JT');
ALTER TABLE "orders" ADD COLUMN "carrier" "carrier";

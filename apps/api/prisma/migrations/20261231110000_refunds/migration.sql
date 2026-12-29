-- RET-03: mọi lần hoàn tiền là một dòng ở đây. Trước đó nằm hai nơi (`payments.refunded_at` và
-- yêu cầu đổi trả `REFUNDED`) và đổi trả không ghi lại ngày hoàn.
CREATE TABLE "refunds" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "payment_id" UUID,
    "return_id" UUID,
    "amount" INTEGER NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "refunds_amount_positive" CHECK ("amount" > 0)
);

CREATE UNIQUE INDEX "refunds_return_id_key" ON "refunds"("return_id");
CREATE INDEX "refunds_order_id_idx" ON "refunds"("order_id");
CREATE INDEX "refunds_payment_id_idx" ON "refunds"("payment_id");
CREATE INDEX "refunds_created_at_idx" ON "refunds"("created_at");

ALTER TABLE "refunds" ADD CONSTRAINT "refunds_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_return_id_fkey" FOREIGN KEY ("return_id") REFERENCES "order_returns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Chép dữ liệu cũ
INSERT INTO refunds (id, order_id, payment_id, amount, created_by, created_at)
SELECT gen_random_uuid(), order_id, id, amount, refunded_by, refunded_at
FROM payments WHERE refunded_at IS NOT NULL;

-- Ngày và người hoàn của đổi trả lấy từ nhật ký; không có thì dùng lần sửa cuối, để trống người
INSERT INTO refunds (id, order_id, payment_id, return_id, amount, created_by, created_at)
SELECT gen_random_uuid(), r.order_id,
  (SELECT p.id FROM payments p
    WHERE p.order_id = r.order_id AND p.status = 'SUCCEEDED' AND p.refunded_at IS NULL
    ORDER BY p.created_at, p.id LIMIT 1),
  r.id, r.refund_amount, a.actor_id, coalesce(a.created_at, r.updated_at)
FROM order_returns r
LEFT JOIN LATERAL (
  SELECT actor_id, created_at FROM audit_logs
  WHERE action = 'return.transition' AND target_id = r.id AND after ->> 'status' = 'REFUNDED'
  ORDER BY created_at DESC LIMIT 1
) a ON true
WHERE r.status = 'REFUNDED' AND r.refund_amount > 0;

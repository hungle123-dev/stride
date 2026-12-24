-- FR-CART-06: lần gộp giỏ tạm gần nhất, để yêu cầu gửi lại không cộng thêm lần nữa
ALTER TABLE "carts" ADD COLUMN "last_merge_id" UUID;

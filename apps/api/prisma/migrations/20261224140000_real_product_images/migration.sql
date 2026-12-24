-- Đổi ảnh giữ chỗ của dữ liệu mẫu sang ảnh thật (CAT-10). Chỉ đụng các dòng placehold.co;
-- đơn đã đặt giữ ảnh chụp lúc đặt.
DELETE FROM product_images
WHERE url LIKE 'https://placehold.co/%' AND position > 0;

UPDATE product_images AS i
SET url = '/catalog/' || c.style_code || '.webp', updated_at = now()
FROM colorways AS c
WHERE i.colorway_id = c.id AND i.url LIKE 'https://placehold.co/%';

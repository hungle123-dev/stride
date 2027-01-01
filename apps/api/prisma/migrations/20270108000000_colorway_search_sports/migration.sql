-- CAT-12: thêm môn thể thao vào search_text ("giày tennis"). Bỏ dạng "=quan|ao" của nhóm nhiều từ:
-- câu tìm "quần áo" giờ được hiểu thành danh mục ở models/search-query.ts, nên cột chỉ còn chữ thường.
-- Có sẵn trong PostgreSQL: levenshtein đếm số chữ phải sửa, để nhận ra từ gõ sai
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

CREATE OR REPLACE FUNCTION set_colorway_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  SELECT ' ' || unaccent(lower(translate(
      concat_ws(' ', p.name, NEW.name, NEW.style_code, cat.name,
        -- Nhóm nhiều từ không ghi vào, để gõ "áo" không ra quần short thuộc "Quần áo"
        CASE WHEN parent.name NOT LIKE '% %' THEN parent.name END,
        CASE p.gender WHEN 'MEN' THEN 'Nam' WHEN 'WOMEN' THEN 'Nữ'
          WHEN 'KIDS' THEN 'Trẻ em' ELSE 'Unisex' END,
        (SELECT string_agg(s.name, ' ' ORDER BY s.position, s.id)
          FROM product_sports ps JOIN sports s ON s.id = ps.sport_id
          WHERE ps.product_id = p.id)),
      '/(),|', '     ')))
    INTO NEW.search_text
    FROM products p
    JOIN categories cat ON cat.id = p.category_id
    LEFT JOIN categories parent ON parent.id = cat.parent_id
    WHERE p.id = NEW.product_id;
  RETURN NEW;
END $$;

-- Gắn hay gỡ môn: tính lại một lần cho cả câu lệnh, dù câu đó ghi nhiều môn
CREATE FUNCTION refresh_product_sports_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE colorways SET search_text = '' WHERE product_id IN (SELECT product_id FROM changed);
  RETURN NULL;
END $$;

CREATE TRIGGER product_sports_added_search_text
  AFTER INSERT ON "product_sports" REFERENCING NEW TABLE AS changed
  FOR EACH STATEMENT EXECUTE FUNCTION refresh_product_sports_search_text();

CREATE TRIGGER product_sports_removed_search_text
  AFTER DELETE ON "product_sports" REFERENCING OLD TABLE AS changed
  FOR EACH STATEMENT EXECUTE FUNCTION refresh_product_sports_search_text();

CREATE FUNCTION refresh_sport_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE colorways SET search_text = ''
    WHERE product_id IN (SELECT product_id FROM product_sports WHERE sport_id = NEW.id);
  RETURN NULL;
END $$;

CREATE TRIGGER sports_search_text
  AFTER UPDATE OF name ON "sports"
  FOR EACH ROW WHEN (OLD.name IS DISTINCT FROM NEW.name)
  EXECUTE FUNCTION refresh_sport_search_text();

UPDATE "colorways" SET search_text = '';

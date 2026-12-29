-- CAT-09: mọi thứ khách gõ để tìm một phối màu, đã bỏ dấu, gom vào một cột. Trigger thay vì cột
-- generated vì dữ liệu lấy từ ba bảng và unaccent không IMMUTABLE.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE "colorways" ADD COLUMN "search_text" TEXT NOT NULL DEFAULT '';

-- Mỗi từ đứng sau một khoảng trắng, nên so "từ đầu từ" là LIKE '% tu%'. Dấu gạch chéo, ngoặc,
-- phẩy thành khoảng trắng ("Đen/Trắng"); gạch nối giữ nguyên để tìm được mã style. Danh mục cha
-- một từ ("Giày") là từ thường; tên nhiều từ ("Quần áo") ghi thành "=quan|ao", chỉ khớp khi gõ cả
-- cụm, để "áo" không ra quần short.
CREATE FUNCTION set_colorway_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  SELECT ' ' || unaccent(lower(translate(
      concat_ws(' ', p.name, NEW.name, NEW.style_code, cat.name,
        CASE WHEN parent.name NOT LIKE '% %' THEN parent.name END,
        CASE p.gender WHEN 'MEN' THEN 'Nam' WHEN 'WOMEN' THEN 'Nữ'
          WHEN 'KIDS' THEN 'Trẻ em' ELSE 'Unisex' END),
      '/(),|', '     ')))
      || CASE WHEN parent.name LIKE '% %'
        THEN ' =' || unaccent(lower(replace(parent.name, ' ', '|'))) ELSE '' END
    INTO NEW.search_text
    FROM products p
    JOIN categories cat ON cat.id = p.category_id
    LEFT JOIN categories parent ON parent.id = cat.parent_id
    WHERE p.id = NEW.product_id;
  RETURN NEW;
END $$;

CREATE TRIGGER colorways_search_text
  BEFORE INSERT OR UPDATE OF name, style_code, product_id, search_text ON "colorways"
  FOR EACH ROW EXECUTE FUNCTION set_colorway_search_text();

-- Đổi tên mẫu hay danh mục thì ghi vào search_text để trigger trên tính lại
CREATE FUNCTION refresh_product_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE colorways SET search_text = '' WHERE product_id = NEW.id;
  RETURN NULL;
END $$;

CREATE TRIGGER products_search_text
  AFTER UPDATE OF name, category_id, gender ON "products"
  FOR EACH ROW
  WHEN ((OLD.name, OLD.category_id, OLD.gender) IS DISTINCT FROM (NEW.name, NEW.category_id, NEW.gender))
  EXECUTE FUNCTION refresh_product_search_text();

CREATE FUNCTION refresh_category_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE colorways c SET search_text = ''
    FROM products p
    JOIN categories cat ON cat.id = p.category_id
    WHERE c.product_id = p.id AND (cat.id = NEW.id OR cat.parent_id = NEW.id);
  RETURN NULL;
END $$;

CREATE TRIGGER categories_search_text
  AFTER UPDATE OF name, parent_id ON "categories"
  FOR EACH ROW
  WHEN ((OLD.name, OLD.parent_id) IS DISTINCT FROM (NEW.name, NEW.parent_id))
  EXECUTE FUNCTION refresh_category_search_text();

UPDATE "colorways" SET search_text = '';

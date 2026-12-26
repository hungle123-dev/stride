-- Tên và email đã bỏ dấu, để trang đơn hàng, khách hàng và nhật ký lọc ngay trong một câu SQL.
-- Trigger thay vì cột generated: unaccent không IMMUTABLE.
ALTER TABLE "users" ADD COLUMN "search_text" TEXT NOT NULL DEFAULT '';

CREATE FUNCTION set_user_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_text := unaccent(lower(NEW.full_name || E'\n' || NEW.email::text));
  RETURN NEW;
END $$;

CREATE TRIGGER users_search_text BEFORE INSERT OR UPDATE OF full_name, email ON "users"
  FOR EACH ROW EXECUTE FUNCTION set_user_search_text();

UPDATE "users" SET full_name = full_name;

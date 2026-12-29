-- ADM-21: tìm nhật ký theo tên hay mã, không phân biệt dấu. Trigger thay vì cột generated:
-- unaccent không IMMUTABLE.
ALTER TABLE "audit_logs" ADD COLUMN "search_text" TEXT NOT NULL DEFAULT '';

CREATE FUNCTION set_audit_search_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_text := unaccent(lower(NEW.target_label));
  RETURN NEW;
END $$;

CREATE TRIGGER audit_logs_search_text BEFORE INSERT ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION set_audit_search_text();

-- Điền dòng cũ: tạm tắt luật "chỉ thêm" trong đúng migration này, không đổi nội dung nào đã ghi
ALTER TABLE "audit_logs" DISABLE TRIGGER "audit_logs_no_update_delete";
UPDATE "audit_logs" SET search_text = unaccent(lower(target_label));
ALTER TABLE "audit_logs" ENABLE TRIGGER "audit_logs_no_update_delete";

## Story

Closes #<issue> — <ID story, ví dụ ORD-02>

## Vì sao

<!-- Vấn đề gì, vì sao giải quyết theo cách này. Có lựa chọn nào đã cân nhắc rồi bỏ? -->

## Thay đổi chính

-

## Kiểm chứng

<!-- Test nào chứng minh nó đúng? Đã chạy thử bằng tay luồng nào? Ảnh chụp nếu có giao diện. -->

- [ ] `pnpm typecheck && pnpm lint && pnpm test` xanh trên máy
- [ ] Đã chạy thử trên máy:

## Checklist

- [ ] Mỗi acceptance criteria có test, tên test ghi ID yêu cầu
- [ ] Tài liệu đã cập nhật (API / database / SRS / ADR) hoặc không cần
- [ ] [Checklist bảo mật](../docs/06-security.md#7-checklist-cho-mỗi-pr) nếu có endpoint, đầu vào hoặc quyền mới
- [ ] Theo [quy ước code](../docs/10-quy-uoc-code.md): tên theo tầng, dạng lỗi, giao diện dùng chung ở `components/ui/`, form
- [ ] Không có secret, `console.log`, code chết

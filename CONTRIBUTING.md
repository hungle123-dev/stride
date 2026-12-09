# Contributing

Quy trình làm việc của dự án (kể cả khi chỉ có một người). Căn cứ: bài [G1.03](../LearningSE/Lessons/gd1-cong-cu/03-branching-commit.md), [G1.10](../LearningSE/Lessons/gd1-cong-cu/10-code-review.md), [G5.06](../LearningSE/Lessons/gd5-kiem-thu/06-test-plan.md).

## 1. Từ story đến merge

```
Story trong backlog (docs/roadmap/BACKLOG.md, có ID SRS + AC)
  → nhánh feat/<ID>-<mô-tả-ngắn>
  → test trước (domain) → code → test tích hợp
  → ./mvnw verify (backend) và npm run lint && npm test (frontend) xanh ở máy
  → PR (template bên dưới) → CI xanh → tự review theo checklist → squash merge vào main
```

## 2. Nhánh: trunk-based
- `main` luôn build được và deploy được.
- Nhánh ngắn (≤ 2 ngày): `feat/CART-10-quantity-limit`, `fix/ORD-14-cancel-after-processing`, `docs/adr-0003`, `chore/upgrade-spring`.
- Tính năng chưa xong thì ẩn sau feature flag (từ M5), không giữ nhánh dài.

## 3. Commit: Conventional Commits
```
<type>(<module>): <mô tả, thể mệnh lệnh, tiếng Anh>

[body: vì sao, không phải cái gì]

Refs: CART-10, US-01
```
`type`: `feat`, `fix`, `refactor`, `test`, `docs`, `build`, `ci`, `perf`, `chore`. `module`: `catalog`, `ordering`… Thay đổi phá vỡ tương thích API thì thêm `!` và `BREAKING CHANGE:`.

Ví dụ: `feat(shopping): reject cart quantity above 5 per SKU`

## 4. Phiên bản: SemVer
`MAJOR.MINOR.PATCH`. Tag ở mỗi mốc: `v0.1.0` (M1), `v0.2.0` (M2)… `v1.0.0` khi xong MVP (M5).

## 5. Pull request template
```markdown
## Gì & vì sao
Refs: <ID SRS>, <US-xx>

## Cách kiểm chứng
- [ ] Test mới: <tên test>
- [ ] Chạy thử: <lệnh/curl>

## Checklist kiến trúc (CODE-STRUCTURE §11)
- [ ] Luật nghiệp vụ nằm trong domain, không nằm trong service/controller
- [ ] `domain` và `application` không import framework (Spring, JPA, Jackson, Lombok); Lombok chỉ xuất hiện ở `adapter`/`config`
- [ ] Port không lộ kiểu JPA/HTTP; use case không trả aggregate ra ngoài
- [ ] Chỉ dùng `<module>.api` của module khác, gọi từ `adapter.out.<module>`
- [ ] Mã lỗi mới nằm trong <Module>ErrorCode
- [ ] Migration mới (không sửa file migration đã chạy)
- [ ] Không thêm thứ SRS không đòi (hoặc có ADR)
- [ ] Frontend: code mới nằm trong `features/<tính năng>`, `app/` chỉ định tuyến, file kebab-case (FRONTEND-STRUCTURE)
```

## 6. Definition of Done
Một story là **Done** khi:
1. Mọi AC có test tự động, tên test chứa ID yêu cầu.
2. Build xanh: backend `./mvnw verify` (unit, integration, ArchUnit, Checkstyle, format); frontend lint + test; API đổi thì client TypeScript đã sinh lại.
3. API mới có trong OpenAPI, có ví dụ lỗi.
4. Tài liệu bị ảnh hưởng đã được cập nhật (SRS/Glossary/ADR/Domain model).
5. Đã merge vào `main` và CI xanh.
6. (Từ M6) Có log/metric cho luồng mới; (từ M7) đã kiểm tra quyền truy cập.

## 7. Dùng AI coding tool
Theo bài [G10.04](../LearningSE/Lessons/gd10-ky-nang-mem/04-ai-coding-tools.md): AI viết thì người vẫn phải review như code của người khác; luật domain và test cho luật phải tự hiểu được; không dán secret hay dữ liệu thật vào prompt.

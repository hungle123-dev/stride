# 2. OOP & thiết kế

> Lesson: G0.02 OOP · G0.03 Value object/entity · G3 Thiết kế · [← Bản đồ](README.md)

### 4 tính chất OOP, chỉ vào code thật  ·  ✅ M1, ⏳ M3–M4
| Tính chất | Ý | Trong STRIDE |
|---|---|---|
| Đóng gói | Ẩn trạng thái, chỉ cho đổi qua hành vi giữ luật | ⏳ M2 aggregate `Category`: constructor private, chỉ tạo qua `create`/`reconstitute`, field `final` |
| Trừu tượng | Phụ thuộc vào "cái gì", không vào "làm thế nào" | Port `CategoryTreeReadModel`: service không biết là JDBC |
| Kế thừa | Dùng tiết kiệm; ưu tiên composition | ⏳ M2 `AggregateRoot<I>` gom phần chung (sự kiện domain) |
| Đa hình | Cùng lời gọi, nhiều cách thực thi | ⏳ M3 `DiscountRule` (`PercentOff`, `AmountOff`); ⏳ M5 `PaymentGateway` (COD, VNPay) |

**Hay bị nói nhầm:**
- *Trừu tượng* **không phải** "đối tượng có nhiều cách thể hiện" (đó là đa hình). Trừu tượng = chỉ lộ ra **cái cần dùng**, giấu **cách làm** (interface, port).
- *Đa kế thừa* là một lớp có **nhiều lớp cha cùng lúc** (Java không cho với class, cho với interface). "C kế thừa B, B kế thừa A" là kế thừa **nhiều tầng**.
- Overload (cùng tên, khác tham số) là đa hình lúc **biên dịch**; override (lớp con ghi đè) là đa hình lúc **chạy** — cái thứ hai mới là trọng tâm của OOP.

**Hỏi tiếp:** *Composition hay inheritance?* → composition mặc định; kế thừa chỉ khi thật sự là quan hệ "là một" và lớp cha được thiết kế để kế thừa.

### Value object và entity khác nhau thế nào?  ·  ✅ M1
- **Value object**: không có danh tính, so sánh theo giá trị, bất biến (`Money`, `CategorySlug`).
- **Entity**: có danh tính sống qua thời gian, so sánh theo id (`Category`).
- Value object giúp loại bỏ "primitive obsession": không truyền `String` lung tung, mà truyền `CategorySlug` đã kiểm định dạng.

### SOLID, mỗi chữ một ví dụ  ·  ✅ M1, ⏳ M3
| | Ý | Trong STRIDE |
|---|---|---|
| S | Mỗi class một lý do để đổi | Controller chỉ dịch HTTP; service chỉ điều phối; luật nằm ở domain |
| O | Mở để mở rộng, đóng để sửa | ⏳ M3: thêm loại giảm giá = thêm class, không sửa code cũ |
| L | Lớp con thay được lớp cha | Mọi `ErrorCode` đều dùng được ở `ProblemDetailsHandler` |
| I | Interface nhỏ, đúng nhu cầu | Port ra nhỏ, đúng nhu cầu: `CategoryTreeReadModel` chỉ có một hàm `visibleTree()` |
| D | Phụ thuộc vào trừu tượng | Service phụ thuộc port; adapter implement port (dependency inversion của hexagonal) |

### DI là gì? Có cần Spring không?  ·  ✅ M1
- DI = đối tượng **nhận** phụ thuộc từ ngoài thay vì tự `new`. Dễ thay thế, dễ test.
- Không cần framework: constructor injection là đủ. Spring chỉ là "người nối dây".
- **Trong STRIDE:** [CategoryQueryService.java](../../backend/src/main/java/com/stride/catalog/application/service/CategoryQueryService.java) là Java thuần; [CatalogConfig.java](../../backend/src/main/java/com/stride/catalog/config/CatalogConfig.java) nối bằng `@Bean`. Nhờ vậy test domain/application không cần Spring context.
- **Hỏi tiếp:** *Vì sao constructor injection hơn field injection?* → field `final`, không thể quên phụ thuộc, test bằng `new` được, lộ ra class có quá nhiều phụ thuộc.

### Hexagonal / Clean Architecture  ·  ✅ M1
- Lõi (domain + application) không phụ thuộc framework; thế giới ngoài cắm vào qua **port** (interface) và **adapter**.
- Lợi ích: đổi DB/HTTP/hàng đợi chỉ đổi adapter; test lõi nhanh.
- Cái giá: nhiều file hơn → **không** áp cho module CRUD ([CODE-STRUCTURE §12](../architecture/CODE-STRUCTURE.md)).
- Ép bằng máy, không bằng lời hứa: ArchUnit, Spring Modulith, Checkstyle (cấm Lombok ở lõi).

### CQRS  ·  ✅ M1, ⏳ M2
- Tách đường ghi (qua aggregate, giữ luật) và đường đọc (SQL trả thẳng DTO, tối ưu cho hiển thị).
- **Trong STRIDE:** menu đọc qua `CategoryTreeReadModel`; luật cây chỉ chạy khi ghi → dữ liệu xấu không làm hỏng trang của khách (câu chuyện S3).

### Design pattern đã/sẽ dùng  ·  ✅ M1, ⏳ M3–M5
| Pattern | Ở đâu |
|---|---|
| Factory method | `Category.create` / `reconstitute`, `InvalidCategoryTreeException.cycle()` |
| Adapter | `CategoryTreeJdbcReadModel` · ⏳ M5 `VnpayGateway` |
| Template method | `OncePerRequestFilter`, `ResponseEntityExceptionHandler` (override các bước) |
| Chain of responsibility | Filter chain của Servlet (`RequestIdFilter`) |
| Strategy | ⏳ M3 `DiscountRule` |
| State | ⏳ M4 `OrderStatus.transitionTo` |
| Observer | ⏳ M5–M6 domain/integration event |

### DDD: aggregate, bounded context  ·  ✅ M1, ⏳ M2
- **Aggregate**: cụm đối tượng có ranh giới nhất quán, chỉ sửa qua root, một transaction sửa một aggregate.
- **Bounded context**: một mô hình, một ngôn ngữ; STRIDE có `catalog`, `inventory`, `ordering`… mỗi cái là một module Spring Modulith.
- Xem [DOMAIN-MODEL.md](../architecture/DOMAIN-MODEL.md).

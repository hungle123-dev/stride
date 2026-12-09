# 3. Concurrency

> Lesson: G0.14 Hệ điều hành · G0.15 Concurrency · [← Bản đồ](README.md)

### Race condition là gì? Ví dụ thật?  ·  ⏳ M4
**Ý trả lời**
- Kết quả phụ thuộc vào thứ tự xen kẽ của nhiều luồng. Kiểu kinh điển: **đọc → kiểm → ghi** (check-then-act).
- Ví dụ: 2 người cùng mua đôi cuối. Cả hai đọc `còn 1`, cả hai kiểm `1 >= 1`, cả hai ghi `0` → bán 2 đôi (**lost update**).
- Khóa trong JVM (`synchronized`) **không** cứu được khi chạy nhiều instance: phải khóa ở nơi giữ sự thật (database).

**Trong STRIDE:** ⏳ M4 test 100 luồng (`ExecutorService` + `CountDownLatch` cho cùng xuất phát) đặt 1 SKU còn 10 → đúng 10 đơn thành công, 0 bán vượt. Xem [04-database](04-database.md).

### `synchronized`, `ReentrantLock`, `volatile`, `Atomic*`  ·  📖
| Công cụ | Dùng khi |
|---|---|
| `volatile` | Một luồng ghi, nhiều luồng đọc một cờ; đảm bảo **nhìn thấy**, không đảm bảo nguyên tử (`count++` vẫn sai) |
| `AtomicLong`, `LongAdder` | Bộ đếm; CAS không khóa. `LongAdder` tốt hơn khi tranh chấp cao |
| `synchronized` | Đoạn găng đơn giản; tự nhả khi ném exception |
| `ReentrantLock` | Cần `tryLock` có timeout, nhiều `Condition`, công bằng |

**Hỏi tiếp:** *happens-before là gì?* → luật của Java Memory Model: ghi trước khi nhả khóa/ghi `volatile` thì luồng lấy khóa/đọc `volatile` sau đó chắc chắn thấy.

### `ConcurrentHashMap` khác `HashMap` + `synchronized` thế nào?  ·  📖
- Java 8+: khóa theo từng bucket (CAS khi bucket rỗng, `synchronized` trên phần tử đầu bucket), đọc gần như không khóa.
- `Collections.synchronizedMap` khóa cả map → nghẽn.
- Thao tác ghép (`if (!map.containsKey(k)) map.put(k, v)`) vẫn sai nếu không dùng `putIfAbsent`/`computeIfAbsent`.

### Virtual thread  ·  ✅ M1
**Ý trả lời**
- Java 21: luồng nhẹ do JVM quản lý, gắn lên ít luồng hệ điều hành (carrier). Khi chờ I/O, virtual thread nhả carrier.
- Hợp với ứng dụng **chờ I/O** (gọi DB, HTTP); không làm CPU-bound nhanh hơn.
- Không cần pool virtual thread; giới hạn tài nguyên bằng `Semaphore` hoặc pool kết nối DB.
- Java 24 (JEP 491) đã bỏ hiện tượng `synchronized` "ghim" (pin) carrier.

**Trong STRIDE:** `spring.threads.virtual.enabled: true` trong `application.yaml`: mỗi request một virtual thread. Nút cổ chai thật là pool kết nối Hikari, không phải số luồng.

### `ThreadLocal` và rò rỉ dữ liệu giữa request  ·  ✅ M1
**Ý trả lời**
- `ThreadLocal` giữ giá trị riêng cho từng luồng. Với pool luồng, luồng được **tái sử dụng** → quên `remove()` thì request sau thấy dữ liệu của request trước (rò rỉ, thậm chí lộ dữ liệu người khác).
- Luôn `remove()` trong `finally`.
- Với virtual thread: mỗi virtual thread có `ThreadLocal` riêng, hàng triệu luồng thì tốn bộ nhớ; Java 25 có `ScopedValue` (bất biến, tự hết phạm vi).

**Trong STRIDE:** [RequestIdFilter.java](../../backend/src/main/java/com/stride/platform/web/RequestIdFilter.java): MDC của SLF4J chính là `ThreadLocal`; `MDC.remove` nằm trong `finally`.

### Deadlock: điều kiện và cách tránh  ·  ⏳ M4
- 4 điều kiện Coffman: loại trừ lẫn nhau, giữ và chờ, không cưỡng đoạt, **chờ vòng tròn**.
- Cách tránh thực tế: **khóa theo thứ tự cố định** (phá chờ vòng tròn), timeout, giữ khóa ngắn.
- **Trong STRIDE:** ⏳ M4 giữ nhiều SKU trong một đơn thì sắp xếp SKU trước khi UPDATE ([ADR-0004](../architecture/adr/0004-inventory-atomic-conditional-update.md)); có test cố ý đảo thứ tự để thấy PostgreSQL báo `deadlock detected`.

### `CompletableFuture` và gọi song song  ·  ⏳ M2, M5
- Ghép nhiều lời gọi độc lập: `supplyAsync` → `thenCombine` / `allOf`; luôn có timeout (`orTimeout`).
- **Trong STRIDE:** ⏳ trang chi tiết sản phẩm lấy song song giá, tồn kho, review.

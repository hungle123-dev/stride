# 1. Java core

> Lesson: G0.01 Java hiện đại · G0.07 Hash map/set · G0.04 Big-O · [← Bản đồ](README.md)

### Vì sao tiền dùng `long` mà không dùng `double`?  ·  ⏳ M2
**Ý trả lời**
- `double` là số nhị phân dấu phẩy động: `0.1 + 0.2 != 0.3`. Cộng dồn nhiều dòng tiền sẽ lệch.
- VND không có phần lẻ, nên lưu số nguyên đồng bằng `long` (tối đa ~9,2 × 10¹⁸) là chính xác và nhanh.
- Tiền có phần lẻ (USD) thì dùng `BigDecimal` với `RoundingMode` rõ ràng, hoặc `long` theo đơn vị cent.
- Phép tính dùng `Math.addExact`/`multiplyExact`: tràn số thì ném `ArithmeticException` thay vì âm thầm thành số âm.

**Trong STRIDE:** ⏳ M2 value object `Money` (VND, `long`) khi sản phẩm có giá: không cho âm, làm tròn xuống 1.000₫ khi giảm giá (BR-14), test tràn số. Quyết định đã ghi ở [ADR-0007](../architecture/adr/0007-money-as-long-vnd.md).
**Hỏi tiếp:** *Vì sao không dùng `new BigDecimal(0.1)`?* → nó giữ nguyên sai số của `double`; dùng `BigDecimal.valueOf(0.1)` hoặc `new BigDecimal("0.1")`.

### Record là gì? Có thật sự immutable không?  ·  ✅ M1
**Ý trả lời**
- Record (Java 16) là class dữ liệu: field `private final`, tự sinh constructor, accessor, `equals`, `hashCode`, `toString`.
- Chỉ **bất biến nông** (shallow): field là `List` thì list bên trong vẫn sửa được.
- Kiểm tra dữ liệu trong **compact constructor**; sao chép phòng thủ bằng `List.copyOf`.
- Phù hợp cho value object, DTO, command, event.

**Trong STRIDE:** [CategoryNodeResult.java](../../backend/src/main/java/com/stride/catalog/application/port/in/result/CategoryNodeResult.java) dùng `List.copyOf(children)`; ⏳ M2 value object (`CategorySlug`…) kiểm định dạng trong compact constructor.
**Hỏi tiếp:** *Record có kế thừa được không?* → không (ngầm `final`, đã extends `Record`), nhưng implement interface được.

### Hợp đồng `equals` / `hashCode`  ·  ⏳ M2
**Ý trả lời**
- Hai object `equals` thì **bắt buộc** cùng `hashCode`. Ngược lại không cần.
- Sửa `equals` mà quên `hashCode` → `HashMap`/`HashSet` tìm không thấy phần tử.
- Không dùng field có thể thay đổi trong `hashCode` của object đang nằm trong `HashSet`.
- Value object so sánh theo giá trị (record làm sẵn); entity so sánh theo **id**.

**Trong STRIDE:** ⏳ M2 id và value object là record nên dùng được làm key của `Map`/`Set` (ví dụ phát hiện slug trùng khi admin sửa cây danh mục).

### `HashMap` hoạt động bên trong thế nào?  ·  📖 (dùng ở M1)
**Ý trả lời**
- Mảng các bucket. Chỉ số = `(n - 1) & hash`, trong đó `hash = h ^ (h >>> 16)` để trộn bit cao xuống.
- Trùng bucket → danh sách liên kết; bucket có ≥ 8 phần tử (và bảng ≥ 64) → chuyển thành cây đỏ đen, tìm O(log n) thay vì O(n).
- Load factor 0,75: vượt ngưỡng thì tăng gấp đôi và chia lại (rehash).
- Không an toàn đa luồng → dùng `ConcurrentHashMap`.
- Trung bình `get`/`put` O(1).

**Trong STRIDE:** [CategoryTreeJdbcReadModel.java](../../backend/src/main/java/com/stride/catalog/adapter/out/persistence/CategoryTreeJdbcReadModel.java) ghép cây bằng `Map<UUID, List<Row>>`: một lượt duyệt O(n) thay vì tìm con bằng vòng lặp lồng O(n²).

### Checked và unchecked exception  ·  ✅ M1
**Ý trả lời**
- Checked (`IOException`) bắt buộc khai báo hoặc bắt; unchecked (`RuntimeException`) thì không.
- Lỗi nghiệp vụ thường là unchecked để không làm bẩn chữ ký mọi tầng; xử lý tập trung ở một chỗ.
- Phân biệt **lỗi người dùng gây ra** (vi phạm luật nghiệp vụ → 4xx) và **lỗi lập trình** (`IllegalArgumentException`, `IllegalStateException` → 500).
- Không nuốt exception; log một lần ở nơi xử lý cuối.

**Trong STRIDE:** [ProblemDetailsHandler.java](../../backend/src/main/java/com/stride/platform/web/ProblemDetailsHandler.java) đổi lỗi thành HTTP ở **một** chỗ duy nhất (M1: lỗi của framework và lỗi bất ngờ); ⏳ M2 `DomainException` mang `ErrorCode` ổn định cho lỗi nghiệp vụ.

### Generics, `? extends` và `? super`  ·  ✅ M1
**Ý trả lời**
- PECS: *Producer Extends, Consumer Super*. Đọc ra thì `? extends T`, ghi vào thì `? super T`.
- Type erasure: kiểu generic bị xóa khi chạy, nên không `new T()` hay `instanceof List<String>` được.

**Trong STRIDE:** `ApiResponse<T>`; ⏳ M2 `AggregateRoot<I>`.

### `sealed`, pattern matching, `switch` biểu thức  ·  ✅ M1, ⏳ M3
**Ý trả lời**
- `sealed interface` giới hạn các lớp con được phép; `switch` trên nó được compiler kiểm **đủ mọi trường hợp** (không cần `default`).
- Thêm một lớp con mới → mọi `switch` chưa xử lý sẽ lỗi biên dịch: an toàn khi mở rộng.

**Trong STRIDE:** `switch` trên enum `ErrorCategory` trong `ProblemDetailsHandler.statusOf` (M1); `sealed interface DiscountRule` (M3).

### Big-O của các thao tác hay dùng  ·  📖
| Cấu trúc | Truy cập | Tìm | Thêm/xóa |
|---|---|---|---|
| `ArrayList` | O(1) | O(n) | cuối O(1) khấu hao, giữa O(n) |
| `LinkedList` | O(n) | O(n) | đầu/cuối O(1) |
| `HashMap` | — | O(1) trung bình | O(1) |
| `TreeMap` | — | O(log n) | O(log n), có thứ tự |
| `PriorityQueue` | đỉnh O(1) | O(n) | O(log n) |

### Bộ nhớ JVM: heap, stack, metaspace; `OutOfMemoryError` hay `StackOverflowError`?  ·  📖
**Ý trả lời**
- **Heap**: chứa object; chia thế hệ trẻ (Eden, Survivor) và già (Old). Đa số object chết trẻ nên GC thế hệ trẻ rẻ.
- **Stack**: mỗi luồng một stack, chứa frame của lời gọi hàm và biến cục bộ.
- **Metaspace**: metadata của class (ngoài heap).
- Nạp quá nhiều dữ liệu vào `Map`/`List` → **`OutOfMemoryError: Java heap space`**, *không phải* `StackOverflowError`. `StackOverflowError` là do đệ quy quá sâu.
- GC: G1 mặc định (cân bằng thông lượng và độ trễ); ZGC cho độ trễ rất thấp với heap lớn.
- Phòng: phân trang, xử lý theo lô, stream thay vì nạp hết; giới hạn `-Xmx`/`MaxRAMPercentage` trong container; lấy heap dump khi OOM (`-XX:+HeapDumpOnOutOfMemoryError`) để phân tích thay vì chỉ khởi động lại.

**Trong STRIDE:** [Dockerfile](../../backend/Dockerfile) đặt `-XX:MaxRAMPercentage=75` để JVM tôn trọng giới hạn RAM của container. Ghép cây danh mục dùng đệ quy, nhưng sâu tối đa 4 cấp nên không có nguy cơ tràn stack.

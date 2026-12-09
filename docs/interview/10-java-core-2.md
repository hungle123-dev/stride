# 10. Java core (phần 2)

> Các câu "nhanh" hay dùng để lọc ở vòng đầu. Phần 1: [01-java-core](01-java-core.md).
> Lesson: G0.01 Java hiện đại · G0.05–G0.09 Cấu trúc dữ liệu · [← Bản đồ](README.md)

## 1. String

### Vì sao `String` là immutable?  ·  📖
- **String pool** dùng chung được: nhiều biến trỏ tới một literal mà không sợ bị sửa.
- **`hashCode` được cache** → làm key `HashMap` rất nhanh và an toàn (key không đổi sau khi đã bỏ vào map).
- **An toàn**: tên file, URL, tham số SQL đã kiểm tra thì không bị đổi sau đó.
- **Thread-safe** không cần khóa.
- Hệ quả: nối chuỗi trong vòng lặp tạo nhiều object → dùng `StringBuilder` (không thread-safe; `StringBuffer` thì có, nhưng hiếm khi cần).

### `==` và `equals`; string pool  ·  📖
```java
String a = "stride";
String b = "stride";
String c = new String("stride");
a == b;        // true  — cùng một object trong pool
a == c;        // false — c là object mới trên heap
a.equals(c);   // true  — so nội dung
c.intern() == a; // true
```
**Quy tắc:** so sánh nội dung luôn dùng `equals`. `==` chỉ so tham chiếu.

### Bẫy cache của `Integer`  ·  📖
```java
Integer x = 127, y = 127;  x == y;   // true  (cache -128..127)
Integer p = 128, q = 128;  p == q;   // false (hai object khác nhau)
```
Autoboxing dùng `Integer.valueOf`, có cache cho số nhỏ. So sánh wrapper luôn dùng `equals` (hoặc dùng kiểu nguyên thủy). Unboxing `null` → `NullPointerException`.

## 2. Ngôn ngữ

| Câu hỏi | Ý trả lời |
|---|---|
| Java truyền tham trị hay tham chiếu? | **Luôn tham trị.** Với object, giá trị được sao chép là *tham chiếu*: sửa field qua tham số thì bên ngoài thấy; gán tham số sang object khác thì bên ngoài không thấy |
| `final`, `finally`, `finalize` | Không gán lại / không override / không kế thừa · khối luôn chạy sau `try` · cơ chế dọn dẹp cũ, **deprecated**, dùng try-with-resources hoặc `Cleaner` |
| Abstract class và interface | Interface: nhiều interface cho một class, có `default`/`static`/`private` method, không có trạng thái · Abstract class: có field, constructor, chỉ kế thừa một. Ưu tiên interface cho "hợp đồng" |
| `static` | Thuộc về class, không thuộc object. `static` nested class không giữ tham chiếu tới object ngoài; inner class thì có (dễ rò bộ nhớ) |
| try-with-resources | Tự gọi `close()` cho `AutoCloseable`, kể cả khi ném exception; exception lúc đóng được gắn vào làm *suppressed* |
| `var` | Suy luận kiểu lúc biên dịch, vẫn là kiểu tĩnh; chỉ cho biến cục bộ |
| Text block | Chuỗi nhiều dòng `"""…"""`. **Trong STRIDE:** câu SQL trong [CategoryTreeJdbcReadModel.java](../../backend/src/main/java/com/stride/catalog/adapter/out/persistence/CategoryTreeJdbcReadModel.java) |

### Enum  ·  ✅ M1
- Enum là class: có field, constructor, method, implement interface; mỗi hằng là một singleton.
- **Trong STRIDE:** ⏳ M2 `enum implements ErrorCode` cho mã lỗi của từng module; `switch` trên enum `ErrorCategory` không có `default` để compiler kiểm đủ trường hợp.
- Enum là cách làm singleton an toàn nhất (chống reflection, chống serialization tạo bản thứ hai).

### Object bất biến và thread-safe  ·  ✅ M1
- ⏳ M2 `CategorySlug` giữ `Pattern` ở field `static final`: `Pattern` bất biến nên dùng chung giữa các luồng an toàn, và chỉ biên dịch regex một lần. Ngược lại `Matcher` **không** thread-safe → tạo mới mỗi lần (`FORMAT.matcher(value)`).

## 3. Lambda, Stream, Optional

### Stream hoạt động thế nào?  ·  ✅ M1
- **Lười**: các bước trung gian (`filter`, `map`) không chạy cho tới khi có bước kết thúc (`toList`, `collect`, `count`).
- Mỗi stream **chỉ dùng một lần**.
- `Stream.toList()` (Java 16) trả list **không sửa được**; `Collectors.toList()` không cam kết điều đó.
- Không gây side effect trong `map`/`filter`.
- `parallelStream` dùng ForkJoinPool chung: chỉ có lợi cho việc CPU nặng trên dữ liệu lớn; **không** dùng cho gọi DB/HTTP (chặn pool chung của cả ứng dụng).

**Trong STRIDE:** [CategoryTreeJdbcReadModel.java](../../backend/src/main/java/com/stride/catalog/adapter/out/persistence/CategoryTreeJdbcReadModel.java) dùng `stream().map(...).toList()` để ghép cây bất biến.

### Lambda và biến "effectively final"  ·  📖
Lambda chỉ đọc được biến cục bộ không bị gán lại (vì lambda có thể chạy sau, ở luồng khác; Java sao chép giá trị chứ không chia sẻ biến). Functional interface: một method trừu tượng (`Function`, `Supplier`, `Consumer`, `Predicate`).

### Dùng `Optional` đúng cách  ·  ✅ M1
- Dùng làm **kiểu trả về** khi "có thể không có". Không dùng làm field, tham số, hay trong collection.
- `orElse(x)` luôn tính `x` kể cả khi có giá trị; `orElseGet(() -> x)` chỉ tính khi cần → dùng khi `x` tốn kém.
- Không gọi `get()` khi chưa kiểm; dùng `map`, `ifPresentOrElse`, `orElseThrow`.

**Trong STRIDE:** ⏳ M2 aggregate `Category` lưu `parentId` là field có thể `null` (vì `Optional` không nên làm field), nhưng accessor `parentId()` trả `Optional<CategoryId>`.

## 4. Collections

| Câu hỏi | Ý trả lời |
|---|---|
| `ArrayList` và `LinkedList` | Thực tế gần như luôn chọn `ArrayList`: truy cập O(1), bộ nhớ liền mạch thân thiện cache CPU. `LinkedList` chỉ thắng khi thêm/xóa ở đầu (dùng `ArrayDeque` còn tốt hơn) |
| `HashMap`, `LinkedHashMap`, `TreeMap` | Không thứ tự O(1) · giữ thứ tự chèn (hoặc thứ tự truy cập) · sắp theo khóa, O(log n), cây đỏ đen |
| Cache LRU đơn giản | `LinkedHashMap` với `accessOrder = true` + override `removeEldestEntry` |
| `ConcurrentModificationException` | Sửa collection trong lúc duyệt bằng for-each (iterator fail-fast). Dùng `removeIf` hoặc `Iterator.remove` |
| `List.of`, `Collections.unmodifiableList`, `List.copyOf` | Bất biến thật, cấm `null` · chỉ là *view* chỉ đọc, list gốc đổi thì nó đổi theo · bản sao bất biến. **Trong STRIDE:** `List.copyOf` ở `CategoryNodeResult` và các record kết quả |
| `Comparable` và `Comparator` | Thứ tự tự nhiên trong class (`compareTo`) · thứ tự bên ngoài, ghép được. **Trong STRIDE:** ⏳ M2 `Money implements Comparable`; cây danh mục dùng `Comparator.comparingInt(Category::sortOrder).thenComparing(Category::name)` |
| `hashCode` trùng nhau thì sao? | Vẫn đúng (cùng bucket, so bằng `equals`), chỉ chậm hơn. Sai là khi `equals` bằng mà `hashCode` khác ([01](01-java-core.md)) |

## 5. JVM chạy code thế nào  ·  📖
- `javac` biên dịch ra **bytecode**; JVM thông dịch rồi **JIT** biên dịch các đoạn chạy nhiều ra mã máy (vì vậy ứng dụng Java "nóng máy" mới nhanh; benchmark phải có warm-up).
- **Class loader** theo mô hình ủy quyền cha: Bootstrap (lõi JDK) → Platform → Application. Class được nạp khi dùng lần đầu.
- Bộ nhớ và GC: xem [01-java-core](01-java-core.md).

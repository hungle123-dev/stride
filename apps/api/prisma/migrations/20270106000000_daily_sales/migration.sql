-- INF-59: doanh số ngày đã qua. Worker dựng từ đơn ở lần chạy đầu, nên migration để bảng trống
CREATE TABLE "daily_sales" (
  "day" DATE PRIMARY KEY,
  "revenue" BIGINT NOT NULL,
  "orders" INTEGER NOT NULL
);

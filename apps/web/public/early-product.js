// PERF-07: trang chi tiết gọi API sản phẩm ngay khi HTML về, song song với lúc tải JS chính, rồi tải
// trước ảnh chính (phần tử LCP) khi có dữ liệu. Không có file này, ảnh phải chờ tải và chạy hết JS,
// gọi API, render xong mới bắt đầu tải. JS chính lấy lại response qua `window.strideEarly`
// (shared/api-client.ts), nên API chỉ bị gọi một lần. File riêng vì CSP chặn script inline.
// Lỗi ở đây không làm hỏng trang: JS chính không thấy response thì tự gọi API như thường.
;(function () {
  var match = location.pathname.match(/^\/san-pham\/([^/]+)\/?$/)
  if (!match || typeof fetch !== 'function') return
  var path = '/api/v1/products/' + match[1]
  var response = fetch(path, { headers: { Accept: 'application/json' } })
  window.strideEarly = { path: path, response: response }

  response
    .then(function (res) {
      return res.ok ? res.clone().json() : null
    })
    .then(function (product) {
      if (!product) return
      // Cùng cách chọn phối màu với trang: `mau` lạ hoặc thiếu thì lấy phối màu đầu tiên
      var code = new URLSearchParams(location.search).get('mau')
      var colorway =
        product.colorways.find(function (c) {
          return c.styleCode === code
        }) || product.colorways[0]
      var image = colorway && colorway.images[0]
      if (!image) return
      var link = document.createElement('link')
      link.rel = 'preload'
      link.as = 'image'
      link.href = image.url
      link.fetchPriority = 'high'
      document.head.appendChild(link)
    })
    .catch(function () {})
})()

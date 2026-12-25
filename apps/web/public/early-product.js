// PERF-07: trang danh sách và chi tiết gọi API ngay khi HTML về, song song với lúc tải JS chính, rồi
// tải trước ảnh đầu (phần tử LCP) khi có dữ liệu. Không có file này, ảnh phải chờ tải và chạy hết JS,
// gọi API, render xong mới bắt đầu tải. JS chính lấy lại response qua `window.strideEarly`
// (lib/api-client.ts), nên API chỉ bị gọi một lần. File riêng vì CSP chặn script inline.
// Lỗi ở đây không làm hỏng trang: JS chính không thấy response thì tự gọi API như thường.
;(function () {
  function preload(attributes) {
    var link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'image'
    link.fetchPriority = 'high'
    Object.assign(link, attributes)
    document.head.appendChild(link)
  }

  // Trang chủ: phần tử LCP là banner. Khớp `Hero` ở home-page.tsx
  if (location.pathname === '/') {
    preload({
      imageSrcset: '/campaign/trail-768.webp 768w, /campaign/trail-1280.webp 1280w',
      imageSizes: '100vw',
    })
    return
  }
  if (typeof fetch !== 'function') return

  // Phải ra đúng URL mà JS chính sẽ gọi. Khớp `apiQuery` ở listing-params.ts
  function listPath() {
    var keys = 'gender category sport size color minPrice maxPrice onSale q sort page'.split(' ')
    var params = new URLSearchParams(location.search)
    var query = new URLSearchParams()
    keys.forEach(function (key) {
      params.getAll(key).forEach(function (value) {
        if (value !== '') query.append(key, value)
      })
    })
    var text = query.toString()
    return '/api/v1/products?group=product' + (text ? '&' + text : '')
  }

  function firstCardImage(list) {
    return list.data[0] && list.data[0].image
  }

  // Cùng cách chọn phối màu với trang: `mau` lạ hoặc thiếu thì lấy phối màu đầu tiên
  function detailImage(product) {
    var code = new URLSearchParams(location.search).get('mau')
    var colorway =
      product.colorways.find(function (c) {
        return c.styleCode === code
      }) || product.colorways[0]
    return colorway && colorway.images[0]
  }

  var detail = location.pathname.match(/^\/san-pham\/([^/]+)\/?$/)
  var isList = /^\/san-pham\/?$/.test(location.pathname)
  if (!detail && !isList) return
  var path = detail ? '/api/v1/products/' + detail[1] : listPath()
  var response = fetch(path, { headers: { Accept: 'application/json' } })
  window.strideEarly = { path: path, response: response }

  response
    .then(function (res) {
      return res.ok ? res.clone().json() : null
    })
    .then(function (body) {
      if (!body) return
      var image = detail ? detailImage(body) : firstCardImage(body)
      if (image) preload({ href: image.url })
    })
    .catch(function () {})
})()

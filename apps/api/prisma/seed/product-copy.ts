/** Lời giới thiệu một mẫu hàng. Mẫu nam và nữ cùng tên thì dùng chung. */
export interface ProductCopy {
  /** Món này là gì, điểm đáng chú ý, kể cả điểm yếu */
  about: string
  /** Hợp với ai, dùng lúc nào */
  goodFor: string
  material: string
}

/**
 * Nguồn chữ cho tìm kiếm theo nghĩa (SRCH-01), nên viết như nói với khách, không nhồi từ khoá theo
 * bộ câu kiểm tra: làm vậy thì điểm đo đẹp mà không nói lên gì.
 */
export const PRODUCT_COPY: Readonly<Record<string, ProductCopy>> = {
  'Stride Pace Runner 2': {
    about:
      'Giày chạy hằng ngày, đệm vừa phải, bước chân ổn định. Đế ngoài có rãnh bám đường nhựa khô và ẩm. Thân lưới thoáng nên nước vẫn thấm vào.',
    goodFor:
      'Người mới tập chạy và người chạy đều 3–10 km mỗi buổi trên đường phố, công viên hay máy chạy.',
    material: 'Thân lưới dệt, đế giữa bọt EVA, đế ngoài cao su.',
  },
  'Stride AirFlow': {
    about:
      'Đôi giày chạy êm nhất của Stride: đệm dày, mũi cong giúp lăn bước nhẹ. Đế cao nên không hợp đổi hướng gấp.',
    goodFor:
      'Chạy dài từ 10 km, luyện nửa marathon và marathon, hoặc người phải đứng, đi bộ cả ngày.',
    material: 'Thân lưới một lớp siêu thoáng, đế giữa bọt PEBA, đế ngoài cao su mỏng.',
  },
  'Stride Trail Grip': {
    about:
      'Giày chạy địa hình với gai đế sâu 5 mm và mũi giày bọc cứng chống va đá. Màng chống nước giữ chân khô khi trời mưa; đi trời nóng sẽ bí hơn giày lưới.',
    goodFor: 'Chạy đường mòn, leo núi, đi bộ đường dài, đường đất trơn và ngày mưa.',
    material: 'Thân vải ripstop có màng chống nước, đế giữa bọt EVA, đế ngoài cao su gai.',
  },
  'Stride Kids Runner': {
    about: 'Giày nhẹ cho bé, quai dán để tự mang không cần buộc dây. Đế mềm, gập theo bàn chân.',
    goodFor: 'Đi học, giờ thể dục, chạy nhảy ngoài sân.',
    material: 'Thân lưới, quai dán, đế bọt EVA liền khối, mũi bọc cao su.',
  },
  'Stride Court Classic': {
    about:
      'Dáng giày quần vợt cổ điển, cổ thấp, ít chi tiết nên dễ phối đồ. Lau sạch bằng khăn ẩm.',
    goodFor:
      'Đi học, đi làm, đi chơi; mặc với quần jean, quần âu hay váy. Không dành để chơi thể thao.',
    material: 'Thân da tổng hợp, lót vải, đế cao su.',
  },
  'Stride Retro 86': {
    about:
      'Lấy dáng giày chạy những năm 80: nhiều mảng phối, đế hơi dày giúp tôn dáng. Êm khi đi bộ.',
    goodFor: 'Dạo phố, cà phê cuối tuần, người thích phong cách hoài cổ.',
    material: 'Thân da lộn phối nylon, đế giữa bọt EVA, đế ngoài cao su.',
  },
  'Stride Slip Easy': {
    about: 'Giày lười không dây, xỏ chân là đi. Gót gập được, nhẹ và dễ cất vào vali.',
    goodFor: 'Đi chợ, đi máy bay, mang trong văn phòng, người ngại cúi buộc dây.',
    material: 'Thân vải dệt co giãn, lót êm tháo rời được, đế bọt EVA.',
  },
  'Stride Kids Court': {
    about: 'Giày thường ngày cho bé, dáng gọn, dây chun kèm quai dán. Vết bẩn lau là sạch.',
    goodFor: 'Đi học, đi chơi, mặc cùng đồng phục.',
    material: 'Thân da tổng hợp, lót vải, đế cao su chống trượt.',
  },
  'Stride Striker FG': {
    about:
      'Giày đá bóng đinh liền đúc, bám tốt khi bứt tốc và xoay người. Không dùng trên sân cỏ nhân tạo hay nền cứng vì đinh nhanh mòn.',
    goodFor: 'Đá sân 11 người, sân cỏ tự nhiên khô.',
    material: 'Thân sợi tổng hợp mỏng có vân giữ bóng, đế nhựa TPU đúc đinh.',
  },
  'Stride Striker TF': {
    about: 'Giày đá bóng đinh thấp, nhiều đinh cao su nhỏ nên đứng vững và đỡ đau chân.',
    goodFor: 'Đá phủi, sân 5 và sân 7 người, sân cỏ nhân tạo.',
    material: 'Thân da tổng hợp mềm, đế giữa bọt EVA, đế ngoài cao su đinh dăm.',
  },
  'Stride Striker Kids': {
    about: 'Giày đá bóng cho bé, đinh cao su thấp, cổ ôm vừa chân và dễ mang.',
    goodFor: 'Bé mới học đá bóng, lớp bóng đá ở trường, sân cỏ nhân tạo.',
    material: 'Thân da tổng hợp mềm, đế cao su đinh dăm.',
  },
  'Stride Hoop Court': {
    about:
      'Giày bóng rổ có đệm dày ở gót để tiếp đất êm, hai bên đế mở rộng giúp đứng vững khi đổi hướng.',
    goodFor: 'Người chơi bật nhảy nhiều, sân trong nhà và sân xi măng.',
    material: 'Thân vải dệt gia cố, đế giữa bọt đàn hồi, đế ngoài cao su vân xương cá.',
  },
  'Stride Hoop Low': {
    about: 'Giày bóng rổ cổ thấp, nhẹ, cổ chân xoay thoải mái. Đệm mỏng hơn Hoop Court.',
    goodFor: 'Hậu vệ chơi nhanh, chơi bóng rổ cuối tuần, mang dạo phố cũng hợp.',
    material: 'Thân lưới phối da tổng hợp, đế giữa bọt EVA, đế ngoài cao su.',
  },
  'Stride Train X': {
    about:
      'Giày tập có gót phẳng và cứng để đứng vững khi nâng tạ, phần mũi mềm để bật nhảy. Không đủ êm để chạy xa.',
    goodFor: 'Squat, deadlift, HIIT, lớp tập nhóm ở phòng gym.',
    material: 'Thân lưới bọc TPU chống mài, đế giữa bọt EVA hai độ cứng, đế ngoài cao su.',
  },
  'Stride Court Ace': {
    about: 'Giày quần vợt, thành đế cao giữ chân khi trượt ngang, mũi bọc dày lâu mòn.',
    goodFor: 'Đánh tennis trên sân cứng; chơi pickleball cũng được.',
    material: 'Thân da tổng hợp phối lưới, khung giữ gót TPU, đế ngoài cao su chống mài.',
  },
  'Áo thun Stride Dri-Fit': {
    about:
      'Áo thun tập nhẹ, hút mồ hôi và khô nhanh nên không dính lưng. Dáng vừa, đường may phẳng.',
    goodFor: 'Chạy bộ, tập gym, những ngày nắng nóng.',
    material: '100% polyester dệt lỗ thoáng.',
  },
  'Áo ba lỗ Stride Tank': {
    about: 'Áo không tay, nách khoét rộng cho vai cử động hết tầm.',
    goodFor: 'Tập tạ, tập vai và tay, mặc ở nhà mùa hè.',
    material: '60% cotton, 40% polyester, mềm và thấm mồ hôi.',
  },
  'Áo bra thể thao Stride Support': {
    about: 'Áo ngực thể thao nâng đỡ vừa, lưng chữ X, đệm ngực tháo rời được.',
    goodFor: 'Yoga, pilates, tập gym. Chạy nhanh hay nhảy nhiều thì nên chọn loại nâng đỡ cao hơn.',
    material: '78% nylon, 22% spandex, co giãn bốn chiều.',
  },
  'Áo đấu Stride Club': {
    about:
      'Áo đá bóng cổ tròn, thân rộng vừa, hai bên sườn có lưới thoát nhiệt. In được tên và số.',
    goodFor: 'Thi đấu, đặt đồng phục đội bóng, mặc đi cổ vũ.',
    material: '100% polyester tái chế.',
  },
  'Áo polo Stride Court': {
    about: 'Áo có cổ, ba cúc, vải nhẹ ít nhăn. Lịch sự hơn áo thun mà vẫn vận động được.',
    goodFor: 'Chơi tennis, đánh golf, đi làm ngày thường, gặp khách.',
    material: '92% polyester, 8% spandex, dệt kiểu piqué.',
  },
  'Áo thun Stride Kids': {
    about: 'Áo thun cho bé, vải mềm, cổ co giãn dễ chui đầu, giặt máy nhiều lần không bai.',
    goodFor: 'Mặc hằng ngày, đi học, vui chơi.',
    material: '100% cotton.',
  },
  'Áo dài tay Stride Layer': {
    about:
      'Áo dài tay mỏng, ôm vừa, có lỗ xỏ ngón cái. Che nắng cho tay khi tập ngoài trời, mặc lót trong khi trời lạnh.',
    goodFor: 'Chạy sáng sớm, tập ngoài nắng, mặc nhiều lớp mùa đông.',
    material: '88% polyester, 12% spandex, chống tia UV mức UPF 30.',
  },
  'Quần short Stride Run 5"': {
    about:
      'Quần chạy ống 5 inch, trên gối, có lót trong và túi khoá kéo đựng chìa khoá. Vải rất nhẹ, khô nhanh.',
    goodFor: 'Chạy bộ, chạy giải, ngày nóng.',
    material: '100% polyester tái chế, lót lưới.',
  },
  'Quần short Stride Run 3"': {
    about:
      'Quần chạy ống 3 inch, xẻ hai bên cho bước dài, có lót trong. Cạp chun mềm không hằn bụng.',
    goodFor: 'Chạy bộ, chạy biến tốc, ngày nóng.',
    material: '100% polyester tái chế, lót lưới.',
  },
  'Quần short Stride Gym 7"': {
    about: 'Quần ống 7 inch, dài gần gối, co giãn khi ngồi xổm. Hai túi sâu không rơi điện thoại.',
    goodFor: 'Tập tạ, tập thể lực, mặc thường ngày.',
    material: '90% polyester, 10% spandex.',
  },
  'Quần short Stride Hoop': {
    about: 'Quần bóng rổ ống rộng, dài tới gối, vải lưới hai lớp thoáng mà không lộ.',
    goodFor: 'Chơi bóng rổ, người thích mặc rộng thoải mái.',
    material: '100% polyester dệt lưới.',
  },
  'Quần short Stride Club': {
    about: 'Quần đá bóng trơn, nhẹ, cạp chun có dây rút. Không có túi.',
    goodFor: 'Đá bóng, đặt đồng phục đội, giờ thể dục.',
    material: '100% polyester.',
  },
  'Legging Stride Sculpt': {
    about: 'Legging cạp cao ôm bụng, vải dày không lộ khi cúi, có túi nhỏ ở cạp.',
    goodFor: 'Yoga, pilates, tập gym, mặc cùng áo dài rộng đi chơi.',
    material: '75% nylon, 25% spandex, co giãn bốn chiều.',
  },
  'Quần jogger Stride Tech': {
    about: 'Quần dài bo gấu, ống thuôn gọn, túi có khoá kéo. Vải trơn phẳng nên nhìn gọn gàng.',
    goodFor: 'Khởi động, tới phòng tập, đi lại và du lịch, trời mát.',
    material: '70% cotton, 30% polyester dệt hai mặt.',
  },
  'Quần chạy Stride Thermal': {
    about: 'Quần dài ôm chân, mặt trong chải lông giữ ấm, có chi tiết phản quang ở bắp chân.',
    goodFor: 'Chạy bộ trời lạnh, chạy sáng sớm và buổi tối.',
    material: '85% polyester, 15% spandex, lót nỉ mỏng.',
  },
  'Áo khoác gió Stride Windrunner': {
    about:
      'Áo khoác mỏng cản gió, mũ gắn liền, gấp gọn vào túi áo. Chịu được mưa phùn, mưa to sẽ thấm.',
    goodFor: 'Chạy bộ trời gió, đi xe máy, mang theo phòng khi trời trở.',
    material: '100% nylon ripstop phủ lớp trượt nước.',
  },
  'Áo khoác phao Stride Puffer': {
    about: 'Áo phao chần bông dày, cổ cao, rất ấm mà nhẹ. Là món ấm nhất của Stride.',
    goodFor: 'Mùa đông miền Bắc, du lịch Sa Pa và những nơi có tuyết.',
    material: 'Vỏ nylon trượt nước, ruột bông polyester tái chế.',
  },
  'Áo khoác Stride Track': {
    about: 'Áo khoác thể thao kéo khoá, cổ đứng, sọc tay. Giữ ấm nhẹ.',
    goodFor: 'Khởi động trước trận, mặc theo đội, đi học và dạo phố.',
    material: '100% polyester dệt kim.',
  },
  'Hoodie Stride Fleece': {
    about: 'Áo nỉ có mũ, lót lông mềm, túi bụng lớn, dáng rộng vừa.',
    goodFor: 'Ngày se lạnh, mặc ở nhà, đi học, phòng máy lạnh.',
    material: '80% cotton, 20% polyester, nỉ chải lông.',
  },
  'Hoodie khoá kéo Stride Zip': {
    about: 'Áo nỉ có mũ, khoá kéo suốt thân nên dễ mặc thêm hay cởi bớt. Vải co giãn nhẹ.',
    goodFor: 'Mặc tới phòng gym, khởi động, khoác ngoài áo thun.',
    material: '65% cotton, 30% polyester, 5% spandex.',
  },
  'Hoodie crop Stride Studio': {
    about: 'Áo nỉ có mũ dáng ngắn ngang eo, tay rộng, hợp với quần cạp cao.',
    goodFor: 'Khoác trước và sau buổi yoga, lớp nhảy, đi chơi.',
    material: '70% cotton, 30% polyester, nỉ da cá.',
  },
  'Hoodie Stride Kids': {
    about: 'Áo nỉ có mũ cho bé, ấm và mềm, mũ không có dây rút để an toàn.',
    goodFor: 'Đi học ngày lạnh, đi chơi buổi tối.',
    material: '80% cotton, 20% polyester, nỉ chải lông.',
  },
  'Balo Stride Commuter 25L': {
    about:
      'Balo 25 lít có ngăn lót êm cho laptop 15,6 inch, ngăn giày riêng và hai túi bình nước. Vải trượt nước, mưa to cần thêm áo trùm.',
    goodFor: 'Đi làm, đi học, tới phòng tập sau giờ làm, chuyến đi 1–2 ngày.',
    material: 'Polyester 600D phủ PU, khoá kéo YKK.',
  },
  'Túi trống Stride Duffel': {
    about: 'Túi thể thao miệng rộng 40 lít, ngăn riêng cho giày và đồ ướt, đeo vai hoặc xách tay.',
    goodFor: 'Tập gym, đi bơi, du lịch ngắn ngày.',
    material: 'Polyester 600D, đáy bọc TPU chống bẩn.',
  },
  'Túi đeo hông Stride Run Belt': {
    about: 'Đai đeo hông co giãn, ôm sát không xóc, vừa điện thoại 6,7 inch, chìa khoá và gel.',
    goodFor: 'Chạy bộ, đạp xe, đi du lịch cần giữ đồ bên người.',
    material: 'Vải nylon pha spandex, khoá kéo chống nước bắn.',
  },
  'Tất cổ cao Stride Crew (3 đôi)': {
    about: 'Tất cao tới bắp chân, lót dày ở gót và mũi, ôm vòm chân không tuột. Một gói ba đôi.',
    goodFor: 'Bóng rổ, tập gym, mang cùng giày cổ thấp cho đỡ cọ.',
    material: '70% cotton, 27% polyester, 3% spandex.',
  },
  'Tất chạy Stride No-Show': {
    about:
      'Tất cổ ngắn ẩn trong giày, gót có miếng silicon chống tuột, mỏng và khô nhanh, đỡ phồng chân.',
    goodFor: 'Chạy bộ, mang với giày lười, trời nóng.',
    material: '85% nylon, 12% polyester, 3% spandex.',
  },
  'Mũ lưỡi trai Stride Club Cap': {
    about: 'Mũ lưỡi trai sáu mảnh, lưỡi cong, khoá sau chỉnh được vòng đầu.',
    goodFor: 'Che nắng khi đi chơi, đi du lịch, phối đồ hằng ngày.',
    material: '100% cotton dệt chéo.',
  },
  'Mũ chạy bộ Stride AeroBill': {
    about: 'Mũ chạy rất nhẹ, hai bên đục lỗ thoáng, băng trán thấm mồ hôi, có viền phản quang.',
    goodFor: 'Chạy bộ dưới nắng, chạy giải, tập ngoài trời.',
    material: '100% polyester khô nhanh.',
  },
}

/** Ba đoạn của cột `description`. Thiếu lời giới thiệu thì dừng seed, không để trống âm thầm. */
export function describeProduct(name: string): string {
  const copy = PRODUCT_COPY[name]
  if (copy === undefined) throw new Error(`Chưa có lời giới thiệu cho "${name}" (product-copy.ts)`)
  return [copy.about, `Hợp với: ${copy.goodFor}`, `Chất liệu: ${copy.material}`].join('\n')
}

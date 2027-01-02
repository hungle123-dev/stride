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
  'Stride Marathon Elite': {
    about:
      'Giày thi đấu có tấm carbon trong đế, đệm rất dày mà nhẹ, mũi cong mạnh đẩy người về trước. Mau mòn hơn giày tập, đi bộ thấy chông chênh.',
    goodFor: 'Chạy giải 21 km và 42 km, buổi chạy theo tốc độ thi đấu, người đã chạy đều.',
    material: 'Thân lưới mỏng xuyên sáng, đế giữa bọt PEBA kẹp tấm carbon, đế ngoài cao su mỏng.',
  },
  'Stride Tempo Fly': {
    about:
      'Giày tập tốc độ, đế thấp và chắc nên bật nhanh, thân ôm sát. Ít đệm, không êm khi chạy chậm đường dài.',
    goodFor: 'Chạy biến tốc, chạy 5 km và 10 km, tập trên đường chạy sân vận động.',
    material: 'Thân lưới kỹ thuật một lớp, đế giữa bọt EVA cứng, đế ngoài cao su.',
  },
  'Stride Cloud Max': {
    about:
      'Đệm dày và mềm nhất trong dòng chạy bộ, cổ giày lót bông. Nặng hơn giày tập tốc độ, bù lại đỡ dồn lực lên gối.',
    goodFor: 'Chạy chậm hồi phục, người nặng cân, người hay mỏi chân vì đứng lâu.',
    material: 'Thân vải dệt kim mềm, đế giữa bọt EVA siêu mềm, đế ngoài cao su.',
  },
  'Stride Stable Guide': {
    about:
      'Giày chạy có thành đỡ hai bên đế và gót cứng, giữ bàn chân không đổ vào trong. Đế rộng, bước chắc.',
    goodFor: 'Người có bàn chân bẹt, cổ chân yếu, chạy đường nhựa hằng ngày.',
    material: 'Thân lưới gia cố, đế giữa bọt EVA hai độ cứng, khung gót TPU.',
  },
  'Stride Trail Summit': {
    about:
      'Giày địa hình cổ lửng ôm mắt cá, gai đế sâu, mũi bọc cứng. Vải dày lâu rách, không có màng chống nước nên lội suối sẽ ướt.',
    goodFor: 'Leo núi nhiều ngày, đường đá dốc, mang balo nặng cần giữ cổ chân.',
    material: 'Thân vải ripstop, mũi bọc cao su, đế giữa bọt EVA, đế ngoài cao su gai.',
  },
  'Stride Kids Trail': {
    about: 'Giày địa hình cho bé, quai dán, đế gai bám đất. Mũi giày bọc dày chịu được va quệt.',
    goodFor: 'Cắm trại, dã ngoại, chơi công viên và sân đất.',
    material: 'Thân lưới phối da tổng hợp, quai dán, đế cao su gai.',
  },
  'Stride Canvas Low': {
    about: 'Giày vải cổ thấp đế bằng, kiểu cổ điển không lỗi mốt. Giặt được, đế phẳng ít đệm.',
    goodFor: 'Đi học, đi chơi, mặc với quần jean hay chân váy.',
    material: 'Thân vải canvas cotton, đế cao su lưu hoá.',
  },
  'Stride Canvas High': {
    about:
      'Giày vải cổ cao qua mắt cá, khoen kim loại, dây cotton. Xỏ chân hơi lâu vì nhiều hàng dây.',
    goodFor: 'Dạo phố, chụp ảnh, phối quần ống đứng hoặc quần cargo.',
    material: 'Thân vải canvas cotton, khoen thép, đế cao su lưu hoá.',
  },
  'Stride Walk Daily': {
    about:
      'Giày đi bộ bằng da mềm, đế rộng có đệm, form tròn không bó ngón. Nhìn kín đáo, hợp cả người lớn tuổi.',
    goodFor: 'Đi bộ buổi sáng, đi làm phải đứng nhiều, mua cho bố mẹ.',
    material: 'Thân da bò mềm, lót êm tháo rời được, đế giữa bọt EVA, đế ngoài cao su.',
  },
  'Stride Chunky 90': {
    about:
      'Giày đế to lượn sóng kiểu thập niên 90, nhiều mảng phối, tôn chiều cao khoảng 5 cm. Hơi nặng.',
    goodFor: 'Dạo phố, đi chơi, mặc với quần ống rộng hay váy ngắn.',
    material: 'Thân lưới phối da lộn, đế giữa bọt EVA dày, đế ngoài cao su.',
  },
  'Stride Knit Sock': {
    about:
      'Giày dệt liền như chiếc tất, không dây, cổ chun ôm mắt cá. Mềm, gấp được; ít nâng đỡ nên không hợp chạy xa.',
    goodFor: 'Đi lại hằng ngày, đi du lịch, người thích xỏ chân là đi.',
    material: 'Thân sợi dệt kim co giãn, đế bọt EVA liền khối.',
  },
  'Stride Striker SG': {
    about:
      'Giày đá bóng đinh dài đầu kim loại, cắm sâu vào nền mềm. Không được mang vào sân cỏ nhân tạo hay nền cứng.',
    goodFor: 'Sân cỏ tự nhiên ướt, lầy, trận đấu mùa mưa.',
    material: 'Thân da tổng hợp trơn chống bám bùn, đế TPU, đinh vặn đầu nhôm.',
  },
  'Stride Striker Futsal': {
    about:
      'Giày đá bóng trong nhà, đế bằng không đinh, bám sàn mà không để lại vệt. Mũi da lộn cho cảm giác bóng tốt.',
    goodFor: 'Futsal, sân gỗ hay sân xi măng trong nhà.',
    material: 'Thân da tổng hợp, mũi da lộn, đế cao su gum.',
  },
  'Stride Striker Elite': {
    about:
      'Giày đá bóng cao cấp không dây, cổ dệt ôm mắt cá, thân mỏng sát chân. Phải chọn đúng size vì không siết thêm được.',
    goodFor: 'Thi đấu sân 11 người cỏ tự nhiên, tiền đạo và cầu thủ chạy cánh.',
    material: 'Thân sợi dệt phủ lớp bám bóng, đế nhựa TPU đúc đinh.',
  },
  'Stride Striker TF Kids': {
    about:
      'Giày đá bóng cho bé có dây buộc, rất nhiều đinh cao su nhỏ dưới đế, mũi khâu chắc để sút không bung.',
    goodFor: 'Tập ở trung tâm bóng đá, sân cỏ nhân tạo, bé từ 5 tuổi.',
    material: 'Thân da tổng hợp, đế giữa bọt EVA, đế ngoài cao su đinh dăm.',
  },
  'Stride Hoop High': {
    about:
      'Giày bóng rổ cổ cao có quai siết mắt cá, đệm dày cả gót lẫn mũi. Chắc chân nhưng nặng hơn giày cổ thấp.',
    goodFor: 'Trung phong, người hay lật cổ chân, người bật nhảy tranh bóng.',
    material: 'Thân da tổng hợp phối lưới, quai dán, đế giữa bọt đàn hồi, đế ngoài cao su.',
  },
  'Stride Hoop Kids': {
    about: 'Giày bóng rổ cho bé, cổ lửng, dây chun kèm quai dán nên bé tự mang được.',
    goodFor: 'Lớp bóng rổ thiếu nhi, đi học, chơi ở sân trường.',
    material: 'Thân da tổng hợp, lót vải, đế cao su.',
  },
  'Stride Hoop Street': {
    about:
      'Giày bóng rổ cho sân ngoài trời, cao su đế dày lâu mòn, mũi bọc chống mài. Cứng hơn giày sân gỗ lúc mới đi.',
    goodFor: 'Bóng rổ đường phố, sân xi măng và sân nhựa.',
    material: 'Thân da lộn tổng hợp, đế giữa bọt EVA, đế ngoài cao su dày 6 mm.',
  },
  'Stride Hoop Speed': {
    about:
      'Giày bóng rổ rất nhẹ, cổ thấp, đế ôm lên mép mũi để đổi hướng nhanh. Đệm mỏng, người nặng cân nên chọn Hoop High.',
    goodFor: 'Hậu vệ dẫn bóng, người chơi dựa vào tốc độ, sân trong nhà.',
    material: 'Thân vải dệt mỏng, đế giữa bọt EVA phản hồi, đế ngoài cao su vân xương cá.',
  },
  'Stride Lift Pro': {
    about:
      'Giày cử tạ gót cứng nâng cao 2 cm, đế phẳng không lún, quai siết giữa bàn chân. Chỉ dùng để nâng, không chạy nhảy được.',
    goodFor: 'Squat sâu, cử giật, cử đẩy, người khó hạ gót khi ngồi xổm.',
    material: 'Thân da tổng hợp, quai dán bản rộng, gót TPU đặc, đế ngoài cao su.',
  },
  'Stride HIIT Flex': {
    about:
      'Giày tập đế chia khúc, gập theo bàn chân, hông giày bọc nhám để leo dây. Không đủ chắc cho tạ nặng.',
    goodFor: 'Nhảy dây, burpee, lớp cardio, tập theo mạch.',
    material: 'Thân lưới bọc TPU, đế giữa bọt EVA chia khúc, đế ngoài cao su.',
  },
  'Stride Court Clay': {
    about:
      'Giày tennis cho sân đất nện, đế vân xương cá dày để trượt có kiểm soát và không giữ đất. Thân kín ngăn bụi lọt vào.',
    goodFor: 'Đánh tennis sân đất nện; sân cứng cũng dùng được nhưng mau mòn.',
    material: 'Thân lưới dệt kín, mũi bọc TPU, đế ngoài cao su vân xương cá.',
  },
  'Stride Yoga Barefoot': {
    about:
      'Giày tập siêu mỏng, cảm giác như chân trần, một quai chun ngang mu. Không có đệm nên không mang ra đường.',
    goodFor: 'Yoga, pilates, barre, người ngại đi chân đất trên sàn phòng tập.',
    material: 'Thân vải co giãn, đế cao su mỏng 2 mm.',
  },
  'Áo bó cơ Stride Compress': {
    about:
      'Áo ngắn tay bó sát, ép nhẹ cơ vai và lưng, đường may phẳng không cọ da. Muốn mặc thoải mái thì tăng một size.',
    goodFor: 'Tập tạ, mặc lót trong áo đấu, tập cường độ cao.',
    material: '80% polyester, 20% spandex.',
  },
  'Áo bra thể thao Stride Ease': {
    about:
      'Áo ngực mỏng nhẹ, dây chéo sau lưng, không gọng, không đường may. Nâng đỡ nhẹ nên không hợp chạy nhảy.',
    goodFor: 'Yoga, giãn cơ, thiền, mặc trong ngày.',
    material: '88% nylon, 12% spandex dệt liền.',
  },
  'Áo ba lỗ chạy Stride Singlet': {
    about:
      'Áo chạy giải mỏng như không mặc, lỗ thoáng khắp thân, nách khoét sâu không cọ. Hơi xuyên thấu.',
    goodFor: 'Chạy marathon, chạy giải ngày nóng, tập tốc độ.',
    material: '100% polyester dệt lưới siêu nhẹ.',
  },
  'Áo thun Stride Oversize': {
    about: 'Áo thun dáng rộng, vai trễ, vải dày đứng form, cổ bo to. Ra mồ hôi nhiều thì lâu khô.',
    goodFor: 'Mặc đi chơi, đi học, phối phong cách đường phố.',
    material: '100% cotton 260 gsm.',
  },
  'Áo thủ môn Stride Keeper': {
    about: 'Áo dài tay cho thủ môn, khuỷu tay có đệm để đổ người, màu nổi dễ nhận ra.',
    goodFor: 'Bắt gôn, tập đổ người, thi đấu sân 5 tới sân 11.',
    material: '100% polyester, đệm khuỷu bọt EVA.',
  },
  'Áo bóng rổ Stride Hoop': {
    about: 'Áo bóng rổ sát nách, thân rộng dài, vải lưới thoát mồ hôi. Có thể in tên và số.',
    goodFor: 'Chơi bóng rổ, đặt áo đội, mặc ngoài áo thun.',
    material: '100% polyester dệt lưới.',
  },
  'Áo chống nắng Stride Shade': {
    about:
      'Áo khoác mỏng có mũ che gáy, tay dài xỏ ngón, mát tay khi chạm. Vải mỏng nên không giữ ấm.',
    goodFor: 'Đi xe máy trưa nắng, đi biển, chạy và chơi tennis ngoài trời.',
    material: '86% nylon, 14% spandex, chống tia UV mức UPF 50+.',
  },
  'Áo đấu Stride Club Kids': {
    about: 'Áo đá bóng cho bé, cổ chữ V, vải nhẹ mau khô. In được tên và số.',
    goodFor: 'Đội bóng nhí, lớp học bóng đá, mặc đi xem bóng với bố.',
    material: '100% polyester tái chế.',
  },
  'Quần short Stride Court 7"': {
    about: 'Quần tennis ống 7 inch, form gọn lịch sự, túi sâu chứa được hai quả bóng.',
    goodFor: 'Chơi tennis, cầu lông, mặc đi cà phê ngày hè.',
    material: '88% polyester, 12% spandex.',
  },
  'Quần short Stride Court 4"': {
    about: 'Quần tennis ống 4 inch gấu xoè, cạp chun êm, có lót trong để yên tâm khi chạy lưới.',
    goodFor: 'Chơi tennis, cầu lông, tập nhẹ ngày nóng.',
    material: '90% polyester, 10% spandex.',
  },
  'Quần đùi bó Stride Sculpt': {
    about: 'Quần bó cạp cao dài ngang đùi, vải dày kín đáo, không đường may ở đùi trong nên đỡ cọ.',
    goodFor: 'Yoga, tập gym, đạp xe trong nhà, mặc lót dưới váy.',
    material: '75% nylon, 25% spandex.',
  },
  'Quần short Stride Kids': {
    about: 'Quần đùi cho bé, cạp chun có dây rút, hai túi hông. Nhẹ, giặt xong phơi nhanh khô.',
    goodFor: 'Giờ thể dục, mặc nhà, chơi ngoài trời mùa hè.',
    material: '100% polyester.',
  },
  'Quần short 2 lớp Stride Run': {
    about:
      'Quần chạy có lớp bó bên trong dài hơn lớp ngoài, chống cọ đùi. Lớp trong có túi giữ điện thoại sát chân.',
    goodFor: 'Chạy dài, chạy ngày ẩm, người hay bị rát đùi.',
    material: 'Ngoài 100% polyester, trong 80% polyester, 20% spandex.',
  },
  'Quần ống loe Stride Studio': {
    about: 'Quần cạp cao ôm đùi, loe từ gối xuống, tôn dáng. Ống dài dễ vướng khi chạy.',
    goodFor: 'Yoga, lớp nhảy, mặc ra phố cùng áo ngắn.',
    material: '76% nylon, 24% spandex.',
  },
  'Quần tập Stride Club': {
    about: 'Quần dài tập bóng, ống bó dần, khoá kéo ở cổ chân để thay giày không phải cởi quần.',
    goodFor: 'Tập bóng đá, khởi động, trời se lạnh.',
    material: '90% polyester, 10% spandex.',
  },
  'Quần jogger Stride Kids': {
    about: 'Quần nỉ cho bé, bo gấu không quệt đất, cạp chun mềm. Gối may hai lớp.',
    goodFor: 'Đi học mùa lạnh, mặc nhà, vận động nhẹ.',
    material: '75% cotton, 25% polyester, nỉ chải lông.',
  },
  'Quần cargo Stride Utility': {
    about: 'Quần túi hộp dáng rộng, túi lớn hai bên đùi có nắp, gấu rút dây bó lại được.',
    goodFor: 'Đi chơi, đi phượt, cần mang nhiều đồ lặt vặt.',
    material: '98% cotton, 2% spandex dệt chéo.',
  },
  'Quần ống rộng Stride Lounge': {
    about: 'Quần nỉ mỏng ống suông rộng, cạp chun, rũ mềm che dáng chân.',
    goodFor: 'Mặc nhà, đi máy bay, ra ngoài ngày mát trời.',
    material: '60% cotton, 40% modal.',
  },
  'Áo khoác chạy Stride Softshell': {
    about:
      'Áo khoác chạy ôm gọn, mặt ngoài cản gió, mặt trong nỉ mỏng, viền phản quang. Không có mũ.',
    goodFor: 'Chạy bộ và đạp xe mùa đông, chạy buổi tối.',
    material: '94% polyester, 6% spandex, ba lớp ép.',
  },
  'Áo gile Stride Warm Vest': {
    about: 'Áo gile chần bông nhẹ, giữ ấm thân mà tay vẫn thoải mái. Gấp nhỏ bỏ balo.',
    goodFor: 'Chạy sáng lạnh, chơi golf, mặc ngoài sơ mi hoặc hoodie.',
    material: 'Vỏ nylon trượt nước, ruột bông polyester.',
  },
  'Áo khoác gió Stride Kids': {
    about:
      'Áo gió cho bé có mũ, bo tay chun, kéo khoá cả thân. Chịu mưa bay, không thay được áo đi mưa.',
    goodFor: 'Đi học ngày gió, đi chơi xa, ngồi sau xe máy.',
    material: '100% polyester phủ lớp trượt nước.',
  },
  'Áo khoác nỉ lông Stride Sherpa': {
    about:
      'Áo khoác lông cừu nhân tạo xù mềm, cổ cao, túi ngực khoá kéo. Ấm, nhưng gió to vẫn lùa qua.',
    goodFor: 'Ngày lạnh khô, đi Đà Lạt, mặc ở văn phòng máy lạnh.',
    material: '100% polyester lông cừu nhân tạo.',
  },
  'Hoodie Stride Oversize': {
    about: 'Hoodie dáng rộng, vai trễ, nỉ dày nặng tay, mũ hai lớp đứng form.',
    goodFor: 'Dạo phố mùa lạnh, mặc đôi, phong cách đường phố.',
    material: '85% cotton, 15% polyester, 400 gsm.',
  },
  'Hoodie sát nách Stride Gym': {
    about: 'Hoodie cắt tay, nách rộng khoe vai, mép vải để thô. Đội mũ lên vẫn mát.',
    goodFor: 'Tập tạ, tập vai và lưng, đấm bốc.',
    material: '70% cotton, 30% polyester.',
  },
  'Áo nỉ khoá cổ Stride Quarter Zip': {
    about:
      'Áo chui đầu có khoá kéo một phần tư, kéo cao kín cổ hoặc mở ra cho thoáng. Mặt trong chải mềm.',
    goodFor: 'Chạy trời lạnh, đi làm ngày mát, mặc trong áo khoác.',
    material: '88% polyester, 12% spandex, chải lông mặt trong.',
  },
  'Hoodie Stride Tech Thermal': {
    about: 'Hoodie kỹ thuật ôm gọn, mũ sát đầu không tuột khi chạy, túi khoá kéo. Ấm mà không dày.',
    goodFor: 'Chạy bộ trời lạnh, leo núi mùa đông, mặc giữa hai lớp áo.',
    material: 'Polyester hai mặt ép, mặt trong lưới giữ nhiệt.',
  },
  'Balo Stride Gym 30L': {
    about:
      'Balo 30 lít, đáy có ngăn giày thoáng khí tách riêng, miệng mở rộng như vali. Không có ngăn laptop.',
    goodFor: 'Đi tập sau giờ làm, đi đá bóng, đi chơi hai ba ngày.',
    material: 'Polyester 900D, đáy phủ TPU.',
  },
  'Túi đựng giày Stride Shoe Bag': {
    about: 'Túi chữ nhật vừa một đôi giày tới size 46, mặt lưới thoát mùi, có quai xách.',
    goodFor: 'Mang giày đá bóng ra sân, xếp giày vào vali.',
    material: 'Polyester 420D, mặt lưới.',
  },
  'Túi đựng thảm Stride Yoga': {
    about: 'Túi trụ dài đựng thảm dày tới 8 mm, khoá kéo suốt thân, dây đeo chỉnh được.',
    goodFor: 'Mang thảm tới lớp yoga, đi xe máy không vướng.',
    material: 'Vải canvas polyester.',
  },
  'Túi vợt Stride Court': {
    about:
      'Túi dài đựng ba cây vợt tennis, ngăn cách nhiệt giữ dây, túi hông cho bóng. Để vừa vợt cầu lông và pickleball.',
    goodFor: 'Người chơi tennis, mang đồ ra sân cả buổi.',
    material: 'Polyester 600D phối PU, lót cách nhiệt.',
  },
  'Ba lô nước Stride Trail Vest': {
    about:
      'Áo balo ôm sát ngực, hai bình mềm 500 ml phía trước, nhiều túi nhỏ cho gel và áo mỏng. Chạy không xóc.',
    goodFor: 'Chạy địa hình, chạy từ 20 km, nơi không có điểm tiếp nước.',
    material: 'Lưới nylon co giãn, bình TPU không BPA.',
  },
  'Túi tote Stride Daily': {
    about:
      'Túi tote chần bông nhẹ, khoá kéo miệng, quai dài đeo vai. Vừa máy tính 14 inch nhưng không có ngăn riêng.',
    goodFor: 'Đi làm, đi chợ, đi tập nhẹ.',
    material: 'Vỏ nylon chần bông polyester.',
  },
  'Tất bóng đá Stride Club': {
    about: 'Tất dài tới gối, giữ tấm bảo vệ ống chân, lót dày ở bàn chân.',
    goodFor: 'Đá bóng, đồng phục đội, mặc cùng quần đùi thi đấu.',
    material: '80% polyester, 15% cotton, 5% spandex.',
  },
  'Tất nén Stride Compress': {
    about:
      'Tất dài tới gối, ép chặt ở cổ chân và nhẹ dần lên bắp, giúp chân đỡ căng. Mặc vào hơi khó.',
    goodFor: 'Chạy dài, đi máy bay lâu, hồi phục sau buổi tập nặng.',
    material: '75% nylon, 25% spandex.',
  },
  'Tất chống trượt Stride Grip': {
    about: 'Tất cổ thấp, lòng bàn chân phủ hạt silicon bám sàn, hở mu cho thoáng.',
    goodFor: 'Yoga, pilates, đi trên sàn gạch trơn.',
    material: '75% cotton, 20% polyester, 5% spandex, hạt silicon.',
  },
  'Mũ bucket Stride Shade': {
    about:
      'Mũ vành tròn cụp xuống, che cả mặt lẫn gáy, gấp bỏ túi được. Gió to dễ bay vì không có dây.',
    goodFor: 'Đi biển, đi dã ngoại, dạo phố ngày nắng.',
    material: '100% cotton.',
  },
  'Mũ len Stride Beanie': {
    about: 'Mũ len gân gập mép, co giãn vừa mọi cỡ đầu, che kín tai.',
    goodFor: 'Chạy sáng mùa đông, đi chơi nơi lạnh.',
    material: '50% acrylic, 50% len.',
  },
  'Mũ nửa đầu Stride Visor': {
    about: 'Mũ hở đỉnh, lưỡi cong che mắt, băng trán thấm mồ hôi. Đỉnh đầu không được che nắng.',
    goodFor: 'Chơi tennis, chạy bộ, người buộc tóc cao.',
    material: 'Polyester nhẹ, băng trán cotton.',
  },
}

/** Ba đoạn của cột `description`. Thiếu lời giới thiệu thì dừng seed, không để trống âm thầm. */
export function describeProduct(name: string): string {
  const copy = PRODUCT_COPY[name]
  if (copy === undefined) throw new Error(`Chưa có lời giới thiệu cho "${name}" (product-copy.ts)`)
  return [copy.about, `Hợp với: ${copy.goodFor}`, `Chất liệu: ${copy.material}`].join('\n')
}

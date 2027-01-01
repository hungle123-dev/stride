/**
 * Bộ câu kiểm tra tìm kiếm (SRCH-02). Đáp án ghi theo tiền tố mã style của mẫu hàng và chấm theo đặc
 * điểm món hàng, trước khi xem máy trả về gì:
 *
 *   3 đúng thứ khách muốn · 2 hợp, dùng được · 1 liên quan, tạm được · không ghi: không hợp
 *
 * Câu kèm điều kiện (giới tính, giá, size): sai điều kiện thì không hợp, dù đúng loại hàng.
 */
export const GROUPS = {
  name: 'Tên, mã',
  need: 'Nhu cầu',
  typo: 'Không dấu, gõ sai',
  filter: 'Kèm điều kiện',
  absent: 'Không bán',
} as const
export type Group = keyof typeof GROUPS

export interface Question {
  group: Group
  q: string
  /** Mã mẫu hàng → điểm; rỗng nghĩa là cửa hàng không bán */
  grades: Record<string, number>
}

/** Viết gọn: `'3:STR 1:SR2,SRW'` */
function ask(group: Group, q: string, answer = ''): Question {
  const grades: Record<string, number> = {}
  for (const part of answer.split(' ').filter(Boolean)) {
    const [grade, codes] = part.split(':')
    for (const code of codes!.split(',')) grades[code] = Number(grade)
  }
  return { group, q, grades }
}

/** 40 câu để chỉnh: được xem từng câu sai ở đâu. */
export const TUNING: readonly Question[] = [
  ask('name', 'pace runner 2', '3:SR2,SRW'),
  ask('name', 'airflow nữ', '3:SAW 1:SAF'),
  ask('name', 'SR2-001', '3:SR2'),
  ask('name', 'balo commuter', '3:BBP'),
  ask('name', 'legging sculpt', '3:QLG'),
  ask('name', 'áo polo court', '3:APL'),
  ask('name', 'hoop low', '3:SHL 1:SHC'),
  ask('name', 'retro 86 nam', '3:SRT 1:SRF'),
  ask('name', 'windrunner', '3:KWR,KWW'),
  ask('name', 'áo thun trẻ em', '3:AKD'),
  ask('need', 'giày đi mưa', '3:STR'),
  ask('need', 'giày chạy cho người mới', '3:SR2,SRW 1:SAF,SAW'),
  ask('need', 'đồ mặc đi tập trời lạnh', '3:QTR 2:HZP,HFL,ALS,QJG,QJW,KTR 1:KWR,KWW,HCR'),
  ask('need', 'giày đứng cả ngày không đau chân', '3:SAF,SAW 2:SR2,SRW 1:SSL,SRT,SRF'),
  ask('need', 'áo mặc đi đá bóng', '3:AJF 1:ADF,ADW'),
  ask('need', 'quần tập yoga', '3:QLG 1:QJW'),
  ask('need', 'túi đựng điện thoại khi chạy', '3:BWB'),
  ask('need', 'giày đá sân cỏ nhân tạo', '3:STF 2:SFK'),
  ask('need', 'áo khoác đi sa pa', '3:KPF 1:KWR,KWW,HFL'),
  ask('need', 'balo đựng laptop', '3:BBP'),
  ask('need', 'giày cho bé đi học', '3:SKC,SKR'),
  ask('need', 'quần rộng thoải mái', '3:QSB 1:QJG,QJW,QSF,QSG'),
  ask('need', 'đồ chống nắng khi chạy', '3:ALS,MRN 1:MCP,ADF,ADW'),
  ask('need', 'giày nâng tạ', '3:STX,STW'),
  ask('typo', 'giay chay bo', '3:SR2,SRW,SAF,SAW,STR 2:SKR'),
  ask('typo', 'stiker', '3:SFG,STF,SFK'),
  ask('typo', 'hodie', '3:HFL,HZP,HCR,HKD'),
  ask('typo', 'giầy bóng rỗ', '3:SHC,SHL'),
  ask('typo', 'quan dui', '3:QSR,QSW,QSG,QSB,QSF'),
  ask('typo', 'ao khoac gio', '3:KWR,KWW'),
  ask('typo', 'leging nu', '3:QLG'),
  ask('typo', 'balo comuter', '3:BBP'),
  ask('filter', 'áo tập nữ dưới 500k', '3:ADW'),
  ask('filter', 'giày nam dưới 2 triệu', '3:SR2,STF 2:SSL'),
  ask('filter', 'giày nữ size 38', '3:SRW,SAW,SRF,STW 2:STR,SCL,SSL,SHL,SCT'),
  ask('filter', 'quần short dưới 600k', '3:QSR,QSW,QSG,QSF'),
  ask('absent', 'vợt cầu lông'),
  ask('absent', 'giày cao gót'),
  ask('absent', 'kính bơi'),
  ask('absent', 'váy đầm'),
]

/**
 * 60 câu cất riêng: chỉ chạy khi chốt (`--final`), và không in từng câu. Chỉnh code theo các câu này
 * thì điểm không còn nói lên khách thật sẽ thấy gì.
 */
export const HELD_OUT: readonly Question[] = [
  ask('name', 'trail grip', '3:STR'),
  ask('name', 'striker tf', '3:STF 1:SFG,SFK'),
  ask('name', 'KPF-002', '3:KPF'),
  ask('name', 'stride train x nữ', '3:STW 1:STX'),
  ask('name', 'court classic', '3:SCL'),
  ask('name', 'túi duffel', '3:BDF'),
  ask('name', 'mũ aerobill', '3:MRN 1:MCP'),
  ask('name', 'quần short hoop', '3:QSB'),
  ask('name', 'tất crew', '3:TCR 1:TRN'),
  ask('name', 'hoodie zip', '3:HZP 1:HFL'),
  ask('name', 'áo khoác phao', '3:KPF'),
  ask('name', 'giày bóng rổ', '3:SHC,SHL'),
  ask('name', 'quần jogger', '3:QJG,QJW'),
  ask('name', 'tank nam', '3:ATK'),
  ask('name', 'run belt', '3:BWB'),
  ask('need', 'chạy marathon nên mang giày gì', '3:SAF,SAW 1:SR2,SRW'),
  ask('need', 'giày leo núi', '3:STR'),
  ask('need', 'áo mặc đi làm lịch sự', '3:APL'),
  ask('need', 'giày không cần buộc dây', '3:SSL 2:SKR 1:SKC'),
  ask('need', 'áo giữ ấm mùa đông', '3:KPF 2:HFL,HZP,KTR,ALS 1:HCR,HKD,KWR,KWW'),
  ask('need', 'quần không lộ khi squat', '3:QLG 2:QSG 1:QJW,QJG'),
  ask('need', 'tất chống tuột gót', '3:TRN 1:TCR'),
  ask('need', 'áo mặc đi xe máy buổi tối có gió', '3:KWR,KWW 1:KTR,HZP,HFL,KPF'),
  ask('need', 'giày phối quần jean', '3:SCL,SRT,SRF 1:SSL,SHL'),
  ask('need', 'túi đi bơi', '3:BDF 1:BBP'),
  ask('need', 'đồng phục đội bóng', '3:AJF,QSF 1:KTR'),
  ask('need', 'mũ che nắng đi du lịch', '3:MCP 2:MRN'),
  ask('need', 'quà cho bé trai thích bóng đá', '3:SFK 1:AKD,QSF'),
  ask('need', 'đồ chạy buổi tối dễ thấy', '3:QTR,MRN 1:BWB'),
  ask('need', 'áo mát mùa hè', '3:ADF,ADW,ATK 2:AKD 1:APL,AJF'),
  ask('need', 'giày chơi pickleball', '3:SCT'),
  ask('need', 'giày bật nhảy nhiều', '3:SHC 2:STX,STW 1:SHL'),
  ask('need', 'quần mặc ở nhà thoải mái', '2:QJG,QJW,QSG,QSB 1:QSF'),
  ask('need', 'áo tập cho nữ nâng đỡ ngực', '3:ABR'),
  ask('need', 'túi đi chơi cuối tuần hai ngày', '3:BBP,BDF'),
  ask('need', 'giày nhẹ đi du lịch', '3:SSL 2:SAF,SAW,SR2,SRW 1:SCL,SRT,SRF'),
  ask('typo', 'airflo', '3:SAF,SAW'),
  ask('typo', 'ao thun nam', '3:ADF'),
  ask('typo', 'pace runer', '3:SR2,SRW'),
  ask('typo', 'windruner', '3:KWR,KWW'),
  ask('typo', 'joger nữ', '3:QJW 1:QJG'),
  ask('typo', 'giay da bong tre em', '3:SFK'),
  ask('typo', 'tat co cao', '3:TCR'),
  ask('typo', 'mu luoi chai', '3:MCP 1:MRN'),
  ask('typo', 'quan sort', '3:QSR,QSW,QSG,QSB,QSF'),
  ask('typo', 'pufer', '3:KPF'),
  ask('typo', 'striekr', '3:SFG,STF,SFK'),
  ask('typo', 'dufel', '3:BDF'),
  ask('filter', 'giày chạy bộ từ 3 triệu đến 4 triệu', '3:SR2,SRW,SAW,STR'),
  ask('filter', 'áo khoác dưới 1 triệu 5', '3:KWR,KWW,KTR 1:HFL,HZP'),
  ask('filter', 'giày nam size 42 dưới 3tr', '3:SR2,SRT,SFG,STF,STX 2:STR,SCL,SSL,SHL,SCT'),
  ask('filter', 'phụ kiện dưới 300k', '3:TCR,TRN'),
  ask('filter', 'hoodie nữ dưới 1tr', '3:HFL'),
  ask('filter', 'quà cho bé dưới 500k', '3:AKD'),
  ask('absent', 'quả bóng đá'),
  ask('absent', 'găng tay boxing'),
  ask('absent', 'tạ tay 5kg'),
  ask('absent', 'đồng hồ thông minh'),
  ask('absent', 'dép lê'),
  ask('absent', 'áo mưa'),
]

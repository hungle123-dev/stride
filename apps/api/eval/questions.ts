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
  ask('name', 'balo commuter', '3:BBP 1:BGY'),
  ask('name', 'legging sculpt', '3:QLG 1:QYG'),
  ask('name', 'áo polo court', '3:APL,ATP'),
  ask('name', 'hoop low', '3:SHL 1:SHC,SHG,SHW,SHO,SHH'),
  ask('name', 'retro 86 nam', '3:SRT 1:SRF'),
  ask('name', 'windrunner', '3:KWR,KWW'),
  ask('name', 'áo thun trẻ em', '3:AKD 2:AKF'),
  ask('need', 'giày đi mưa', '3:STR 1:STM'),
  ask('need', 'giày chạy cho người mới', '3:SR2,SRW 2:SST,SCM 1:SAF,SAW'),
  ask(
    'need',
    'đồ mặc đi tập trời lạnh',
    '3:QTR,KSS,HTH,HQZ 2:HZP,HFL,ALS,QJG,QJW,KTR,KVT,MBN 1:KWR,KWW,HCR,QTF',
  ),
  ask('need', 'giày đứng cả ngày không đau chân', '3:SAF,SAW,SWK,SCM 2:SR2,SRW 1:SSL,SRT,SRF'),
  ask('need', 'áo mặc đi đá bóng', '3:AJF 2:AKF,AGK 1:ADF,ADW'),
  ask('need', 'quần tập yoga', '3:QLG,QFL,QYG 1:QJW,QWD'),
  ask('need', 'túi đựng điện thoại khi chạy', '3:BWB 2:BHV 1:QTO'),
  ask('need', 'giày đá sân cỏ nhân tạo', '3:STF 2:SFK,SFT'),
  ask('need', 'áo khoác đi sa pa', '3:KPF 2:KFL 1:KWR,KWW,HFL,KVT,KSS,HTH'),
  ask('need', 'balo đựng laptop', '3:BBP 1:BTT'),
  ask('need', 'giày cho bé đi học', '3:SKC,SKR 2:SHK 1:SKT'),
  ask('need', 'quần rộng thoải mái', '3:QSB,QWD,QCG 1:QJG,QJW,QSF,QSG'),
  ask('need', 'đồ chống nắng khi chạy', '3:ALS,MRN,AUV,MVS 1:MCP,ADF,ADW,MBK'),
  ask('need', 'giày nâng tạ', '3:STX,STW,SLF'),
  ask('typo', 'giay chay bo', '3:SR2,SRW,SAF,SAW,STR,SRM,SRV,STP,SCM,SST,STM 2:SKR,SKT'),
  ask('typo', 'stiker', '3:SFG,STF,SFK,SFW,SFE,SSG,SIC,SFT'),
  ask('typo', 'hodie', '3:HFL,HZP,HCR,HKD,HOV,HSL,HTH 1:HQZ'),
  ask('typo', 'giầy bóng rỗ', '3:SHC,SHL,SHH,SHW,SHO,SHG,SHK'),
  ask('typo', 'quan dui', '3:QSR,QSW,QSG,QSB,QSF,QTN,QTW,QYG,QKD,QTO'),
  ask('typo', 'ao khoac gio', '3:KWR,KWW,KKD 2:KSS'),
  ask('typo', 'leging nu', '3:QLG 1:QFL,QYG'),
  ask('typo', 'balo comuter', '3:BBP 1:BGY'),
  ask('filter', 'áo tập nữ dưới 500k', '3:ADW,ATW'),
  ask('filter', 'giày nam dưới 2 triệu', '3:SR2,STF 2:SSL,SLC,SLH,SWK'),
  ask(
    'filter',
    'giày nữ size 38',
    '3:SRW,SAW,SRF,STW,SRV,SCK,SFW,SHW,SCW,SYG 2:STR,SCL,SSL,SHL,SCT,STP,SCM,SST,STM,SLC,SLH,SWK,SKN,SIC,SHO,SHG,SLF,SHT,SCY',
  ),
  ask('filter', 'quần short dưới 600k', '3:QSR,QSW,QSG,QSF,QKD'),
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
  ask('name', 'trail grip', '3:STR 1:STM,SKT'),
  ask('name', 'striker tf', '3:STF,SFT 1:SFG,SFK,SFW,SFE,SSG,SIC'),
  ask('name', 'KPF-002', '3:KPF'),
  ask('name', 'stride train x nữ', '3:STW 1:STX'),
  ask('name', 'court classic', '3:SCL'),
  ask('name', 'túi duffel', '3:BDF'),
  ask('name', 'mũ aerobill', '3:MRN 1:MCP'),
  ask('name', 'quần short hoop', '3:QSB'),
  ask('name', 'tất crew', '3:TCR 1:TRN,TFB,TCP'),
  ask('name', 'hoodie zip', '3:HZP 2:HTH,HQZ 1:HFL'),
  ask('name', 'áo khoác phao', '3:KPF 2:KVT'),
  ask('name', 'giày bóng rổ', '3:SHC,SHL,SHH,SHW,SHO,SHG,SHK'),
  ask('name', 'quần jogger', '3:QJG,QJW,QKJ'),
  ask('name', 'tank nam', '3:ATK 2:ARN'),
  ask('name', 'run belt', '3:BWB 1:BHV'),
  ask('need', 'chạy marathon nên mang giày gì', '3:SAF,SAW,SRM,SRV 1:SR2,SRW,SCM,STP'),
  ask('need', 'giày leo núi', '3:STR,STM 1:SKT'),
  ask('need', 'áo mặc đi làm lịch sự', '3:APL 2:ATP,HQZ'),
  ask('need', 'giày không cần buộc dây', '3:SSL,SKN 2:SKR,SYG,SKT,SHK 1:SKC,SFE'),
  ask(
    'need',
    'áo giữ ấm mùa đông',
    '3:KPF,KFL,HTH 2:HFL,HZP,KTR,ALS,KSS,KVT,HQZ,HOV 1:HCR,HKD,KWR,KWW',
  ),
  ask('need', 'quần không lộ khi squat', '3:QLG,QYG 2:QSG,QFL 1:QJW,QJG'),
  ask('need', 'tất chống tuột gót', '3:TRN 1:TCR,TYG'),
  ask('need', 'áo mặc đi xe máy buổi tối có gió', '3:KWR,KWW,KSS 1:KTR,HZP,HFL,KPF,HTH,KFL,KVT'),
  ask('need', 'giày phối quần jean', '3:SCL,SRT,SRF,SLC,SLH 2:SCK 1:SSL,SHL,SWK,SKN'),
  ask('need', 'túi đi bơi', '3:BDF 1:BBP,BGY,BTT'),
  ask('need', 'đồng phục đội bóng', '3:AJF,QSF,AKF,TFB 2:AGK 1:KTR'),
  ask('need', 'mũ che nắng đi du lịch', '3:MCP,MBK 2:MRN 1:MVS'),
  ask('need', 'quà cho bé trai thích bóng đá', '3:SFK,SFT,AKF 1:AKD,QSF'),
  ask('need', 'đồ chạy buổi tối dễ thấy', '3:QTR,MRN,KSS 1:BWB'),
  ask('need', 'áo mát mùa hè', '3:ADF,ADW,ATK,ATW 2:AKD,ARN,AUV 1:APL,AJF,ABB,AKF'),
  ask('need', 'giày chơi pickleball', '3:SCT,SCW 2:SCY'),
  ask('need', 'giày bật nhảy nhiều', '3:SHC,SHH,SHW,SHT 2:STX,STW 1:SHL,SHK,SHO,SHG'),
  ask('need', 'quần mặc ở nhà thoải mái', '3:QWD 2:QJG,QJW,QSG,QSB 1:QSF,QKJ,QKD'),
  ask('need', 'áo tập cho nữ nâng đỡ ngực', '3:ABR 1:ABL'),
  ask('need', 'túi đi chơi cuối tuần hai ngày', '3:BBP,BDF,BGY'),
  ask('need', 'giày nhẹ đi du lịch', '3:SSL,SKN 2:SAF,SAW,SR2,SRW 1:SCL,SRT,SRF,SWK,SLC'),
  ask('typo', 'airflo', '3:SAF,SAW'),
  ask('typo', 'ao thun nam', '3:ADF 2:AOV 1:ACM'),
  ask('typo', 'pace runer', '3:SR2,SRW'),
  ask('typo', 'windruner', '3:KWR,KWW'),
  ask('typo', 'joger nữ', '3:QJW 1:QJG'),
  ask('typo', 'giay da bong tre em', '3:SFK,SFT'),
  ask('typo', 'tat co cao', '3:TCR,TFB,TCP'),
  ask('typo', 'mu luoi chai', '3:MCP 1:MRN,MVS'),
  ask('typo', 'quan sort', '3:QSR,QSW,QSG,QSB,QSF,QTN,QTW,QYG,QKD,QTO'),
  ask('typo', 'pufer', '3:KPF'),
  ask('typo', 'striekr', '3:SFG,STF,SFK,SFW,SFE,SSG,SIC,SFT'),
  ask('typo', 'dufel', '3:BDF'),
  ask('filter', 'giày chạy bộ từ 3 triệu đến 4 triệu', '3:SR2,SRW,SAW,STR,SRM,STP,SST'),
  ask('filter', 'áo khoác dưới 1 triệu 5', '3:KWR,KWW,KTR,KVT,KKD,KFL 1:HFL,HZP,HTH,HQZ,HOV,AUV'),
  ask(
    'filter',
    'giày nam size 42 dưới 3tr',
    '3:SR2,SRT,SFG,STF,STX 2:STR,SCL,SSL,SHL,SCT,STP,SST,SLC,SLH,SWK,SKN,SIC,SHO,SLF,SHT',
  ),
  ask('filter', 'phụ kiện dưới 300k', '3:TCR,TRN,BSH,TFB,TCP,TYG,MVS'),
  ask('filter', 'hoodie nữ dưới 1tr', '3:HFL'),
  ask('filter', 'quà cho bé dưới 500k', '3:AKD,AKF,QKD,QKJ'),
  ask('absent', 'quả bóng đá'),
  ask('absent', 'găng tay boxing'),
  ask('absent', 'tạ tay 5kg'),
  ask('absent', 'đồng hồ thông minh'),
  ask('absent', 'dép lê'),
  ask('absent', 'áo mưa'),
]

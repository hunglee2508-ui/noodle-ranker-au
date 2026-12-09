import { RECIPE_TR } from './recipes-i18n';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'en' | 'zh' | 'vi' | 'ko';
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'zh', label: '中文' },
  { id: 'vi', label: 'Tiếng Việt' },
  { id: 'ko', label: '한국어' },
];

type Dict = Record<string, string>;
// Keys are the English text. Missing keys fall back to English. {n} and {x} are filled in.
const zh: Dict = {
  "Every noodle gets a score": "每款泡面都有评分",
  "Taste from thousands of reviews, value from real Sydney prices, health from the nutrition panel. Green is great, red is meh.": "口味来自上千条评测，性价比来自悉尼真实价格，健康分来自营养成分表。绿色很棒，红色一般。",
  "Scan any packet": "扫描任意包装",
  "Point at the barcode in the shop to see its score and where it is cheaper. Not in the app yet? Add it in a few taps.": "在店里对准条码，就能看到评分和哪里更便宜。还没收录？点几下就能添加。",
  "Never miss a deal": "不错过任何特价",
  "Specials from Coles, Aldi, KMall09 and Asian grocers every week. Save a noodle and get told when it is on special.": "每周汇总 Coles、Aldi、KMall09 和亚洲超市的特价。收藏泡面，特价时提醒你。",
  "Skip": "跳过",
  "Next": "下一步",
  "Let's eat": "开吃",
  "Welcome": "欢迎",
  "Your account": "我的账户",
  "Create account": "注册",
  "Sign in": "登录",
  "Sign out": "退出登录",
  "Delete account": "删除账户",
  "Tap again to delete for good": "再点一次永久删除",
  "Display name": "昵称",
  "Email": "邮箱",
  "Password": "密码",
  "At least 8 characters.": "至少 8 个字符。",
  "Syncing…": "同步中…",
  "Synced": "已同步",
  "Optional. Syncs your saved noodles, list and check-ins across phone and desktop, adds your ratings to the community score, and lets you add missing noodles.": "可选。在手机和电脑之间同步收藏、清单和打卡，把你的评分计入大家的评分，并可添加缺少的泡面。",
  "from {n} people": "来自 {n} 人",
  "Added by the community": "网友添加",
  "Add this noodle": "添加这款泡面",
  "Not right? Add this noodle": "不对？添加这款泡面",
  "Brand": "品牌",
  "Flavour / name": "口味/名称",
  "Where": "在哪买",
  "Price": "价格",
  "Packs": "包数",
  "Photo of the packet": "包装照片",
  "Add noodle": "添加",
  "Share list": "分享清单",
  "Clear list": "清空清单",
  "Shared shopping list": "共享购物清单",
  "Add all to my list": "全部加入我的清单",
  "My noodle shopping list": "我的泡面购物清单",
  "Link copied": "链接已复制",
  "Barcode": "条码",
  'South Korea': '韩国', China: '中国', Indonesia: '印尼', Malaysia: '马来西亚', Thailand: '泰国', 'Hong Kong': '香港', Japan: '日本', Singapore: '新加坡', Taiwan: '台湾', Australia: '澳大利亚', 'Store brand': '超市自有', Vietnam: '越南',
  Home: '首页', Explore: '发现', Scan: '扫码', Noodles: '泡面', Me: '我的',
  'Find a noodle, brand or flavour': '搜索泡面、品牌或口味',
  '{n} ranked · {x} on Sydney shelves': '{n} 款排名 · 悉尼有售 {x} 款',
  'Deals this week': '本周特价', 'What are you craving?': '想吃什么？', 'Noodle of the week': '本周推荐',
  Deal: '特价', 'Make it:': '做法：', 'a pack': '每包', at: '在',
  Ranked: '排行', 'All {n}': '全部 {n}', 'Best of': '精选', Chart: '图表', Shops: '商店',
  Balanced: '综合', Tastiest: '最好吃', Cheapest: '最便宜', Healthiest: '最健康', 'Broke student': '穷学生',
  'All countries': '所有国家', 'Deals {n}': '特价 {n}', Filters: '筛选', 'Search brand or flavour': '搜索品牌或口味',
  '{n} noodles · ranked by {x}': '{n} 款 · 按{x}排序', 'your mix': '自定义', 'Show {n} noodles': '显示 {n} 款',
  Great: '很棒', Good: '不错', OK: '一般', Meh: '较差', 'No score': '无评分', Taste: '口味', Value: '性价比', Health: '健康',
  '{n} stores': '{n} 家店',
  Save: '收藏', Saved: '已收藏', 'Tried it': '吃过了', 'Add to list': '加入清单', 'On list': '已在清单', Share: '分享',
  Compare: '对比', 'In compare': '对比中', 'Compare with the other one': '和另一款对比',
  'Compare these two': '对比这两款', 'Pick one more to compare': '再选一款来对比', 'Head to head': '正面对比', 'Clear compare': '清除对比',
  'Compare prices': '比价', 'Per pack, cheapest first': '每包价格，最便宜在前', Cheapest_badge: '最便宜',
  'Saw it somewhere? Add the price': '在别处看到？添加价格', 'Shops near me': '附近商店',
  'Try instead': '换这款试试', 'Similar, but better': '类似但更好', 'Scores higher': '评分更高', 'Cheaper, as good': '更便宜，一样好',
  'Which did you like more?': '你更喜欢哪一款？', 'Too tough, about the same': '难分高下', 'just tried': '刚吃过',
  'Your top noodles': '我的泡面榜', 'Deal alerts': '特价提醒', 'Where you shop': '常去的店', Look: '外观', Language: '语言',
  'Match phone': '跟随手机', Light: '浅色', Dark: '深色', 'Noodle diary': '泡面日记', Badges: '徽章', 'Shopping list': '购物清单',
  'New badge': '新徽章', 'New version ready': '新版本已就绪', 'Tap to update': '点击更新',
  'Pull to refresh': '下拉刷新', 'Let go to refresh': '松开刷新', 'Checking for deals…': '正在查看特价…',
  'Nearest to me': '离我最近', 'Sorted by distance': '按距离排序', 'Did you mean': '你是不是要找',
  'Price history': '价格走势', 'Lowest we\'ve seen': '历史最低',
  'Search: kang shi fu, buldak, cheese': '搜索：康师傅、火鸡面、芝士', '{x} picks': '{x}推荐',
  Chinese: '中式', Korean: '韩式', Spicy: '辣', Cheesy: '芝士', Japanese: '日式', 'Thai & tom yum': '泰式冬阴功', 'Mi goreng': '印尼炒面', Soupy: '汤面', 'Under $1': '$1 以下',
};
const vi: Dict = {
  "Every noodle gets a score": "Mỗi gói mì đều có điểm",
  "Taste from thousands of reviews, value from real Sydney prices, health from the nutrition panel. Green is great, red is meh.": "Vị từ hàng nghìn đánh giá, giá trị từ giá thật ở Sydney, sức khỏe từ bảng dinh dưỡng. Xanh là tuyệt, đỏ là dở.",
  "Scan any packet": "Quét bất kỳ gói nào",
  "Point at the barcode in the shop to see its score and where it is cheaper. Not in the app yet? Add it in a few taps.": "Hướng vào mã vạch trong cửa hàng để xem điểm và nơi rẻ hơn. Chưa có trong app? Thêm chỉ vài chạm.",
  "Never miss a deal": "Không bỏ lỡ khuyến mãi",
  "Specials from Coles, Aldi, KMall09 and Asian grocers every week. Save a noodle and get told when it is on special.": "Khuyến mãi từ Coles, Aldi, KMall09 và tiệm châu Á mỗi tuần. Lưu mì để được báo khi giảm giá.",
  "Skip": "Bỏ qua",
  "Next": "Tiếp",
  "Let's eat": "Ăn thôi",
  "Welcome": "Chào mừng",
  "Your account": "Tài khoản",
  "Create account": "Tạo tài khoản",
  "Sign in": "Đăng nhập",
  "Sign out": "Đăng xuất",
  "Delete account": "Xóa tài khoản",
  "Tap again to delete for good": "Chạm lần nữa để xóa vĩnh viễn",
  "Display name": "Tên hiển thị",
  "Email": "Email",
  "Password": "Mật khẩu",
  "At least 8 characters.": "Ít nhất 8 ký tự.",
  "Syncing…": "Đang đồng bộ…",
  "Synced": "Đã đồng bộ",
  "Optional. Syncs your saved noodles, list and check-ins across phone and desktop, adds your ratings to the community score, and lets you add missing noodles.": "Không bắt buộc. Đồng bộ mì đã lưu, danh sách và nhật ký giữa điện thoại và máy tính, góp điểm của bạn vào điểm cộng đồng, và cho bạn thêm loại mì còn thiếu.",
  "from {n} people": "từ {n} người",
  "Added by the community": "Cộng đồng thêm vào",
  "Add this noodle": "Thêm loại mì này",
  "Not right? Add this noodle": "Không đúng? Thêm loại mì này",
  "Brand": "Thương hiệu",
  "Flavour / name": "Vị / tên",
  "Where": "Mua ở đâu",
  "Price": "Giá",
  "Packs": "Số gói",
  "Photo of the packet": "Ảnh bao bì",
  "Add noodle": "Thêm mì",
  "Share list": "Chia sẻ danh sách",
  "Clear list": "Xóa danh sách",
  "Shared shopping list": "Danh sách mua được chia sẻ",
  "Add all to my list": "Thêm tất cả vào danh sách",
  "My noodle shopping list": "Danh sách mua mì của tôi",
  "Link copied": "Đã sao chép liên kết",
  "Barcode": "Mã vạch",
  'South Korea': 'Hàn Quốc', China: 'Trung Quốc', Indonesia: 'Indonesia', Malaysia: 'Malaysia', Thailand: 'Thái Lan', 'Hong Kong': 'Hồng Kông', Japan: 'Nhật Bản', Singapore: 'Singapore', Taiwan: 'Đài Loan', Australia: 'Úc', 'Store brand': 'Nhãn siêu thị', Vietnam: 'Việt Nam',
  Home: 'Trang chủ', Explore: 'Khám phá', Scan: 'Quét', Noodles: 'Mì', Me: 'Tôi',
  'Find a noodle, brand or flavour': 'Tìm mì, thương hiệu hoặc vị',
  '{n} ranked · {x} on Sydney shelves': '{n} loại xếp hạng · {x} loại có bán ở Sydney',
  'Deals this week': 'Khuyến mãi tuần này', 'What are you craving?': 'Bạn thèm gì?', 'Noodle of the week': 'Mì của tuần',
  Deal: 'Giảm giá', 'Make it:': 'Cách nấu:', 'a pack': 'một gói', at: 'tại',
  Ranked: 'Xếp hạng', 'All {n}': 'Tất cả {n}', 'Best of': 'Hay nhất', Chart: 'Biểu đồ', Shops: 'Cửa hàng',
  Balanced: 'Cân bằng', Tastiest: 'Ngon nhất', Cheapest: 'Rẻ nhất', Healthiest: 'Lành mạnh nhất', 'Broke student': 'Sinh viên cháy túi',
  'All countries': 'Tất cả quốc gia', 'Deals {n}': 'Giảm giá {n}', Filters: 'Bộ lọc', 'Search brand or flavour': 'Tìm thương hiệu hoặc vị',
  '{n} noodles · ranked by {x}': '{n} loại · xếp theo {x}', 'your mix': 'tùy chỉnh', 'Show {n} noodles': 'Xem {n} loại',
  Great: 'Tuyệt', Good: 'Tốt', OK: 'Tạm', Meh: 'Dở', 'No score': 'Chưa có điểm', Taste: 'Vị', Value: 'Giá trị', Health: 'Sức khỏe',
  '{n} stores': '{n} cửa hàng',
  Save: 'Lưu', Saved: 'Đã lưu', 'Tried it': 'Đã ăn', 'Add to list': 'Thêm vào danh sách', 'On list': 'Trong danh sách', Share: 'Chia sẻ',
  Compare: 'So sánh', 'In compare': 'Đang so sánh', 'Compare with the other one': 'So với gói kia',
  'Compare these two': 'So sánh hai gói này', 'Pick one more to compare': 'Chọn thêm một gói để so sánh', 'Head to head': 'Đối đầu', 'Clear compare': 'Xóa so sánh',
  'Compare prices': 'So sánh giá', 'Per pack, cheapest first': 'Giá mỗi gói, rẻ nhất trước', Cheapest_badge: 'Rẻ nhất',
  'Saw it somewhere? Add the price': 'Thấy ở đâu? Thêm giá', 'Shops near me': 'Cửa hàng gần tôi',
  'Try instead': 'Thử món này', 'Similar, but better': 'Tương tự nhưng ngon hơn', 'Scores higher': 'Điểm cao hơn', 'Cheaper, as good': 'Rẻ hơn, ngon ngang',
  'Which did you like more?': 'Bạn thích gói nào hơn?', 'Too tough, about the same': 'Khó chọn, ngang nhau', 'just tried': 'vừa ăn',
  'Your top noodles': 'Mì yêu thích của bạn', 'Deal alerts': 'Báo giảm giá', 'Where you shop': 'Nơi bạn mua', Look: 'Giao diện', Language: 'Ngôn ngữ',
  'Match phone': 'Theo điện thoại', Light: 'Sáng', Dark: 'Tối', 'Noodle diary': 'Nhật ký mì', Badges: 'Huy hiệu', 'Shopping list': 'Danh sách mua',
  'New badge': 'Huy hiệu mới', 'New version ready': 'Có phiên bản mới', 'Tap to update': 'Chạm để cập nhật',
  'Pull to refresh': 'Kéo để làm mới', 'Let go to refresh': 'Thả để làm mới', 'Checking for deals…': 'Đang xem giảm giá…',
  'Nearest to me': 'Gần tôi nhất', 'Sorted by distance': 'Xếp theo khoảng cách', 'Did you mean': 'Có phải bạn muốn tìm',
  'Price history': 'Lịch sử giá', 'Lowest we\'ve seen': 'Thấp nhất từng thấy',
  'Search: kang shi fu, buldak, cheese': 'Tìm: kang shi fu, buldak, phô mai', '{x} picks': 'Gợi ý {x}',
  Chinese: 'Trung Quốc', Korean: 'Hàn Quốc', Spicy: 'Cay', Cheesy: 'Phô mai', Japanese: 'Nhật Bản', 'Thai & tom yum': 'Thái & tom yum', 'Mi goreng': 'Mì xào', Soupy: 'Có nước', 'Under $1': 'Dưới $1',
};
const ko: Dict = {
  "Every noodle gets a score": "모든 라면에 점수가 있어요",
  "Taste from thousands of reviews, value from real Sydney prices, health from the nutrition panel. Green is great, red is meh.": "맛은 수천 개의 리뷰, 가성비는 시드니 실제 가격, 건강은 영양성분표 기준. 초록은 최고, 빨강은 별로.",
  "Scan any packet": "아무 봉지나 스캔",
  "Point at the barcode in the shop to see its score and where it is cheaper. Not in the app yet? Add it in a few taps.": "매장에서 바코드를 비추면 점수와 더 싼 곳이 나와요. 아직 없나요? 몇 번 탭으로 추가하세요.",
  "Never miss a deal": "할인 놓치지 마세요",
  "Specials from Coles, Aldi, KMall09 and Asian grocers every week. Save a noodle and get told when it is on special.": "매주 Coles, Aldi, KMall09, 아시아 마트 할인 정리. 라면을 저장하면 할인 때 알려드려요.",
  "Skip": "건너뛰기",
  "Next": "다음",
  "Let's eat": "먹으러 가요",
  "Welcome": "환영해요",
  "Your account": "내 계정",
  "Create account": "가입하기",
  "Sign in": "로그인",
  "Sign out": "로그아웃",
  "Delete account": "계정 삭제",
  "Tap again to delete for good": "한 번 더 누르면 영구 삭제",
  "Display name": "닉네임",
  "Email": "이메일",
  "Password": "비밀번호",
  "At least 8 characters.": "8자 이상.",
  "Syncing…": "동기화 중…",
  "Synced": "동기화됨",
  "Optional. Syncs your saved noodles, list and check-ins across phone and desktop, adds your ratings to the community score, and lets you add missing noodles.": "선택 사항. 저장한 라면, 목록, 기록을 휴대폰과 컴퓨터에서 동기화하고, 내 평점을 모두의 점수에 더하며, 없는 라면을 추가할 수 있어요.",
  "from {n} people": "{n}명 평가",
  "Added by the community": "사용자 추가",
  "Add this noodle": "이 라면 추가",
  "Not right? Add this noodle": "아니에요? 이 라면 추가",
  "Brand": "브랜드",
  "Flavour / name": "맛 / 이름",
  "Where": "구매처",
  "Price": "가격",
  "Packs": "개수",
  "Photo of the packet": "포장 사진",
  "Add noodle": "추가",
  "Share list": "목록 공유",
  "Clear list": "목록 비우기",
  "Shared shopping list": "공유된 장보기 목록",
  "Add all to my list": "모두 내 목록에 추가",
  "My noodle shopping list": "내 라면 장보기 목록",
  "Link copied": "링크 복사됨",
  "Barcode": "바코드",
  'South Korea': '한국', China: '중국', Indonesia: '인도네시아', Malaysia: '말레이시아', Thailand: '태국', 'Hong Kong': '홍콩', Japan: '일본', Singapore: '싱가포르', Taiwan: '대만', Australia: '호주', 'Store brand': '마트 브랜드', Vietnam: '베트남',
  Home: '홈', Explore: '탐색', Scan: '스캔', Noodles: '라면', Me: '나',
  'Find a noodle, brand or flavour': '라면, 브랜드, 맛 검색',
  '{n} ranked · {x} on Sydney shelves': '{n}개 순위 · 시드니 판매 {x}개',
  'Deals this week': '이번 주 할인', 'What are you craving?': '뭐가 당겨요?', 'Noodle of the week': '이번 주 라면',
  Deal: '할인', 'Make it:': '만드는 법:', 'a pack': '1봉', at: '',
  Ranked: '순위', 'All {n}': '전체 {n}', 'Best of': '베스트', Chart: '차트', Shops: '매장',
  Balanced: '종합', Tastiest: '맛 최고', Cheapest: '최저가', Healthiest: '건강 최고', 'Broke student': '가난한 학생',
  'All countries': '모든 나라', 'Deals {n}': '할인 {n}', Filters: '필터', 'Search brand or flavour': '브랜드나 맛 검색',
  '{n} noodles · ranked by {x}': '{n}개 · {x} 기준', 'your mix': '내 설정', 'Show {n} noodles': '{n}개 보기',
  Great: '최고', Good: '좋음', OK: '보통', Meh: '별로', 'No score': '점수 없음', Taste: '맛', Value: '가성비', Health: '건강',
  '{n} stores': '매장 {n}곳',
  Save: '저장', Saved: '저장됨', 'Tried it': '먹어봤어요', 'Add to list': '목록에 추가', 'On list': '목록에 있음', Share: '공유',
  Compare: '비교', 'In compare': '비교 중', 'Compare with the other one': '다른 하나와 비교',
  'Compare these two': '두 개 비교하기', 'Pick one more to compare': '하나 더 골라 비교', 'Head to head': '1:1 비교', 'Clear compare': '비교 지우기',
  'Compare prices': '가격 비교', 'Per pack, cheapest first': '1봉 가격, 싼 순서', Cheapest_badge: '최저가',
  'Saw it somewhere? Add the price': '다른 곳에서 봤나요? 가격 추가', 'Shops near me': '근처 매장',
  'Try instead': '대신 이거 어때요', 'Similar, but better': '비슷하지만 더 좋아요', 'Scores higher': '점수 더 높음', 'Cheaper, as good': '더 싸고 비슷해요',
  'Which did you like more?': '어느 쪽이 더 좋았어요?', 'Too tough, about the same': '비슷해요', 'just tried': '방금 먹음',
  'Your top noodles': '내 라면 순위', 'Deal alerts': '할인 알림', 'Where you shop': '자주 가는 매장', Look: '화면', Language: '언어',
  'Match phone': '휴대폰 설정', Light: '라이트', Dark: '다크', 'Noodle diary': '라면 일기', Badges: '배지', 'Shopping list': '장보기 목록',
  'New badge': '새 배지', 'New version ready': '새 버전 준비됨', 'Tap to update': '눌러서 업데이트',
  'Pull to refresh': '당겨서 새로고침', 'Let go to refresh': '놓으면 새로고침', 'Checking for deals…': '할인 확인 중…',
  'Nearest to me': '가까운 순', 'Sorted by distance': '거리순 정렬', 'Did you mean': '이걸 찾으셨나요',
  'Price history': '가격 추이', 'Lowest we\'ve seen': '최저가 기록',
  'Search: kang shi fu, buldak, cheese': '검색: 캉스푸, 불닭, 치즈', '{x} picks': '{x} 추천',
  Chinese: '중국', Korean: '한국', Spicy: '매운맛', Cheesy: '치즈', Japanese: '일본', 'Thai & tom yum': '태국 똠얌', 'Mi goreng': '미고렝', Soupy: '국물', 'Under $1': '$1 이하',
};
const DICTS: Record<Lang, Dict> = { en: { Cheapest_badge: 'Cheapest' }, zh, vi, ko };

function pickDefault(): Lang {
  try { const s = localStorage.getItem('noodle-lang') as Lang | null; if (s && s in DICTS) return s; } catch { /* ignore */ }
  const n = (navigator.language || 'en').toLowerCase();
  return n.startsWith('zh') ? 'zh' : n.startsWith('vi') ? 'vi' : n.startsWith('ko') ? 'ko' : 'en';
}

let current: Lang = typeof window !== 'undefined' ? pickDefault() : 'en';

/** Translate English UI text. Use outside React too (reads the current language). */
export function t(en: string, vars?: Record<string, string | number>): string {
  let s = DICTS[current][en] ?? (en === 'Cheapest_badge' ? 'Cheapest' : en);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Translate recipe text (titles, ingredients, steps). */
export function rt(en: string): string {
  return current === 'en' ? en : RECIPE_TR[en]?.[current] ?? en;
}

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: current, setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);
  current = lang;
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    try { localStorage.setItem('noodle-lang', lang); } catch { /* ignore */ }
  }, [lang]);
  return <Ctx.Provider value={{ lang, setLang: setLangState }}>{children}</Ctx.Provider>;
}

/** Re-render on language change and get t(). */
export function useLang() {
  const c = useContext(Ctx);
  return { ...c, t };
}

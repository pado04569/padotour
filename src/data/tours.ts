import toursData from "./tours.json";

export type Tour = {
  id: string;
  country: string;
  countryCode: string;
  region: string;
  title: string;
  /** 카드용 짧은 제목 (사장님 지시 2026-10-25) — 없으면 카드가 title 을 그대로 쓴다. SEO·상세 H1은 title 유지 */
  displayTitle?: string;
  subtitle?: string;
  nights: number;
  days: number;
  courses: number;
  roundsIncluded: number;
  holes?: number;
  /** 숫자(2·4) 또는 "4인 (2~3인은 추가요금)" 같은 글 — 해석은 lib/peopleCondition.ts */
  minPeople?: number | string;
  /** 일정표·요금표에 적힌 인원별 추가 금액 — {"2": "1인 16,000엔 추가", "3": "1인 4,000엔 추가"} (사장님 11/27) */
  peopleSurcharge?: Record<string, string>;
  /** "2인 1실 기준"처럼 한 숫자로 말할 수 없는 객실 기준 — 있으면 화면·FAQ·문의창에 이 글을 그대로 보여 준다 (11/27) */
  roomBasisNote?: string;
  period?: string;
  hotel?: string;
  hotelDesc?: string;
  golfCourse?: string;
  golfCourseDesc?: string;
  schedule?: { day: string; label: string; desc: string }[];
  highlights: string[];
  includes: string[];
  excludes: string[];
  cancelPolicy?: string[];
  departurePrices?: { date: string; price: number; nights?: number; days?: number }[];
  /** 거래처에 확인한 마감·별도문의 날짜 — 달력에만 표시, 요금 계산·판매 여부에는 쓰지 않는다 (사장님 11/13) */
  closedDates?: { date: string; status: "마감" | "문의" }[];
  /** 날짜별이 아니라 홀수(선택 라운딩량)에 따라 요금이 갈리는 상품용 — 예: 54/72/90홀 3단계 */
  holePriceTiers?: { holes: number; pattern?: string; price: number; label?: string; nights?: number; days?: number; dates?: string[] }[];
  /** holePriceTiers 상품의 실제 출발일(YYYY-MM-DD) — 문의 접수 시 departureDate로 사용.
   *  단계에 nights가 있으면(박수별 요금 상품) departurePrices에서 그 박수의 출발일을 골라 쓴다. */
  holePriceDepartureDate?: string;
  price: string;
  image: string;
  images?: string[];
  productSummary?: string;
  hotelImages?: string[];
  courseImages?: string[];
  badge?: string;
  departure: "incheon" | "busan" | "cheongju" | "daegu" | "both";
  /** 검색엔진용 서술형 한 줄 소개 (제목 아래 렌더링, meta description으로도 사용) */
  seoIntro?: string;
  /** 검색엔진용 키워드 태그 목록 (상품 구성 아래 회색 텍스트로 렌더링) */
  seoKeywords?: string[];
  priceUpdatedDate?: string;
};

// 인도네시아(바탐·빈탄)는 자료에 'indonesia'로 적힌 것이 섞여 있어 메뉴·검색에서 빠졌다 → '기타'로 묶는다 (사장님 12/10)
// 등급(고품격·VIP)이 짧은 이름에만 있으면 긴 상품명에도 넣는다 — 긴 상품명이 예약문의 알림에 그대로 가서
// 고품격 문의가 일반 상품처럼 보였다 (대구 라오스 1,529,000원, 사장님 12/10)
function withGrade(t: Tour): Tour {
  const grade = ["고품격", "VIP"].find((g) => t.displayTitle?.includes(g) && !t.title.includes(g));
  return grade ? { ...t, title: t.title.replace("골프여행 ", `골프여행 ${grade} `) } : t;
}

const allTours: Tour[] = (toursData as Tour[]).map(withGrade).map((t) => (t.countryCode === "indonesia" ? { ...t, countryCode: "other" } : t));

// 출발일이 모두 지난 상품(=예약 불가능한 상품)은 자동으로 목록에서 제외
function isTourActive(tour: Tour): boolean {
  // 출발일이 전부 마감(closedDates만 남음)이면 끝난 상품으로 본다 — 지정일 하나뿐인 특가가 마감된 경우(하노이 피닉스 12/27, 사장님 2026-12-06)
  if (!tour.departurePrices || tour.departurePrices.length === 0) return !(tour.closedDates?.length && tour.closedDates.every((c) => c.status === "마감"));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return tour.departurePrices.some((dp) => new Date(dp.date) >= today);
}

// 대표 요금(price)은 남은 출발일 중 최저가로 맞춘다 — 싼 출발일이 지나도 옛 값이 남아
// 카드·상세·검색 제목에 실제보다 싸게 보였다 (하이난 미션힐스 690,000 ↔ 실제 770,000 등 10개, 2026-10-22)
function withLivePrice(tour: Tour): Tour {
  // 빌드 서버는 UTC라 한국 날짜로 비교한다 (자정~오전 9시 빌드 때 어제 출발일이 남던 문제, 2026-12-23)
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const left = (tour.departurePrices ?? []).filter((dp) => dp.date >= today && dp.price > 0);
  if (left.length === 0 || !/\d/.test(tour.price)) return tour;
  const low = Math.min(...left.map((dp) => dp.price));
  return { ...tour, price: tour.price.replace(/[\d,]+/, low.toLocaleString("ko-KR")) };
}

export const tours: Tour[] = allTours.filter(isTourActive).map(withLivePrice);
// 출발일이 끝난 상품 — 목록에는 안 보이고, 옛 주소로 들어오면 같은 지역으로 넘긴다 (lib/endedTourRedirect.ts)
export const endedTours: Tour[] = allTours.filter((t) => !isTourActive(t));

export const countries = [
  { code: "all", label: "전체" },
  { code: "japan", label: "일본" },
  { code: "china", label: "중국" },
  { code: "thailand", label: "태국" },
  { code: "vietnam", label: "베트남" },
  { code: "malaysia", label: "말레이시아" },
  { code: "philippines", label: "필리핀" },
  // 괌·사이판·라오스·대만·캄보디아·인도네시아 — 위쪽 메뉴의 '기타'와 같게 (사장님 12/10)
  { code: "other", label: "기타" },
];

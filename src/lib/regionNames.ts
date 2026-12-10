// 지역 이름 표기·합치기 — 상품 데이터를 싣지 않는 작은 모듈.
// 머리말 메뉴(navRegions)와 첫 화면 검색(HomeSearch, 브라우저)이 같이 쓴다 (2026-10-25)

// 메뉴에 보일 이름 (데이터 지역 이름 → 메뉴 이름). 없으면 지역 이름 그대로
// 칸 주소(키)는 그대로 두고 글자만 줄여 보일 이름 — 목록 화면·메뉴·첫 화면 검색이 같이 쓴다 (사장님 지시 2026-11-16 "하노이·하롱·하이퐁")
export const REGION_SHORT: Record<string, string> = {
  "하노이/하롱베이/하이퐁": "하노이·하롱·하이퐁",
};
export const shortRegion = (key: string) => REGION_SHORT[key] ?? key;

export const REGION_LABELS: Record<string, string> = {
  ...REGION_SHORT,
  샤먼: "샤먼(하문)",
  청도: "청도(칭다오)",
  하이난: "하이난(해남도)",
  마나도: "마나도(인도네시아)",
  // '기타' 안의 지역은 나라 이름을 같이 보여 준다 (사장님 12/10)
  비엔티안: "비엔티안(라오스)",
  가오슝: "가오슝(대만)",
  씨엠립: "씨엠립(캄보디아)",
  바탐: "바탐(인도네시아)",
};

// 메뉴에서 한 칸으로 합칠 지역 (데이터 지역 이름 → 메뉴 칸). 칸 주소의 "방콕/파타야" 는 /tours 에서 둘 중 하나만 맞아도 보여 준다
export const REGION_MERGE: Record<string, string> = {
  방콕: "방콕/파타야",
  파타야: "방콕/파타야",
  // 북부 베트남은 하노이에서 하롱베이·하이퐁으로 같이 다니는 일정이 많아 한 칸으로 (사장님 지시 2026-11-16)
  하노이: "하노이/하롱베이/하이퐁",
  하롱베이: "하노이/하롱베이/하이퐁",
  하이퐁: "하노이/하롱베이/하이퐁",
  "하롱·하이퐁": "하노이/하롱베이/하이퐁",
  "하노이/하이퐁": "하노이/하롱베이/하이퐁",
}; // 사장님 지시 2026-10-13

/** 상품의 region("방콕/파타야"·"후쿠오카")을 검색 칸 이름들로 — 한 상품은 한 칸에 한 번만 */
export function regionKeys(region: string | undefined): string[] {
  const out = new Set<string>();
  for (const part of (region ?? "").split("/").map((x) => x.trim()).filter(Boolean)) out.add(REGION_MERGE[part] ?? part);
  return [...out];
}

export const regionLabel = (key: string) => REGION_LABELS[key] ?? key;

// '기타'에 어떤 나라가 들어 있는지 — 지역 이름 → 나라 (사장님 12/10 "대구는 라오스가 없더라")
const OTHER_COUNTRY: [region: string, country: string][] = [
  ["괌", "괌"], ["사이판", "사이판"], ["비엔티안", "라오스"], ["가오슝", "대만"],
  ["씨엠립", "캄보디아"], ["바탐", "인도네시아"], ["마나도", "인도네시아"],
];
export function otherCountries(regionKeysHere: string[]): string[] {
  return [...new Set(OTHER_COUNTRY.filter(([r]) => regionKeysHere.includes(r)).map(([, c]) => c))];
}

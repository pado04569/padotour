// 예약문의 알림에 붙이는 "홈페이지 출발일 요금" — 사장님 2026-12-18: 견적가와 홈페이지 금액이 다른 경우를 바로 확인하려고.
// 상품 ID·출발일(YYYY-MM-DD)로 tours.json 의 departurePrices 에서 그날 1인 요금을 찾는다. 못 찾으면 빈 문자열(알림은 그대로 간다).
// 박수가 섞인 상품은 항목마다 nights 가 있어, 문의가 박수를 보내면 같은 박수만 본다.
type Entry = { date: string; price: number; nights?: number };

export async function departurePriceText(tourId: unknown, departureDate: unknown, nights?: unknown): Promise<string> {
  try {
    if (typeof tourId !== "string" || typeof departureDate !== "string") return "";
    const date = departureDate.slice(0, 10);
    const tours = (await import("@/data/tours.json")).default as unknown as { id: string; departurePrices?: Entry[] }[];
    const tour = tours.find((t) => t.id === tourId);
    let hits = (tour?.departurePrices ?? []).filter((p) => p.date === date && Number.isFinite(p.price));
    const n = Number(nights);
    if (hits.length > 1 && Number.isFinite(n)) {
      const same = hits.filter((p) => p.nights === n);
      if (same.length) hits = same;
    }
    const prices = [...new Set(hits.map((p) => p.price))];
    return prices.map((p) => `${p.toLocaleString("ko-KR")}원`).join(" / ");
  } catch (e) {
    console.error("출발일 요금 조회 실패:", e);
    return "";
  }
}

// 출발일 없이("미정") 들어온 문의를 막는다 — 사장님 2026-12-29. 달력에 출발일이 있는 상품만 해당(날짜를 고를 수 없는 상품은 그대로 받는다).
export async function dateRequired(tourId: unknown, departureDate: unknown): Promise<boolean> {
  try {
    if (typeof departureDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(departureDate)) return false;
    if (typeof tourId !== "string") return false;
    const tours = (await import("@/data/tours.json")).default as unknown as { id: string; departurePrices?: Entry[] }[];
    return Boolean(tours.find((t) => t.id === tourId)?.departurePrices?.length);
  } catch {
    return false;
  }
}

// 판매가 끝난 상품으로 들어온 문의를 막는다 — 판매 중지 전에 열어 둔 옛 화면에서 제출하는 경우 (사장님 2026-12-31).
// 끝난 상품 기준은 src/data/tours.ts isTourActive 와 같다: 달력이 비면 마감만 남았을 때, 달력이 있으면 남은 출발일이 없을 때.
// 모르는 상품 ID는 막지 않는다(상품 ID 없는 문의 등).
export async function tourEnded(tourId: unknown): Promise<boolean> {
  try {
    if (typeof tourId !== "string") return false;
    type T = { id: string; departurePrices?: Entry[]; closedDates?: { date: string; status: string }[] };
    const tours = (await import("@/data/tours.json")).default as unknown as T[];
    const tour = tours.find((t) => t.id === tourId);
    if (!tour) return false;
    const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    const dp = tour.departurePrices ?? [];
    if (dp.length === 0) return Boolean(tour.closedDates?.length && tour.closedDates.every((c) => c.status === "마감"));
    return !dp.some((p) => p.date >= today);
  } catch {
    return false;
  }
}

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

/**
 * 상품 상단 '출발 기간' 칩 — 날짜를 늘어놓은 period 글 전용.
 *
 * 왜: 칩은 월까지만 적는데(디자인 규정 10/25), 날짜 나열에서 '일'만 지우면
 * "2027년 1월·12일·14일 출발", "2026년 12월 · 12월 · 12월 출발"처럼 깨졌다 (2026-12-01 검토).
 * 날짜 나열이면 남은 출발일의 달 범위를 돌려주고, 그 밖의 글(기간 "~" 등)은 undefined — 원래 방식대로 처리한다.
 */
export function monthRangeForDateList(
  text: string,
  departurePrices: readonly { date: string }[] | undefined,
  now = new Date(),
): string | undefined {
  // "~" 가 있으면 기간 글이다. 나열은 가운뎃점·쉼표와 날짜(○일)가 함께 있다
  if (text.includes("~") || !/[·,]/.test(text) || !/\d\s*일(?!요)|\d\/\d/.test(text)) return undefined;
  const today = new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const months = (departurePrices ?? []).map((d) => d.date).filter((d) => d >= today).sort().map((d) => d.slice(0, 7));
  if (!months.length) return undefined;
  const label = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;
  const first = months[0];
  const last = months[months.length - 1];
  if (first === last) return label(first);
  // 같은 해면 뒤의 연도는 생략 — "2027년 1월 ~ 3월"
  const tail = first.slice(0, 4) === last.slice(0, 4) ? `${Number(last.slice(5, 7))}월` : label(last);
  return `${label(first)} ~ ${tail}`;
}

/**
 * 상품 상단 '홀 수' 칩 — tours.json holes 글에서 짧은 한 마디를 만든다.
 *
 * 왜 따로: 예전에는 글에서 처음 나온 'N홀'에 무조건 '총'을 붙여 무제한 상품이 "총 18홀",
 * "18홀 x 3회"가 "총 18홀", "54~72홀"이 "총 72홀"로 보였다 (11/29 검토).
 * 원칙: 합계라고 확실히 말할 수 있을 때만 '총'. 애매하면 라운드 수로 말하고, 홀 수를 지어내지 않는다.
 */
export function holesChip(holes: unknown, roundsIncluded: unknown): string {
  // roundsIncluded 는 숫자이거나 "3" 같은 글이다 ("무제한"은 숫자가 아니다)
  const rounds = /^\d+$/.test(String(roundsIncluded)) ? Number(roundsIncluded) : null;
  const raw = String(holes ?? (rounds != null ? `${rounds * 18}홀` : ""));
  const head = raw.split("\n")[0].trim();

  // "총 N홀"이 여러 번이면 가장 큰 값이 합계다 — "무료 9홀 3회(총 27홀) (총 90홀)". 첫 줄에 있으면 첫 줄만 본다
  const totalIn = /총\s*\d+\s*홀/.test(head) ? head : raw;
  const totals = [...totalIn.matchAll(/총\s*(\d+)\s*홀/g)].map((m) => Number(m[1]));
  if (totals.length) {
    const n = Math.max(...totals);
    return new RegExp(`최대\\s*총\\s*${n}\\s*홀`).test(totalIn) ? `최대 ${n}홀` : `총 ${n}홀`;
  }

  // 앞의 "3박4일 "·"화·목 2박 " 은 홀 수 판단에서 뺀다
  const lead = head.replace(/^(?:[월화수목금토일·]+\s+)?\d+\s*박(?:\s*\d+\s*일)?\s*(?=(?:하루\s*)?(?:최대\s*)?\d)/, "");

  const cap = lead.match(/^(하루\s*)?최대\s*(\d+)\s*홀/);
  if (cap) return `${cap[1] ? "하루 최대" : "최대"} ${cap[2]}홀`;

  const range = lead.match(/^(\d+)\s*(?:홀)?\s*[~∼]\s*(\d+)\s*홀/);
  if (range) return `${range[1]}~${range[2]}홀`;

  // 글이 홀 수로 시작하면 그 숫자가 기준이다
  const first = lead.match(/^(\d+)\s*홀/);
  if (first) {
    const rest = lead.slice(first[0].length);
    if (/^\s*(?:~|이상)/.test(rest)) return `${first[1]}홀 이상`;
    if (/^\s*무제한/.test(rest)) return "무제한 라운드";
    if (/^\s*\/\s*일/.test(rest)) return `하루 ${first[1]}홀`;
    // "54홀 + 서비스 54홀"은 서비스를 합계에 섞지 않고 그대로 보여 준다
    const bonus = rest.match(/^\s*\+\s*서비스\s*(\d+)\s*홀/);
    if (bonus) return `${first[1]}홀+서비스 ${bonus[1]}홀`;
    // "18홀 x 3회" / "27홀 x 2회 + 18홀 x 1회" 는 곱해서 더한다
    const flat = lead.replace(/\([^()]*\)/g, " ").split(" · ")[0].trim();
    // "18홀 + 27홀 + 27홀" 은 더한다
    const adds = flat.split("+").map((p) => p.trim().match(/^(\d+)\s*홀$/));
    if (adds.length > 1 && adds.every(Boolean)) return `총 ${adds.reduce((s, m) => s + Number(m![1]), 0)}홀`;
    const term = /(\d+)\s*홀\s*[x×*]\s*(\d+)\s*(?:회|일)?/;
    if (term.test(flat)) {
      const parts = flat.split("+").map((p) => p.trim().match(new RegExp(`^${term.source}$`)));
      if (parts.every(Boolean)) return `총 ${parts.reduce((s, m) => s + Number(m![1]) * Number(m![2]), 0)}홀`;
      return rounds != null ? `${rounds}라운드` : head;
    }
    return `총 ${first[1]}홀`;
  }

  if (/무제한|원하는 만큼/.test(head)) return "무제한 라운드";

  // "1일 36홀 × 3일 (108홀)" — 곱한 값이 글에 적혀 있을 때만 합계로 말한다
  const perDay = head.match(/^(?:매일|1일|일)\s*(\d+)\s*홀/);
  if (perDay) {
    const days = head.match(/[x×*]\s*(\d+)\s*일/);
    const sum = days ? Number(perDay[1]) * Number(days[1]) : 0;
    return sum && raw.includes(`${sum}홀`) ? `총 ${sum}홀` : `하루 ${perDay[1]}홀`;
  }

  // 홀 수가 글 중간에만 있으면(하루·골프장별 홀 수) 합계처럼 보이지 않게 라운드 수로 말한다
  const mid = head.match(/(\d+)\s*홀/);
  if (mid) {
    if (new RegExp(`하루\\s*최대\\s*${mid[1]}\\s*홀`).test(head)) return `하루 최대 ${mid[1]}홀`;
    return rounds != null ? `${rounds}라운드` : head;
  }
  // 홀 수가 없는 글("9/28까지 출발")은 칩에 쓰지 않는다. "0+27+27+18"처럼 숫자 합 표기는 그대로 둔다
  return rounds != null && /출발/.test(head) ? `${rounds}라운드` : head;
}

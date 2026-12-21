import { NextRequest, NextResponse } from "next/server";
import { getRedis } from "@/lib/redis";
import { INQUIRY_QUEUE_KEY } from "@/lib/inquiryQueue";
import tours from "@/data/tours.json";

// 사장님 PC 의 골프문의 엑셀 기재 프로그램(os-interview\상태판\inquiry_to_excel.py)이 쓴다.
// 관리자 비밀번호가 맞을 때만 열린다. 손님 연락처가 들어 있어 비밀번호 없이는 아무것도 주지 않는다.
//   {action:"list"} → 대기 중인 문의(오래된 순)
//   {action:"ack", ids:[...]} → 엑셀에 적은 문의를 대기열에서 지운다
export async function POST(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || req.headers.get("x-admin-password") !== pw) {
    return NextResponse.json({ error: "권한 없음" }, { status: 401 });
  }
  const redis = getRedis();
  if (!redis) return NextResponse.json({ error: "저장소 없음" }, { status: 503 });
  const body = await req.json().catch(() => null);

  const raws = await redis.lrange(INQUIRY_QUEUE_KEY, 0, -1);
  const parsed = raws
    .map((raw) => {
      try {
        return { raw, v: JSON.parse(raw) as Record<string, unknown> };
      } catch {
        return null;
      }
    })
    .filter((x): x is { raw: string; v: Record<string, unknown> } => !!x);

  if (body?.action === "ack" && Array.isArray(body.ids)) {
    const ids = new Set(body.ids.map(String));
    let removed = 0;
    for (const { raw, v } of parsed) {
      if (ids.has(String(v.id))) removed += await redis.lrem(INQUIRY_QUEUE_KEY, 0, raw);
    }
    return NextResponse.json({ ok: true, removed });
  }

  const byId = new Map((tours as { id: string; region?: string; departure?: string; displayTitle?: string }[]).map((t) => [t.id, t]));
  const items = parsed
    .map(({ v }) => {
      const t = typeof v.tourId === "string" ? byId.get(v.tourId) : undefined;
      return { ...v, region: t?.region ?? "", departure: t?.departure ?? "", displayTitle: t?.displayTitle ?? "" };
    })
    .reverse();
  return NextResponse.json({ ok: true, items });
}

"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import SelectChevron from "@/components/SelectChevron";
import { PEOPLE_OPTIONS, PEOPLE_MAX_LABEL, isValidPhone, phoneHint } from "@/lib/inquiryForm";
import { peopleOptionsFor, peopleAllowed, selectionInfo, shortPeopleNotice, type PeopleCondition } from "@/lib/peopleCondition";
import { onTourDate, onInquiryOpen, requestCalendarFocus, type TourDateSel } from "@/lib/tourBooking";
import { IconCalendarDays, IconClipboard, IconCircleCheck, IconPhone, IconUsers, IconChat } from "@/components/icons/MenuIcons";

// 상세페이지 문의 패널 (사장님 작업지시 2026-10-25)
//  - PC: 오른쪽에 스크롤을 따라오는 패널 하나로 문의를 통합 (달력 안 입력창·하단 긴 문의 박스 대체)
//  - 휴대폰: 아래 고정 바 — 날짜 선택 전 "출발일·요금 확인", 선택 후 "예약문의"
//  - 인원 곱한 합계는 표시하지 않는다(1인 요금만). 접수는 기존 /api/inquiry 그대로 재사용.

type Props = {
  tourId: string;
  tourTitle: string;
  nights: string | number;
  days: string | number;
  /** 인원 조건 해석 결과(lib/peopleCondition.ts) — 최소 출발 인원·요금 기준·추가요금 */
  peopleCond: PeopleCondition;
  /** 요금의 객실 기준 (2인 1실 / 1인 1실) */
  roomText: string;
  /** 오늘 이후 가장 가까운 출발일 (패널 기본값) — 없으면 날짜 미선택 상태로 시작 */
  defaultSel: TourDateSel;
  /** 날짜별 요금 데이터가 없는 상품(요금 문의) 여부 */
  priceText: string; // "1,199,000원" 같은 시작 요금 글자 (날짜 미선택 때 "...부터"로 표시)
  hasCalendar: boolean;
};

const fmtWon = (p: number) => p.toLocaleString("ko-KR") + "원";
const fmtDate = (ds: string) => {
  const [y, m, d] = ds.split("-").map(Number);
  return `${m}월 ${d}일`;
};

export default function InquiryDock({ tourId, tourTitle, nights, days, peopleCond, roomText, defaultSel, priceText, hasCalendar }: Props) {
  const minPeople = peopleCond.minDeparture ?? undefined;
  const options = peopleOptionsFor(peopleCond, PEOPLE_OPTIONS); // 1인 출발이 적힌 상품만 1명부터
  const [sel, setSel] = useState<TourDateSel>(defaultSel);
  const [people, setPeople] = useState(String(minPeople != null && minPeople > 2 ? minPeople : 2));
  const [peopleNotice, setPeopleNotice] = useState("");
  const [modal, setModal] = useState(false);
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const needDateRef = useRef(false);
  useEffect(() => onTourDate((s) => { setSel(s); setSent(false); }), []);
  // 목록에서 검색한 인원(?people=)을 이어받는다. 최소 출발 인원보다 적으면 조용히 바꾸지 않고 이유를 알려 준다 (사장님 A안 10/25, 챗GPT 감사 10/27)
  useEffect(() => {
    const n = Number(new URLSearchParams(window.location.search).get("people"));
    if (!Number.isInteger(n) || n < 1) return;
    if (options.includes(n) && peopleAllowed(peopleCond, n)) { setPeople(String(n)); return; }
    const short = shortPeopleNotice(peopleCond, n);
    if (short && minPeople != null) { setPeople(String(minPeople)); setPeopleNotice(short); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 달력 요약칸의 '예약문의'를 누르면 바로 입력 창 (사장님 지시 10/25)
  useEffect(() => onInquiryOpen(() => { if (needDateRef.current) { goCalendar(); return; } setModal(true); if (!openedOnce.current) { openedOnce.current = true; track("inquiry_open", { item_name: tourTitle, method: "panel" }); } }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // 휴대폰 고정 바가 카카오 채팅 버튼을 가리지 않게 — 바 높이만큼 올린다 (지시서 6)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const apply = () => {
      document.querySelectorAll<HTMLElement>("[data-kakao-float]").forEach((el) => {
        if (mq.matches) el.style.setProperty("bottom", "196px", "important");
        else el.style.removeProperty("bottom");
      });
      // 꼬리말 끝(사업자 정보)이 고정 바에 영구히 가리지 않게 — 상세 화면에서만 바 높이만큼 아래 여백 (2026-10-25)
      const ft = document.querySelector<HTMLElement>("footer");
      if (ft) {
        if (mq.matches) ft.style.paddingBottom = "190px";
        else ft.style.removeProperty("padding-bottom");
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      document.querySelectorAll<HTMLElement>("[data-kakao-float]").forEach((el) => el.style.removeProperty("bottom"));
      document.querySelector<HTMLElement>("footer")?.style.removeProperty("padding-bottom");
    };
  }, []);

  const selNights = sel?.nights ?? nights;
  const selDays = sel?.days ?? days;
  const daysNum = Number(selDays);
  const returnDate = sel && Number.isFinite(daysNum) && daysNum > 0 ? (() => {
    const d = new Date(sel.date);
    d.setDate(d.getDate() + daysNum - 1);
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  })() : null;

  const openedOnce = useRef(false);
  const startedOnce = useRef(false);
  const submittingRef = useRef(false);
  const needDate = hasCalendar && !sel;
  needDateRef.current = needDate; // 출발일을 고를 수 있는데 아직 안 골랐으면 문의 창 대신 달력으로 (사장님 2026-12-29)
  const openModal = () => {
    if (needDate) { goCalendar(); return; }
    setModal(true);
    if (!openedOnce.current) {
      openedOnce.current = true;
      track("inquiry_open", { item_name: tourTitle, method: "panel" });
    }
  };
  const markStart = (field: "people" | "phone") => {
    if (startedOnce.current) return;
    startedOnce.current = true;
    track("inquiry_start", { item_name: tourTitle, first_field: field, method: "panel" });
  };
  const goCalendar = () => { document.getElementById("departure")?.scrollIntoView({ behavior: "smooth", block: "start" }); requestCalendarFocus(); };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (needDate || !isValidPhone(phone) || !agreed || submittingRef.current) return;
    submittingRef.current = true;
    setSending(true);
    try {
      const res = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tourId,
          tourTitle,
          departureDate: sel?.date ?? "미정",
          nights: selNights,
          days: selDays,
          people,
          phone: phone.trim(),
          agreedPrivacy: true,
        }),
      });
      if (res.ok) {
        setSent(true);
        track("generate_lead", { item_name: tourTitle, people: Number(people), method: "panel" });
      } else {
        track("inquiry_fail", { item_name: tourTitle, reason: `status_${res.status}`, method: "panel" });
        alert("전송 중 오류가 발생했습니다. 전화(010-5301-5250)로 문의해 주세요.");
      }
    } catch {
      track("inquiry_fail", { item_name: tourTitle, reason: "network", method: "panel" });
      alert("전송 중 오류가 발생했습니다. 전화(010-5301-5250)로 문의해 주세요.");
    } finally {
      submittingRef.current = false;
      setSending(false);
    }
  }

  const hasPrice = /원/.test(priceText); // "문의"뿐인 상품(요금 데이터 없음)은 요금 문의로
  const priceBlock = sel ? (
    <>
      <p className="leading-none text-slate-900"><b className="text-[28px] font-black text-red-600">{fmtWon(sel.price)}</b> <span className="text-[14px] font-semibold">(1인요금)</span></p>
      <p className="text-[12px] text-slate-600 mt-1.5">성인 · {roomText} · 유류할증료 포함</p>
    </>
  ) : (
    <>
      {hasPrice ? (
        <p className="leading-none text-slate-900"><b className="text-[24px] font-black text-red-600">{priceText}</b><span className="text-[15px] font-bold">부터</span> <span className="text-[14px] font-semibold">(1인요금)</span></p>
      ) : (
        <p className="text-[22px] leading-none font-black text-red-600">요금 문의</p>
      )}
      <p className="text-[12px] text-slate-600 mt-1.5">성인 · {roomText}{hasCalendar ? " · 출발일을 선택하면 날짜별 요금이 보여요" : " · 요금은 문의해 주세요"}</p>
    </>
  );

  // 선택 인원에 맞는 요금 기준·추가요금 안내 — PC 패널·휴대폰 하단 바·문의창이 같은 글을 쓴다. 금액은 합산하지 않는다
  const peopleNum = Number(people);
  const info = selectionInfo(peopleCond, peopleNum);
  const airfareShort = Boolean(peopleCond.airfareText) && peopleCond.airfareBasis != null && peopleNum < peopleCond.airfareBasis;
  const peopleLines = [
    peopleCond.basisText,
    info ? `선택 인원(${people}명)은 ${info.label} · ${info.lines.join(" · ")}` : "",
    peopleCond.airfareText,
    info?.label === "추가요금 별도" ? "위 금액에는 인원별 추가요금이 반영되지 않았어요" : info ? "위 금액은 인원별 요금 확인 전 기준이에요" : airfareShort ? "위 금액에는 소인원 항공 운임이 반영되지 않았어요" : "",
  ].filter(Boolean);
  const peopleBlock = peopleLines.length > 0 ? (
    <div className="mt-2 space-y-0.5 text-[12px] text-slate-600 break-keep">
      {peopleLines.map((l) => <p key={l}>{l}</p>)}
    </div>
  ) : null;
  const barNote = info ? `${people}명 ${info.label}` : peopleCond.basisText;

  const peopleSelect = (
    <>
    <div className="relative">
      <select
        value={people}
        onChange={(e) => { markStart("people"); setPeople(e.target.value); }}
        aria-label="문의 인원"
        className="w-full appearance-none border-[1.5px] border-slate-300 rounded-xl pl-9 pr-9 py-3.5 text-[17px] font-bold bg-white focus:outline-none focus:border-brand-blue"
      >
        {options.map((n) => (
          <option key={n} value={n} disabled={minPeople != null && n < minPeople}>
            성인 {PEOPLE_MAX_LABEL(n)}{minPeople != null && n < minPeople ? " · 예약불가" : ""}
          </option>
        ))}
      </select>
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"><IconUsers className="w-[18px] h-[18px]" /></span>
      <SelectChevron />
    </div>
    {peopleNotice && <p className="mt-1.5 text-[12px] font-semibold text-amber-700 break-keep">{peopleNotice}</p>}
    </>
  );

  return (
    <div className="lg:h-full">
      {/* PC 오른쪽 패널 — 머리말(sticky top-0)과 겹치지 않게 아래로 띄운다 */}
      <aside className="hidden lg:block sticky top-32 rounded-2xl border border-slate-200 bg-white shadow-sm p-5" aria-label="예약 문의 패널">
        <h2 className="text-[17px] font-black text-slate-900 mb-3">선택한 여행 일정</h2>
        {/* 날짜를 바꾸려고 누르는 손님이 많아 출발일 달력으로 이동 (클래리티 10/29) */}
        {/* 달력이 없는 상품은 갈 곳이 없어 눌러도 반응이 없었다 — 예약문의 창을 연다 (클래리티 11/19 클락 카니빌) */}
        <div role="button" tabIndex={0} aria-label={hasCalendar ? undefined : "예약문의 창 열기"} onClick={hasCalendar ? goCalendar : openModal} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (hasCalendar ? goCalendar : openModal)(); } }} className="cursor-pointer rounded-xl bg-soft-blue hover:bg-blue-100 px-3.5 py-3 text-[14px] font-bold text-slate-800 space-y-1 transition-colors">
          {sel ? (
            <>
              <p className="flex items-center gap-2"><IconCalendarDays className="w-[18px] h-[18px] text-brand-blue" />{fmtDate(sel.date)} 출발 · {selNights}박 {selDays}일</p>
              {returnDate && <p className="pl-[26px] text-slate-600 font-semibold">{returnDate} 귀국</p>}
            </>
          ) : (
            <p className="flex items-center gap-2 text-slate-600"><IconCalendarDays className="w-[18px] h-[18px] text-brand-blue" />{hasCalendar ? "왼쪽 달력에서 출발일을 선택해 주세요" : "출발일은 문의 시 함께 안내드려요"}</p>
          )}
        </div>

        <p className="text-[13px] font-bold text-slate-600 mt-4 mb-1.5">문의 인원</p>
        {peopleSelect}

        {/* 날짜 고르기 전 요금·안내 글("출발일을 선택하면 날짜별 요금이 보여요")을 누르는 손님이 있어 달력으로 이동 (클래리티 11/11) */}
        {!sel && hasCalendar ? (
          <div role="button" tabIndex={0} aria-label="출발일 달력으로 이동" onClick={goCalendar} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goCalendar(); } }} className="mt-4 cursor-pointer">{priceBlock}</div>
        ) : (
          <div className="mt-4">{priceBlock}</div>
        )}
        {peopleBlock}
        <button type="button" onClick={() => document.getElementById("extra-costs")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-brand-blue underline underline-offset-2 hover:text-blue-800">
          현지 별도 비용 보기
        </button>

        <button type="button" onClick={openModal} className="mt-4 w-full min-h-12 rounded-xl bg-brand-blue hover:bg-blue-700 text-white text-[16px] font-black transition-colors">
          이 일정으로 예약문의
        </button>
        <p className="text-[12px] text-slate-600 text-center mt-2 break-keep">문의 접수 후 예약 가능 여부 확인 후 견적서 전달드립니다.</p>
        <a href="tel:010-5301-5250" className="mt-2 w-full min-h-11 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-[14px] font-bold flex items-center justify-center gap-1.5">
          <IconPhone className="w-4 h-4 text-brand-blue" />전화문의 010-5301-5250
        </a>
        {/* 카카오 채널 문의 — 떠다니는 버튼과 같은 채널, 패널 안에도 노란 버튼으로 (사장님 지시 10/25) */}
        <a href="https://pf.kakao.com/_bxoxnXxj/chat" target="_blank" rel="noopener noreferrer" className="mt-2 w-full min-h-11 rounded-xl bg-[#FAE100] hover:bg-[#F0D600] text-[#191919] text-[14px] font-bold flex items-center justify-center gap-1.5">
          <IconChat className="w-4 h-4" />카카오톡 문의
        </a>
      </aside>

      {/* 휴대폰 아래 고정 바 — 달력이 이미 보일 때 눌러도 반응이 보이게 달력 강조까지 (클래리티 11/19 사가 타쿠) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-slate-200 px-4 pt-9 pb-[max(52px,calc(env(safe-area-inset-bottom)+34px))] shadow-[0_-4px_14px_rgba(15,40,70,0.08)]">
        <div className="flex items-center gap-3">
          <div className="min-w-0 cursor-pointer" onClick={sel || !hasCalendar ? openModal : goCalendar}>
            <p className="text-[13px] text-slate-500 leading-none mb-2">{sel ? `1인 요금 · ${fmtDate(sel.date)} 출발 · 성인 ${people}명` : "1인 최저 요금"}</p>
            <p className="text-[24px] leading-none font-black text-red-600 whitespace-nowrap">{sel ? fmtWon(sel.price) : hasPrice ? `${priceText}부터` : "요금 문의"}</p>
            {barNote && <p className="text-[11px] text-slate-500 mt-1.5 leading-tight break-keep max-w-[150px]">{barNote}</p>}
          </div>
          {sel || !hasCalendar ? (
            <button type="button" onClick={openModal} className="flex-1 min-h-[88px] rounded-2xl bg-brand-blue text-white text-[21px] font-black">예약문의</button>
          ) : (
            <button type="button" onClick={goCalendar} className="flex-1 min-h-[88px] rounded-2xl bg-emerald-600 text-white text-[21px] font-black">출발일·요금 확인</button>
          )}
        </div>
      </div>

      {/* 문의 입력 창 — 닫아도 선택 조건은 그대로 남는다 */}
      {modal && (
        <div role="dialog" aria-modal="true" aria-label="예약 문의" className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center" onClick={() => setModal(false)}>
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 pb-8 min-h-[86vh] sm:min-h-0 max-h-[94vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <h3 className="text-[21px] font-black text-slate-900">예약 문의</h3>
              <button type="button" onClick={() => setModal(false)} aria-label="닫기" className="w-9 h-9 -mr-1.5 -mt-1.5 rounded-full hover:bg-slate-100 text-slate-500 text-lg font-bold">✕</button>
            </div>
            {sent ? (
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 text-center">
                <div className="flex justify-center mb-2 text-emerald-600"><IconCircleCheck className="w-8 h-8" /></div>
                <p className="font-black text-blue-800 text-base">문의 접수 완료!</p>
                <p className="text-sm text-gray-600 mt-1">담당자가 카카오톡으로 견적서를 보내드립니다.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-3.5">
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5 text-[15px] text-slate-700 space-y-1 break-keep">
                  <p className="font-bold text-slate-900 line-clamp-2">{tourTitle}</p>
                  <p>{sel ? `${fmtDate(sel.date)} 출발 · ${selNights}박 ${selDays}일${returnDate ? ` · ${returnDate} 귀국` : ""}` : (hasCalendar ? "출발일을 먼저 선택해 주세요" : "출발일 미정 (상담 때 함께 정해요)")}</p>
                  {sel && <p className="font-bold text-slate-700">선택일 1인 요금 <b className="text-red-600">{fmtWon(sel.price)}</b></p>}
                  {peopleBlock}
                </div>
                {needDate && (
                  <p className="text-[14px] font-bold text-red-600 break-keep">출발일을 먼저 선택해 주세요.{" "}
                    <button type="button" onClick={() => { setModal(false); goCalendar(); }} className="underline">달력에서 고르기</button>
                  </p>
                )}
                <div>
                  <label className="text-[14px] font-bold text-gray-600 mb-1 block">인원수</label>
                  {peopleSelect}
                </div>
                <div>
                  <label className="text-[14px] font-bold text-gray-600 mb-1 block">휴대폰 번호</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => { markStart("phone"); setPhone(e.target.value); }}
                    placeholder="010-0000-0000"
                    required
                    className="w-full border-[1.5px] border-gray-300 rounded-xl px-4 py-3.5 text-[17px] focus:outline-none focus:border-emerald-500"
                  />
                  {phoneHint(phone) && <p className="text-[11px] text-red-600 mt-1">{phoneHint(phone)}</p>}
                </div>
                <div>
                  <label className="flex items-start gap-2 text-[13px] text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 w-[18px] h-[18px] flex-shrink-0" required />
                    <span>
                      개인정보 수집·이용에 동의합니다.{" "}
                      <button type="button" onClick={(e) => { e.preventDefault(); setShowPrivacy(!showPrivacy); }} className="underline text-emerald-700">
                        {showPrivacy ? "내용 접기" : "내용 보기"}
                      </button>
                    </span>
                  </label>
                  {showPrivacy && (
                    <div className="mt-1.5 bg-white border border-gray-200 rounded-lg px-3 py-2 text-[10px] text-gray-500 leading-relaxed space-y-0.5">
                      <p>· 수집 항목: 휴대폰 번호, 출발 희망일, 인원수</p>
                      <p>· 수집 목적: 예약 문의 상담 및 맞춤 견적 안내</p>
                      <p>· 보유 기간: 문의 처리 완료 후 1년 (예약문의 내역 조회 서비스 제공을 위해 보관)</p>
                      <p>· 동의를 거부하실 수 있으며, 이 경우 문의 접수가 제한됩니다.</p>
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={sending || needDate || !isValidPhone(phone) || !agreed}
                  className="w-full min-h-14 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-black rounded-xl text-[17px] transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5"><IconClipboard className="w-5 h-5" />{sending ? "전송 중..." : "문의 접수하기"}</span>
                </button>
                <p className="text-[13px] text-slate-600 text-center">문의 접수 후 예약 가능 여부 확인 후 견적서 전달드립니다.</p>
                {/* 전화·카카오 버튼은 창 안에 넣지 않는다 — 달력 요약칸 아래에만 (사장님 지시 10/25) */}
              </form>
            )}
          </div>
        </div>
      )}

      {/* 휴대폰 고정 바가 본문 끝(뒤로가기)을 가리지 않게 여백 */}
    </div>
  );
}

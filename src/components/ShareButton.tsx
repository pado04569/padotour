"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { IconCheck, IconLink } from "@/components/icons/MenuIcons";

/**
 * 상품 공유 버튼
 *
 * 모바일: 휴대폰 기본 공유 시트를 띄운다(카카오톡·문자·메일 전부 여기서 고를 수 있다).
 * PC: 주소를 클립보드에 복사하고 "주소 복사됨"을 보여 준다 (윈도우 공유창은 띄우지 않는다, 2026-12-02).
 *
 * 고객이 "이 상품 괜찮다"고 지인에게 보내는 경로 — 유입을 만드는 버튼이라 클릭을 기록한다.
 */
export default function ShareButton({
  title,
  itemId,
  className = "",
  keepQuery = false,
  label = "공유하기",
  ariaLabel = "이 상품 공유하기",
}: {
  title: string;
  itemId: string;
  className?: string;
  /** 검색 결과처럼 조건이 주소에 들어 있는 화면 — 물음표 뒤까지 그대로 보낸다 (2026-11-17) */
  keepQuery?: boolean;
  label?: string;
  ariaLabel?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = typeof window !== "undefined" ? (keepQuery ? window.location.href.split("#")[0] : window.location.href.split("?")[0]) : "";

    // 휴대폰 기본 공유 시트 (지원되는 기기에서만)
    // PC 엣지·크롬에도 navigator.share 가 있어 윈도우 공유창이 떴다 — 손님이 공유하기를 두 번 누르고 글자를 끌어 복사했다 (클래리티 12/1 하이난 IBL)
    // 손가락으로 쓰는 기기(휴대폰·태블릿)에서만 공유 시트를 띄우고, PC 는 바로 주소를 복사한다.
    const isTouchDevice = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
    if (isTouchDevice && typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: title, url });
        track("share", { method: "native", item_id: itemId, item_name: title });
        return;
      } catch {
        // 사용자가 공유창을 닫은 경우 — 아무 일도 하지 않는다
        return;
      }
    }

    // PC 등 공유 시트가 없는 환경 → 주소 복사
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      track("share", { method: "copy", item_id: itemId, item_name: title });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 클립보드가 막힌 환경(구형 브라우저 등)에서는 주소를 선택할 수 있게 보여준다
      window.prompt("아래 주소를 복사해 주세요", url);
    }
  }

  return (
    <button
      onClick={handleShare}
      type="button"
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center gap-2 transition-colors ${className}`}
    >
      {copied ? (
        <>
          <IconCheck className="w-4 h-4" />
          주소 복사됨
        </>
      ) : (
        <>
          <IconLink className="w-4 h-4" />
          {label}
        </>
      )}
    </button>
  );
}

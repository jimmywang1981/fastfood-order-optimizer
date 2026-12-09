"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { INTRO_KEY, SHOW_INTRO_EVENT } from "@/lib/intro";
import {
  type ReceiptLine,
  introSaving,
  introUpdatedAt,
  smartLines,
  smartTotal,
  usualLines,
  usualTotal,
} from "@/lib/introExample";

const STEP = 0.15;
const LEFT_START = 0.5;
const RIGHT_START = 1.7;

/**
 * 形象頁「收據對決」：第一次來時蓋在計算頁上面，點畫面任何地方進入。
 * 顯示與否由 <html data-intro> 決定（head inline script 在第一次繪製前設定），避免閃爍。
 */
export function IntroSplash() {
  // 換 key 讓點標題「速算堡」重新播放動畫
  const [play, setPlay] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = () => {
      document.documentElement.dataset.intro = "1";
      setPlay((n) => n + 1);
    };
    window.addEventListener(SHOW_INTRO_EVENT, show);
    if (document.documentElement.dataset.intro) ref.current?.focus();
    return () => window.removeEventListener(SHOW_INTRO_EVENT, show);
  }, []);

  useEffect(() => {
    if (play) ref.current?.focus();
  }, [play]);

  const enter = () => {
    delete document.documentElement.dataset.intro;
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {}
    track("intro_enter");
  };

  return (
    <div
      key={play}
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="速算堡介紹"
      tabIndex={-1}
      className="intro fixed inset-0 z-50 cursor-pointer flex-col items-center overflow-y-auto bg-amber-400 px-5 py-8 text-black outline-none"
      onClick={enter}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
          e.preventDefault();
          enter();
        }
      }}
    >
      <div className="my-auto w-full max-w-md">
        <div className="intro-pop text-center" style={{ animationDelay: "0s" }}>
          <div className="text-4xl font-black tracking-wide">速算堡</div>
          <p className="mt-2 text-base font-semibold leading-snug">
            套餐誰都會點，
            <br />
            1+1、甜心卡、優惠券怎麼搭才最省？
          </p>
        </div>

        <p className="intro-pop mt-4 text-center text-xs font-medium text-black/70" style={{ animationDelay: "0.3s" }}>
          兩個人：大麥克＋中薯＋中杯可樂、麥香雞＋小杯可樂
        </p>

        <div className="mt-3 grid grid-cols-2 items-start gap-3">
          <Receipt title="一般點法" total={usualTotal} base={LEFT_START} lines={usualLines.length}>
            {receiptLines(usualLines, LEFT_START)}
          </Receipt>
          <Receipt
            title="速算堡算過"
            total={smartTotal}
            base={RIGHT_START}
            lines={smartLines.length}
            highlight
            stamp={
              <div className="intro-stamp" aria-hidden>
                省 ${introSaving}
              </div>
            }
          >
            {receiptLines(smartLines, RIGHT_START)}
          </Receipt>
        </div>

        <p className="intro-pop mt-8 text-center text-sm font-medium" style={{ animationDelay: "3.1s" }}>
          一樣吃得到，<b>省 NT$ {introSaving}</b>，中薯還升級成大薯！
          <br />
          點你想吃的，怎麼搭最省交給速算堡。
        </p>

        <div className="intro-pop mt-6 text-center" style={{ animationDelay: "3.4s" }}>
          <span className="intro-cta inline-block rounded-full bg-black px-6 py-3 text-base font-bold text-amber-300">
            點一下，換你省 →
          </span>
        </div>

        <p className="intro-pop mt-6 text-center text-xs text-black/60" style={{ animationDelay: "3.4s" }}>
          非官方工具，價格以官方 App 為準（店內價格，甜心卡需持有；資料更新：{introUpdatedAt}）
        </p>
      </div>
    </div>
  );
}

/** 收據品項：主品項一行，內含品項縮排小字，依序印出 */
function receiptLines(lines: ReceiptLine[], start: number) {
  let i = 0;
  return lines.flatMap((l) => [
    <Line key={l.name} delay={start + i++ * STEP} name={l.name} price={l.price} />,
    ...(l.includes ?? []).map((inc) => (
      <Line key={`${l.name}-${inc}`} delay={start + i++ * STEP} name={`・${inc}`} note="含" />
    )),
  ]);
}

function Receipt({
  title,
  total,
  base,
  lines,
  highlight,
  stamp,
  children,
}: {
  title: string;
  total: number;
  base: number;
  /** 品項行數，用來算合計出現的時間 */
  lines: number;
  highlight?: boolean;
  stamp?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <div
        className={`intro-receipt relative bg-white px-3 pb-5 pt-3 text-zinc-900 shadow-lg ${
          highlight ? "rotate-1" : "-rotate-1"
        }`}
        style={{ animationDelay: `${base - 0.3}s` }}
      >
        <div className="border-b border-dashed border-zinc-300 pb-1.5 text-center text-xs font-bold tracking-widest text-zinc-500">
          {title}
        </div>
        <div className="mt-2 space-y-1 text-sm">{children}</div>
        <div
          className={`intro-pop mt-2 flex items-baseline justify-between border-t border-dashed border-zinc-300 pt-1.5 font-bold ${
            highlight ? "text-amber-700" : ""
          }`}
          style={{ animationDelay: `${base + (lines + 2) * STEP}s` }}
        >
          <span className="text-xs">合計</span>
          <span className="text-xl tabular-nums">${total}</span>
        </div>
      </div>
      {stamp}
    </div>
  );
}

function Line({
  name,
  price,
  note,
  delay,
  bold,
}: {
  name: string;
  price?: number;
  note?: string;
  delay: number;
  bold?: boolean;
}) {
  return (
    <div
      className={`intro-line flex items-baseline justify-between gap-1 ${bold ? "font-semibold" : note ? "text-xs text-zinc-500" : ""}`}
      style={{ animationDelay: `${delay}s` }}
    >
      <span className="min-w-0">{name}</span>
      <span className="shrink-0 tabular-nums">
        {price !== undefined ? price : note}
      </span>
    </div>
  );
}

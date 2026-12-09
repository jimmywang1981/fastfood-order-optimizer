"use client";

import { useEffect, useRef, useState } from "react";
import { instoreMenu as menu } from "@/data/menu-instore";
import { track } from "@/lib/analytics";
import { INTRO_KEY, SHOW_INTRO_EVENT } from "@/lib/intro";

const price = (id: string) => {
  const p = menu.offers.find((o) => o.id === id)?.price.instore;
  if (p === undefined) throw new Error(`找不到價格：${id}`);
  return p;
};

// 範例：大麥克＋小薯＋6 塊雞塊＋中杯可樂，分開單點 vs 點大麥克 DE 餐（價格取自菜單資料）
const singles: [string, number][] = [
  ["大麥克", price("bigmac")],
  ["小薯", price("fries_s")],
  ["6 塊雞塊", price("nugget6")],
  ["可樂（中）", price("coke_m")],
];
const singlesTotal = singles.reduce((s, [, p]) => s + p, 0);
const deTotal = price("bigmac_de");
const saving = singlesTotal - deTotal;

/**
 * 形象頁「收據對決」：第一次來時蓋在計算頁上面，點畫面任何地方進入。
 * 顯示與否由 <html data-intro> 決定（head inline script 在第一次繪製前設定），避免閃爍。
 */
export function IntroSplash() {
  // 換 key 讓「這是什麼？」重新播放動畫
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
          <p className="mt-1 text-base font-semibold">
            麥當勞點餐，幫你算到最省
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 items-start gap-3">
          <Receipt title="分開單點" total={singlesTotal} base={0.4}>
            {singles.map(([name, p], i) => (
              <Line key={name} delay={0.4 + i * 0.18} name={name} price={p} />
            ))}
          </Receipt>

          <Receipt
            title="速算堡算過"
            total={deTotal}
            base={1.5}
            highlight
            stamp={
              <div className="intro-stamp" aria-hidden>
                省 ${saving}
              </div>
            }
          >
            <Line delay={1.5} name="大麥克 DE 餐" price={deTotal} bold />
            {["小薯", "6 塊雞塊", "可樂（中）"].map((name, i) => (
              <Line
                key={name}
                delay={1.68 + i * 0.18}
                name={`・${name}`}
                note="含"
              />
            ))}
          </Receipt>
        </div>

        <p
          className="intro-pop mt-5 text-center text-sm font-medium"
          style={{ animationDelay: "2.9s" }}
        >
          一樣的東西，換個點法就<b>省 NT$ {saving}</b>。
          <br />
          點你想吃的，速算堡幫你找出最省的組合。
        </p>

        <div
          className="intro-pop mt-6 text-center"
          style={{ animationDelay: "3.2s" }}
        >
          <span className="intro-cta inline-block rounded-full bg-black px-6 py-3 text-base font-bold text-amber-300">
            點一下，換你省 →
          </span>
        </div>

        <p
          className="intro-pop mt-6 text-center text-xs text-black/60"
          style={{ animationDelay: "3.2s" }}
        >
          非官方工具，價格以官方 App 為準（店內價格，資料更新：{menu.updatedAt}
          ）
        </p>
      </div>
    </div>
  );
}

function Receipt({
  title,
  total,
  base,
  highlight,
  stamp,
  children,
}: {
  title: string;
  total: number;
  base: number;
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
          style={{ animationDelay: `${base + 0.75}s` }}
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

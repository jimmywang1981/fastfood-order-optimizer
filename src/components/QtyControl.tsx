"use client";

import { useState } from "react";

/**
 * 數量步進器；數字可以直接輸入。
 * removable（預設）：數量是 1 時減號變成刪除（數量 0 = 刪除）；否則減到 min 就停住。
 */
export function QtyControl({
  qty,
  onChange,
  removable = true,
  min = 1,
  max = 999,
}: {
  qty: number;
  onChange: (q: number) => void;
  removable?: boolean;
  min?: number;
  max?: number;
}) {
  const remove = removable && qty <= 1;
  return (
    <span className="flex items-center gap-1.5">
      <button
        aria-label={remove ? "刪除" : "減少"}
        disabled={!remove && qty <= min}
        className={`flex h-7 w-7 items-center justify-center rounded-full disabled:opacity-30 ${
          remove ? "bg-red-50 text-red-500 hover:bg-red-100" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
        }`}
        onClick={() => onChange(qty - 1)}
      >
        {remove ? (
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
          </svg>
        ) : (
          "−"
        )}
      </button>
      {/* key=qty：外部數量改變時重設輸入框 */}
      <QtyInput key={qty} qty={qty} min={removable ? 0 : min} max={max} onChange={onChange} />
      <button
        aria-label="增加"
        disabled={qty >= max}
        className="h-7 w-7 rounded-full bg-zinc-100 text-zinc-700 hover:bg-zinc-200 disabled:opacity-30"
        onClick={() => onChange(qty + 1)}
      >
        +
      </button>
    </span>
  );
}

function QtyInput({ qty, min, max, onChange }: { qty: number; min: number; max: number; onChange: (q: number) => void }) {
  const [draft, setDraft] = useState(String(qty));
  const commit = () => {
    const n = Number.parseInt(draft, 10);
    if (Number.isFinite(n) && n >= 0) onChange(Math.min(Math.max(n, min), max));
    else setDraft(String(qty));
  };
  return (
    <input
      aria-label="數量"
      inputMode="numeric"
      className="w-9 rounded-md border border-transparent py-0.5 text-center tabular-nums hover:border-zinc-200 focus:border-amber-400 focus:outline-none"
      value={draft}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}

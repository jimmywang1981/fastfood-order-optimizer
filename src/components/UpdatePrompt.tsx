"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";

const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "local";
/** 回到前景時最多多久檢查一次 */
const CHECK_EVERY = 60_000;

/**
 * 有新版本時提示更新。
 *
 * 加到主畫面的 App 常常只是從背景切回來、沒有重新載入，會一直停在舊版。
 * 打開、回到前景時問一下伺服器目前的版本，不一樣就顯示提示，點一下重新載入。
 * 點選的品項、設定都存在本機，重新載入後會保留。
 */
export function UpdatePrompt() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (BUILD === "local") return;
    let last = 0;
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < CHECK_EVERY) return;
      last = Date.now();
      try {
        const res = await fetch("/version.json", { cache: "no-store" });
        const { build } = await res.json();
        if (typeof build === "string" && build !== "local" && build !== BUILD) setReady(true);
      } catch {
        /* 離線或失敗：下次再看 */
      }
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  if (!ready) return null;

  async function update() {
    track("update_reload");
    try {
      // 先讓 service worker 換成新版，避免重新載入後還拿到舊的快取
      const reg = await navigator.serviceWorker?.getRegistration();
      await reg?.update();
    } catch {
      /* 沒有 service worker 也能直接重新載入 */
    }
    location.reload();
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-4">
      <div
        role="status"
        className="palette-light pointer-events-auto flex items-center gap-3 rounded-full bg-zinc-900 py-2 pl-4 pr-2 text-sm text-white shadow-lg"
      >
        <span>速算堡有新版本</span>
        <button className="rounded-full bg-amber-400 px-3 py-1 font-semibold text-black" onClick={update}>
          更新
        </button>
        <button aria-label="稍後再說" className="rounded-full px-2 py-1 text-zinc-400 hover:text-white" onClick={() => setReady(false)}>
          ✕
        </button>
      </div>
    </div>
  );
}

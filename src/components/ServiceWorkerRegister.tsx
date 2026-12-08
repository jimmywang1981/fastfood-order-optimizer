"use client";

import { useEffect } from "react";

/** 註冊離線快取用的 service worker（只在正式建置啟用，開發時不干擾熱更新） */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // 這次載入實際用到的靜態檔，交給 service worker 存起來，下次離線也打得開
        const urls = performance
          .getEntriesByType("resource")
          .map((e) => new URL(e.name))
          .filter((u) => u.origin === location.origin && u.pathname.startsWith("/_next/static/"))
          .map((u) => u.pathname + u.search);
        reg.active?.postMessage({ type: "cache-urls", urls });
      })
      .catch(() => {
        /* 不支援或被擋就算了，網站照常運作 */
      });
  }, []);
  return null;
}

/**
 * Service worker（/sw.js）：讓網站在網路不穩或連不上時也能打開。
 *
 * - 頁面（/、/tips、/changelog）：先試網路，失敗或 3 秒沒回應就用上次存的版本，有網路時順便更新。
 * - /_next/static/*：檔名含雜湊、內容不會變，直接用快取。
 * - highs.wasm 與圖示：先試網路，連不上用快取。
 * - 其他網站（例如統計）不經過這裡。
 *
 * 版本號用部署的 commit，每次部署 sw.js 內容不同 → 瀏覽器安裝新版、刪掉舊快取。
 * 建置時產生成靜態檔（沒有用到執行期資料）。
 */
const VERSION = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "local";

const source = /* js */ `
const CACHE = "sushuanbao-${VERSION}";
const PAGES = ["/", "/tips", "/changelog"];
const NETWORK_TIMEOUT = 3000;

// 從 HTML 找出頁面用到的靜態檔（JS、CSS、字型）
function staticUrls(html) {
  return [...new Set(html.match(/\\/_next\\/static\\/[^"'\\s)\\\\]+/g) || [])];
}

async function precache() {
  const cache = await caches.open(CACHE);
  const urls = new Set(["/highs.wasm"]);
  for (const page of PAGES) {
    try {
      const res = await fetch(page, { cache: "no-cache" });
      if (!res.ok || res.redirected) continue;
      await cache.put(page, res.clone());
      for (const u of staticUrls(await res.text())) urls.add(u);
    } catch {}
  }
  await Promise.allSettled([...urls].map((u) => cache.add(u)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("sushuanbao-") && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

// 頁面載入後，把它實際用到的靜態檔也存起來（動態載入的程式碼不會出現在 HTML 裡）
self.addEventListener("message", (event) => {
  const urls = event.data && event.data.type === "cache-urls" ? event.data.urls : null;
  if (!Array.isArray(urls)) return;
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (const u of urls) {
        if (typeof u !== "string" || !u.startsWith("/_next/static/")) continue;
        if (!(await cache.match(u))) await cache.add(u).catch(() => {});
      }
    }),
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function networkFirst(event, key) {
  const cache = await caches.open(CACHE);
  const cached = () => cache.match(key, { ignoreSearch: true, ignoreVary: true });
  const network = fetch(event.request).then((res) => {
    if (res.ok && !res.redirected && res.type === "basic") {
      event.waitUntil(cache.put(key, res.clone()));
    }
    return res;
  });
  const timeout = new Promise((resolve) => setTimeout(() => resolve("timeout"), NETWORK_TIMEOUT));
  try {
    const first = await Promise.race([network, timeout]);
    if (first !== "timeout") return first;
    // 網路太慢：有存檔就先用，網路回來時背景更新
    const hit = await cached();
    if (hit) {
      event.waitUntil(network.catch(() => {}));
      return hit;
    }
    return await network;
  } catch (err) {
    const hit = await cached();
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === "/sw.js") return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(event, url.pathname));
  } else if (url.pathname === "/highs.wasm" || /\\.(svg|png|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith(networkFirst(event, url.pathname));
  }
});
`;

export function GET() {
  return new Response(source, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      // 每次都檢查有沒有新版
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
}

import type { MetadataRoute } from "next";

/** 加到主畫面（Android／桌機安裝）時用的資訊；iOS 主要看 apple-icon 與 appleWebApp */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "速算堡｜麥當勞點餐省錢計算",
    short_name: "速算堡",
    description: "選好想吃的，算出最划算的麥當勞點餐方式（非官方工具）",
    start_url: "/",
    display: "standalone",
    background_color: "#fafafa",
    theme_color: "#fafafa",
    lang: "zh-Hant-TW",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { UMAMI_DOMAINS, UMAMI_WEBSITE_ID } from "@/lib/analytics";
import { themeInitScript } from "@/lib/theme";
import { textSizeCss, textSizeScript } from "@/lib/textSize";
import { introInitScript } from "@/lib/intro";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { UpdatePrompt } from "@/components/UpdatePrompt";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "速算堡｜麥當勞點餐省錢計算（非官方）",
  applicationName: "速算堡",
  appleWebApp: { title: "速算堡" },
  description: "選好想吃的，算出最划算的麥當勞點餐方式；也能用預算配餐（非官方工具）",
  // 分享預覽圖 src/app/opengraph-image.png 需要完整網址
  metadataBase: new URL("https://orderopt.vercel.app"),
  openGraph: {
    title: "速算堡｜麥當勞點餐，幫你算到最省",
    description: "套餐、1+1、甜心卡、優惠券怎麼搭最省？點選想吃的，馬上算出最划算的點法。免費、免註冊、沒廣告（非官方工具）",
    siteName: "速算堡",
    locale: "zh_TW",
    type: "website",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-Hant-TW"
      data-theme="light"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: textSizeScript }} />
        <script dangerouslySetInnerHTML={{ __html: introInitScript }} />
        <style dangerouslySetInnerHTML={{ __html: textSizeCss }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <ServiceWorkerRegister />
        <UpdatePrompt />
        {UMAMI_WEBSITE_ID && (
          <Script
            src="https://cloud.umami.is/script.js"
            data-website-id={UMAMI_WEBSITE_ID}
            data-domains={UMAMI_DOMAINS}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}

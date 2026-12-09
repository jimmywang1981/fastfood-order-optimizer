import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { changelog } from "@/data/changelog";

export const metadata: Metadata = {
  title: "更新紀錄｜速算堡",
  description: "速算堡的新功能與修正紀錄，包含網友回報的問題。",
  openGraph: {
    title: "更新紀錄｜速算堡",
    description: "速算堡的新功能與修正紀錄，包含網友回報的問題。",
    siteName: "速算堡",
    locale: "zh_TW",
    type: "article",
    url: "/changelog",
    // 頁面自己設了 openGraph，不會再繼承根目錄的 opengraph-image.png，要明確指定
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "速算堡：麥當勞點餐省錢計算" }],
  },
};

export default function ChangelogPage() {
  // 同一天的放在一起，新的在前
  const days = new Map<string, typeof changelog>();
  for (const e of changelog) days.set(e.date, [...(days.get(e.date) ?? []), e]);

  return (
    <main className="min-h-screen bg-zinc-50">
      <div className="mx-auto w-full max-w-xl px-4 pb-16 pt-6">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-sm text-amber-700 hover:underline">
            ← 回到計算
          </Link>
          <ThemeToggle />
        </div>
        <h1 className="mt-3 text-2xl font-bold text-zinc-900">更新紀錄</h1>
        <p className="mt-1 text-sm text-zinc-500">
          新功能和修正都寫在這裡。標「網友回報」的是大家用「回報問題」告訴我們的，謝謝你們！
        </p>

        <ol className="mt-6 space-y-6">
          {[...days].map(([date, entries]) => (
            <li key={date}>
              <h2 className="text-sm font-semibold tabular-nums text-zinc-500">{date.replaceAll("-", "/")}</h2>
              <ul className="mt-2 space-y-2">
                {entries.map((e, i) => (
                  <li key={i} className="rounded-xl bg-white p-3 text-sm leading-relaxed text-zinc-800 ring-1 ring-zinc-200">
                    {e.codes?.length ? (
                      <span className="mr-2 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                        網友回報
                      </span>
                    ) : null}
                    {e.text}
                    {e.codes?.length ? (
                      <span className="ml-2 text-xs text-zinc-400">回報代碼 {e.codes.join("、")}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}

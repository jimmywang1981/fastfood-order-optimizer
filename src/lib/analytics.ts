/**
 * 匿名使用統計（Umami Cloud）：不用 Cookie、不收集個人資料。
 *
 * - 網站 ID 是公開資訊（會出現在網頁原始碼），直接寫在這裡。空字串 = 不載入統計。
 * - 只在正式網域收集（data-domains），本機開發與 Vercel 預覽網址不會送出資料。
 * - Umami 免費方案每月 10 萬次，每個事件屬性也算一次，所以屬性盡量少。
 */
export const UMAMI_WEBSITE_ID = "4dd71d0e-aa94-4414-bb93-20c245bb8f8a";
export const UMAMI_DOMAINS = "orderopt.vercel.app";

type EventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: { track: (event: string, data?: EventData) => void };
  }
}

/** 送出自訂事件；統計沒載入（被阻擋、本機開發）時什麼都不做 */
export function track(event: string, data?: EventData) {
  try {
    window.umami?.track(event, data);
  } catch {
    /* 統計失敗不影響功能 */
  }
}

/** 省下金額分組（不送確切金額，減少屬性值種類） */
export function savingBucket(saving: number | undefined): string {
  if (saving === undefined) return "未知";
  if (saving <= 0) return "0";
  if (saving <= 20) return "1-20";
  if (saving <= 50) return "21-50";
  if (saving <= 100) return "51-100";
  return "100+";
}

/** 預算模式失敗時的情境：每人預算區間、人數、必選條件、排除幾項（都分組，不送確切金額與品項） */
export function budgetFailContext(b: {
  limit: number;
  people: number;
  needMain: boolean;
  needDrink: boolean;
  exclude: string[];
}): EventData {
  const per = b.limit / Math.max(1, b.people);
  const ex = b.exclude.length;
  return {
    perPerson: per <= 50 ? "≤50" : per <= 80 ? "51-80" : per <= 120 ? "81-120" : "121+",
    people: b.people >= 4 ? "4+" : String(b.people),
    need: [b.needMain ? "主餐" : "", b.needDrink ? "飲料" : ""].filter(Boolean).join("+") || "都不用",
    excluded: ex === 0 ? "0" : ex <= 3 ? "1-3" : ex <= 9 ? "4-9" : "10+",
  };
}

import { CODE_CHARS, fixedCodes } from "@/data/changelog";

/**
 * 使用者自己回報過的問題，只存在他的瀏覽器（localStorage），不含個人資料。
 * 回報代碼出現在更新紀錄的 codes 裡 = 修好了，打開網站時通知一次。
 */
const KEY = "order-optimizer:reports";

export interface Report {
  code: string;
  type: string;
  /** 說明的前幾個字，通知時讓使用者認得是哪一筆 */
  snippet: string;
  /** 已經通知過「修好了」 */
  notified?: boolean;
}

export function newCode(): string {
  const a = new Uint32Array(4);
  crypto.getRandomValues(a);
  return [...a].map((n) => CODE_CHARS[n % CODE_CHARS.length]).join("");
}

function load(): Report[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function save(list: Report[]) {
  try {
    // 只留最近 20 筆
    localStorage.setItem(KEY, JSON.stringify(list.slice(-20)));
  } catch {
    /* 存不了就算了 */
  }
}

export function addReport(code: string, type: string, message: string) {
  const snippet = message.length > 20 ? `${message.slice(0, 20)}…` : message;
  save([...load(), { code, type, snippet }]);
}

/** 已經修好、還沒通知過的回報 */
export function fixedUnnotified(fixed: Set<string> = fixedCodes): Report[] {
  return load().filter((r) => !r.notified && fixed.has(r.code));
}

export function markNotified(codes: string[]) {
  save(load().map((r) => (codes.includes(r.code) ? { ...r, notified: true } : r)));
}

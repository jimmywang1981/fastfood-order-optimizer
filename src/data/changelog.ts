/**
 * 更新紀錄（/changelog 頁面）＋已修正的回報代碼。
 *
 * 修好一筆回報時：在最上面加一筆，把表單「類型」欄裡的回報代碼（#後面 4 碼）填進 codes。
 * 使用者下次打開速算堡，如果他回報過的代碼在這裡，會看到「已經修正了」的通知。
 * 不要在 text 寫回報者的原文或任何個人資料。
 */
export interface ChangeEntry {
  /** YYYY-MM-DD */
  date: string;
  text: string;
  /** 這次修正對應的回報代碼 */
  codes?: string[];
}

export const changelog: ChangeEntry[] = [
  { date: "2026-12-10", text: "預算模式預算不夠時，會告訴你最少要多少錢，可以一鍵改用這個預算再算一次。" },
  { date: "2026-12-10", text: "算出來和全部單點同價時，會提醒可以打開甜心卡、優惠券再算一次。" },
  { date: "2026-12-09", text: "有新版本時會跳出提示，點「更新」就換新版（加到主畫面的 App 不用再關掉重開）。" },
  { date: "2026-12-09", text: "新增「回報問題」：修好後打開速算堡會通知你，也會寫在這裡。" },
  { date: "2026-12-09", text: "新增分享預覽圖，貼到 LINE、Facebook 會顯示速算堡卡片。" },
  { date: "2026-12-09", text: "新增「收據對決」介紹頁，點標題「速算堡」可以再看一次。" },
  { date: "2026-12-08", text: "iPhone 上字的大小跟著系統「文字大小」設定；修正手機輸入時畫面放大、要左右滑動的問題。" },
  { date: "2026-12-08", text: "網路不穩或沒網路也能打開和計算；加到主畫面可以當 App 用。" },
  { date: "2026-12-08", text: "新增深色模式。" },
  { date: "2026-12-08", text: "新增快速模式（點幾下就算）和預算模式（給預算配出最多東西）；新增省錢規則說明頁。" },
  { date: "2026-12-07", text: "支援歡樂送外送價格。" },
  { date: "2026-12-07", text: "支援甜心卡、App 優惠券，並比較全部單點、只用套餐、全部使用三種點法。" },
  { date: "2026-12-07", text: "速算堡上線：選想吃的，算出最省的點法。" },
];

/** 回報代碼用的字元（去掉 0/O、1/I/L 這些容易看錯的） */
export const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_RE = new RegExp(`^[${CODE_CHARS}]{4}$`);

export const fixedCodes = new Set(changelog.flatMap((e) => e.codes ?? []));

import { instoreMenu as menu } from "@/data/menu-instore";

/**
 * 形象頁「收據對決」的範例（店內價格，取自菜單資料）：
 * 兩個人，一個要大麥克＋中薯＋中杯可樂，一個要麥香雞＋小杯可樂。
 * - 一般點法：大麥克 ABC 餐＋麥香雞＋小杯可樂
 * - 速算堡：大麥克單點＋1+1 麥香雞（配小杯可樂）＋甜心卡買大薯送中杯可樂（中薯順便升級成大薯）
 * introExample.test.ts 會檢查這仍是求解器算出的最省點法，菜單調價時要跟著換範例；
 * 分享預覽圖 scripts/og-image.html 用同一組金額，換範例後要改它並執行 npm run og-image。
 */
const price = (id: string) => {
  const p = menu.offers.find((o) => o.id === id)?.price.instore;
  if (p === undefined) throw new Error(`找不到價格：${id}`);
  return p;
};

export interface ReceiptLine {
  name: string;
  price: number;
  /** 內含的品項（顯示成「・小薯 含」） */
  includes?: string[];
}

export const introWants: [itemId: string, qty: number][] = [
  ["bigmac", 1],
  ["fries_m", 1],
  ["coke_m", 1],
  ["mcchicken", 1],
  ["coke_s", 1],
];

export const usualLines: ReceiptLine[] = [
  { name: "大麥克 ABC 餐", price: price("bigmac_abc"), includes: ["中薯", "可樂（中）"] },
  { name: "麥香雞", price: price("mcchicken") },
  { name: "可樂（小）", price: price("coke_s") },
];

export const smartLines: ReceiptLine[] = [
  { name: "大麥克", price: price("bigmac") },
  { name: "1+1 麥香雞", price: price("1p1_mcchicken"), includes: ["可樂（小）"] },
  { name: "甜心卡 買大薯", price: price("sweet_fries_l"), includes: ["送可樂（中）"] },
];

const sum = (lines: ReceiptLine[]) => lines.reduce((s, l) => s + l.price, 0);
export const usualTotal = sum(usualLines);
export const smartTotal = sum(smartLines);
export const introSaving = usualTotal - smartTotal;
export const introUpdatedAt = menu.updatedAt;

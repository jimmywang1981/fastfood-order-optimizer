import type { Menu } from "@/engine/types";

/**
 * 示意菜單：價格與內容「不是」真實資料，只用來開發與測試引擎。
 * 真實資料之後由 App API 抓取（或截圖辨識）產生，格式與此相同。
 */
const drinkSlot = {
  id: "drink",
  name: "飲料",
  options: [
    { items: [{ itemId: "coke_m", qty: 1 }], extra: 0 },
    { items: [{ itemId: "coke_l", qty: 1 }], extra: 7 },
    { items: [{ itemId: "americano", qty: 1 }], extra: 12 },
  ],
};

const sideSlot = {
  id: "side",
  name: "配餐",
  options: [
    { items: [{ itemId: "fries_m", qty: 1 }], extra: 0 },
    { items: [{ itemId: "fries_l", qty: 1 }], extra: 10 },
    // 豪吃配餐：六塊雞塊 + 小薯
    {
      items: [
        { itemId: "nugget", qty: 6 },
        { itemId: "fries_s", qty: 1 },
      ],
      extra: 40,
    },
  ],
};

export const sampleMenu: Menu = {
  updatedAt: "2026-12-07",
  source: "sample（示意資料，非真實價格）",
  channels: {
    instore: { feePerOrder: 0, minOrder: 0 },
    delivery: { feePerOrder: 50, minOrder: 200 },
  },
  groups: [{ id: "coupon", maxPerOrder: 1 }],
  items: [
    { id: "bigmac", name: "大麥克" },
    { id: "mcchicken", name: "麥香雞" },
    { id: "nugget", name: "麥克雞塊（塊）" },
    { id: "fries_s", name: "小薯" },
    { id: "fries_m", name: "中薯", satisfies: ["fries_s"] },
    { id: "fries_l", name: "大薯", satisfies: ["fries_m"] },
    { id: "coke_m", name: "中杯可樂" },
    { id: "coke_l", name: "大杯可樂", satisfies: ["coke_m"] },
    { id: "americano", name: "美式咖啡" },
  ],
  offers: [
    { id: "bigmac_a", name: "大麥克（單點）", price: { instore: 80, delivery: 92 }, items: [{ itemId: "bigmac", qty: 1 }] },
    {
      id: "bigmac_meal",
      name: "大麥克套餐",
      price: { instore: 133, delivery: 153 },
      periods: ["regular"],
      items: [{ itemId: "bigmac", qty: 1 }],
      slots: [sideSlot, drinkSlot],
    },
    { id: "mcchicken_a", name: "麥香雞（單點）", price: { instore: 55, delivery: 63 }, items: [{ itemId: "mcchicken", qty: 1 }] },
    { id: "nugget6", name: "六塊麥克雞塊", price: { instore: 69, delivery: 79 }, items: [{ itemId: "nugget", qty: 6 }] },
    { id: "nugget20", name: "20 塊雞塊分享盒", price: { instore: 179, delivery: 206 }, items: [{ itemId: "nugget", qty: 20 }] },
    { id: "fries_m_a", name: "中薯（單點）", price: { instore: 52, delivery: 60 }, items: [{ itemId: "fries_m", qty: 1 }] },
    { id: "fries_l_a", name: "大薯（單點）", price: { instore: 62, delivery: 71 }, items: [{ itemId: "fries_l", qty: 1 }] },
    { id: "coke_m_a", name: "中杯可樂（單點）", price: { instore: 38, delivery: 44 }, items: [{ itemId: "coke_m", qty: 1 }] },
    { id: "americano_a", name: "美式咖啡（單點）", price: { instore: 50, delivery: 58 }, items: [{ itemId: "americano", qty: 1 }] },
    {
      id: "one_plus_one",
      name: "1+1 星級點",
      price: { instore: 50 },
      periods: ["regular"],
      items: [],
      slots: [
        {
          id: "a",
          name: "主餐",
          options: [
            { items: [{ itemId: "mcchicken", qty: 1 }], extra: 0 },
            { items: [{ itemId: "nugget", qty: 4 }], extra: 0 },
          ],
        },
        {
          id: "b",
          name: "配餐",
          options: [
            { items: [{ itemId: "fries_s", qty: 1 }], extra: 0 },
            { items: [{ itemId: "coke_m", qty: 1 }], extra: 0 },
          ],
        },
      ],
    },
    {
      id: "coupon_nugget_bogo",
      name: "【App 券】六塊雞塊買一送一",
      price: { instore: 69, delivery: 79 },
      items: [{ itemId: "nugget", qty: 12 }],
      group: "coupon",
      requiresOwnership: true,
    },
  ],
};

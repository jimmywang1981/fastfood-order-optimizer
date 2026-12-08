import type { Channel, Menu, OrderRequest } from "@/engine/types";
import { deliveryMenu } from "./menu-delivery";
import { anyDrinkIds, instoreMenu, itemCategories, items } from "./menu-instore";

/**
 * 每個品項的單點單價（只含這一種品項的單點；雞塊等以「塊」計的取每塊最低價）。
 * 挑選選單用它由貴到便宜排序，預算模式用它當「原價價值」。
 */
function unitPrices(m: Menu, channel: Channel): Map<string, number> {
  const map = new Map<string, number>();
  for (const o of m.offers) {
    const p = o.price[channel];
    if ((o.kind ?? "single") !== "single" || o.unavailable || p === undefined) continue;
    if (o.items.length !== 1 || o.slots?.length) continue;
    const { itemId, qty } = o.items[0];
    const unit = p / qty;
    if (!map.has(itemId) || unit < map.get(itemId)!) map.set(itemId, unit);
  }
  return map;
}

export const unitPriceByChannel: Record<Channel, Map<string, number>> = {
  instore: unitPrices(instoreMenu, "instore"),
  delivery: unitPrices(deliveryMenu, "delivery"),
};

const cat = (name: string) => itemCategories.find((c) => c.name === name)?.ids ?? [];

/** 預算模式的「原價價值」：單點價；周邊（變色杯）不算吃的，價值 0 */
export function itemValues(channel: Channel): Record<string, number> {
  const value: Record<string, number> = {};
  for (const [id, p] of unitPriceByChannel[channel]) value[id] = p;
  for (const id of cat("周邊")) delete value[id];
  return value;
}

/** 可以互相升級替代的品項歸成一家（小薯／中薯／大薯），一人最多一份 */
function families(): string[][] {
  const parent = new Map(items.map((i) => [i.id, i.id]));
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
  for (const it of items) for (const s of it.satisfies ?? []) parent.set(find(it.id), find(s));
  const groups = new Map<string, string[]>();
  for (const it of items) {
    const root = find(it.id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(it.id);
  }
  return [...groups.values()];
}
const itemFamilies = families();

const mainIds = [...cat("漢堡"), ...cat("沙拉").filter((id) => id !== "side_salad")];
const sideIds = [...cat("薯條・配餐"), "side_salad"];
const dessertIds = cat("甜點");
const chickenIds = cat("雞塊・雞腿・雞翅（以塊計）");

/** 每人份量上限，顯示在預算模式說明裡 */
export const BUDGET_LIMITS_TEXT = "每類每人最多 1 份（炸物可以再加雞塊 6 塊或炸雞 2 塊）";

/**
 * 預算模式的份量上限：只會出現勾選的類別，每類每人最多 1 份；
 * 炸物是 1 份薯條，另外最多 6 塊雞塊或 2 塊炸雞。
 * 避免「五杯可樂」或「大中小薯各一」這種點法。
 */
export function budgetCaps(people: number, want: string[]): NonNullable<OrderRequest["supplyCaps"]> {
  const n = Math.max(1, people);
  const on = (groupId: string) => want.includes(groupId);
  const grouped = new Set(FOOD_GROUPS.flatMap((g) => g.ids));
  return [
    ...FOOD_GROUPS.filter((g) => g.id !== "fried").map((g) => ({ items: g.ids, max: on(g.id) ? n : 0 })),
    { items: ["fries_s", "fries_m", "fries_l"], max: on("fried") ? n : 0 },
    // 雞塊 1 塊算 1、麥脆雞／雞翅 1 塊算 3：每人 6 塊雞塊或 2 塊炸雞
    { items: chickenIds, max: on("fried") ? 6 * n : 0, weight: { crispy_orig: 3, crispy_spicy: 3, wing: 3 } },
    // 不屬於這五類的配餐（玉米湯、水果袋…）不列入
    { items: sideIds.filter((id) => !grouped.has(id)), max: 0 },
    ...itemFamilies.filter((f) => f.length > 1 || !chickenIds.includes(f[0])).map((f) => ({ items: f, max: n })),
  ];
}

export { mainIds, anyDrinkIds };

/**
 * 食物分類（預算模式用）：每類可以選「隨便」（anyIds 任一都可以，交給計算挑最划算的）或指定品項。
 * 炸物的「隨便」只算薯條：雞塊等以「塊」計，沒辦法和「一份」比較。
 */
export interface FoodGroup {
  id: string;
  label: string;
  /** 列表上「隨便」的名稱 */
  anyLabel: string;
  ids: string[];
  anyIds: string[];
  /** 可以直接指定的常見品項 */
  defaults: string[];
}

export const FOOD_GROUPS: FoodGroup[] = [
  {
    id: "burger",
    label: "漢堡",
    anyLabel: "漢堡都可以",
    ids: cat("漢堡"),
    anyIds: cat("漢堡"),
    defaults: ["bigmac", "mcchicken", "spicy_chicken", "double_cheese", "filet"],
  },
  {
    id: "salad",
    label: "沙拉",
    anyLabel: "沙拉都可以",
    ids: cat("沙拉"),
    anyIds: cat("沙拉").filter((id) => id !== "side_salad"),
    defaults: ["salad_crispy", "salad_grilled", "salad_fish", "side_salad"],
  },
  {
    id: "fried",
    label: "炸物",
    anyLabel: "薯條都可以",
    ids: [...chickenIds, "fries_s", "fries_m", "fries_l"],
    anyIds: ["fries_s", "fries_m", "fries_l"],
    defaults: ["nugget", "crispy_orig", "wing", "fries_m", "fries_l"],
  },
  {
    id: "dessert",
    label: "甜點",
    anyLabel: "甜點都可以",
    ids: dessertIds,
    anyIds: dessertIds,
    defaults: ["pie_apple", "cone", "oreo_flurry", "shake_vanilla"],
  },
  {
    id: "drink",
    label: "飲料",
    anyLabel: "飲料都可以",
    ids: anyDrinkIds,
    anyIds: anyDrinkIds,
    defaults: ["coke_m", "lemon_tea_m", "green_tea_m", "classic_americano_ice"],
  },
];

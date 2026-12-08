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
export const BUDGET_LIMITS_TEXT = "每人最多 1 份主餐、1 杯飲料、2 份配餐、1 份甜點，雞塊 6 塊或炸雞 2 塊";

/** 預算模式的份量上限：避免「五杯可樂」或「大中小薯各一」這種點法 */
export function budgetCaps(people: number): NonNullable<OrderRequest["supplyCaps"]> {
  const n = Math.max(1, people);
  return [
    { items: mainIds, max: n },
    { items: anyDrinkIds, max: n },
    { items: sideIds, max: 2 * n },
    { items: dessertIds, max: n },
    // 雞塊 1 塊算 1、麥脆雞／雞翅 1 塊算 3：每人 6 塊雞塊或 2 塊炸雞
    { items: chickenIds, max: 6 * n, weight: { crispy_orig: 3, crispy_spicy: 3, wing: 3 } },
    ...itemFamilies.filter((f) => f.length > 1 || !chickenIds.includes(f[0])).map((f) => ({ items: f, max: n })),
  ];
}

export { mainIds, anyDrinkIds };

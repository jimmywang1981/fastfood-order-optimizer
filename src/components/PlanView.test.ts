import { describe, expect, it } from "vitest";
import { deliveryMenu } from "@/data/menu-delivery";
import { instoreMenu } from "@/data/menu-instore";
import { solveOrder } from "@/engine/solve";
import type { Channel, Menu } from "@/engine/types";
import { buildSections } from "./PlanView";

/** 算出點法並轉成畫面上的列 */
async function view(menu: Menu, channel: Channel, wants: [string, number][]) {
  const names = new Map(menu.items.map((i) => [i.id, i.name]));
  const plan = await solveOrder(menu, {
    channel,
    period: "regular",
    people: [{ id: "A", name: "A", wants: wants.map(([id, qty]) => ({ acceptable: [id], qty })) }],
    allowSplit: false,
  });
  const order = plan.orders[0];
  const rows = buildSections(order, (id, qty) => `${names.get(id)}${qty > 1 ? ` ×${qty}` : ""}`).flatMap((s) => s.rows);
  return { order, rows, sum: rows.reduce((s, r) => s + r.amount, 0), texts: rows.flatMap((r) => r.details.map((d) => d.text)) };
}

describe("結果明細", () => {
  it("歡樂送分享餐列出內容、飲料和加價，各列金額加起來等於小計", async () => {
    const v = await view(deliveryMenu, "delivery", [["nugget", 20], ["fries_l", 1], ["corn_soup_s", 2]]);
    expect(v.order.lines.map((l) => l.offerId)).toEqual(["d_box_nugget20"]);
    expect(v.sum).toBe(v.order.subtotal);
    expect(v.texts.filter((t) => t.startsWith("內含："))).toEqual(["內含：麥克雞塊（塊） ×20、大薯"]);
    expect(v.texts.filter((t) => t.includes("玉米湯（小）"))).toHaveLength(2);
  });

  it("歡樂送雙人餐列出選的主餐、配餐、飲料", async () => {
    const menu = { ...deliveryMenu, offers: deliveryMenu.offers.filter((o) => o.id === "d_duo") };
    const v = await view(menu, "delivery", [["bigmac", 1], ["filet", 1], ["fries_m", 2], ["coke_m", 1], ["corn_soup_s", 1]]);
    expect(v.sum).toBe(v.order.subtotal);
    expect(v.texts.filter((t) => t.startsWith("主餐"))).toHaveLength(2);
    expect(v.texts.filter((t) => t.startsWith("配餐"))).toHaveLength(2);
  });

  it("店內分享盒列出內容和飲料買一送一，各列金額加起來等於小計", async () => {
    const v = await view(instoreMenu, "instore", [["nugget", 20], ["fries_l", 1], ["coke_m", 2]]);
    expect(v.sum).toBe(v.order.subtotal);
    expect(v.texts).toEqual(["內含：麥克雞塊（塊） ×20、大薯", "＋ 飲料買一送一：可口可樂（中） 2 杯"]);
  });
});

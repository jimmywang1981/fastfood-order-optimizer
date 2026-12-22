import { describe, expect, it } from "vitest";
import { solveOrder } from "@/engine/solve";
import type { OrderRequest, Person } from "@/engine/types";
import { catalogCoupons, withCoupons } from "./coupons";
import { deliveryMenu as menu } from "./menu-delivery";

const person = (wants: [string[], number][]): Person => ({
  id: "all",
  name: "全部",
  wants: wants.map(([acceptable, qty]) => ({ acceptable, qty })),
});
const req = (p: Person, extra: Partial<OrderRequest> = {}): OrderRequest => ({
  channel: "delivery",
  period: "regular",
  people: [p],
  allowSplit: false,
  ...extra,
});
const used = (plan: Awaited<ReturnType<typeof solveOrder>>) => plan.orders.flatMap((o) => o.lines.map((l) => l.offerId));

describe("外送菜單資料", () => {
  it("offer id 不重複，引用的品項都存在，每個 offer 都有外送價", () => {
    const ids = menu.offers.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    const itemIds = new Set(menu.items.map((i) => i.id));
    for (const o of menu.offers) {
      expect(o.price.delivery, o.id).toBeTypeOf("number");
      const refs = [...o.items, ...(o.slots ?? []).flatMap((s) => s.options.flatMap((x) => x.items))];
      for (const r of refs) expect(itemIds.has(r.itemId), `${o.id} → ${r.itemId}`).toBe(true);
    }
  });

  it("套餐飲料加價 = 外送單點價 − 38（截圖驗證過的幾項）", () => {
    const slot = menu.offers.find((o) => o.id === "d_bigarch_abc")!.slots!.find((s) => s.id === "drink")!;
    const extra = (id: string) => slot.options.find((x) => x.items[0]?.itemId === id)!.extra;
    expect(extra("coke_m")).toBe(0);
    expect(extra("milk")).toBe(0);
    expect(extra("lemon_tea_m")).toBe(3);
    expect(extra("green_tea_m")).toBe(6);
    expect(extra("classic_americano_hot")).toBe(27);
    expect(extra("premium_americano_ice_l")).toBe(42);
    expect(extra("premium_latte_hot")).toBe(50);
  });
});

describe("用外送菜單求解", () => {
  it("大麥克 + 中薯 + 中杯可樂 → ABC 餐 151 + 外送費 39", async () => {
    const plan = await solveOrder(menu, req(person([[["bigmac"], 1], [["fries_m"], 1], [["coke_m"], 1]])));
    expect(used(plan)).toEqual(["d_bigmac_abc"]);
    expect(plan.total).toBe(151 + 39);
  });

  it("霸牛堡 DEF 餐：大薯 + 4 塊雞塊 + 飲料 = 單點 + 135", async () => {
    const plan = await solveOrder(
      menu,
      req(person([[["bigarch"], 1], [["fries_l"], 1], [["nugget"], 4], [["coke_m"], 1]])),
    );
    expect(used(plan)).toEqual(["d_bigarch_def"]);
    expect(plan.total).toBe(174 + 135 + 39);
  });

  it("分享餐一定附 2 杯飲料，沒有買一送一", async () => {
    const plan = await solveOrder(menu, req(person([[["nugget"], 20], [["fries_l"], 1], [["coke_m"], 2]])));
    expect(used(plan)).toEqual(["d_box_nugget20"]);
    expect(plan.total).toBe(280 + 39);
    expect(used(plan).some((id) => id.includes("bogo"))).toBe(false);
  });

  it("拆單每張都要付外送費，所以不會無故拆單", async () => {
    const plan = await solveOrder(
      menu,
      req(person([[["bigmac"], 2], [["fries_m"], 2], [["coke_m"], 2]]), { allowSplit: true, maxOrders: 3 }),
    );
    expect(plan.orders.length).toBe(1);
  });

  it("App 優惠券：只有標示歡樂送可用的券會被計算", async () => {
    const all = catalogCoupons(menu).map((def) => ({ def, count: 1 }));
    const m = withCoupons(menu, all, "delivery");
    const couponIds = m.offers.filter((o) => o.kind === "app_coupon").map((o) => o.id);
    expect(couponIds).toEqual(["cp_fries_l_bogo__fries_l", "cp_spend300_nugget6"]);
    const plan = await solveOrder(
      m,
      req(person([[["bigarch"], 1], [["fries_m"], 1], [["coke_m"], 1], [["nugget"], 6], [["bigmac"], 1]])),
    );
    expect(used(plan)).toContain("cp_spend300_nugget6");
  });
});

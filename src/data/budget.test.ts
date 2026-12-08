import { describe, expect, it } from "vitest";
import { solveOrder } from "@/engine/solve";
import type { OrderRequest, Plan } from "@/engine/types";
import { FOOD_GROUPS, anyDrinkIds, budgetCaps, itemValues, mainIds } from "./item-values";
import { deliveryMenu } from "./menu-delivery";
import { instoreMenu as menu } from "./menu-instore";

const group = (id: string) => FOOD_GROUPS.find((g) => g.id === id)!;

/** 和畫面上一樣：每人一份主餐、一杯飲料（排除的不算），其他有剩的錢才加 */
const budgetReq = (limit: number, people = 1, exclude: string[] = [], extra: Partial<OrderRequest> = {}): OrderRequest => ({
  channel: "instore",
  period: "regular",
  people: [
    {
      id: "all",
      name: "全部",
      wants: [
        { acceptable: mainIds.filter((id) => !exclude.includes(id)), qty: people },
        { acceptable: anyDrinkIds.filter((id) => !exclude.includes(id)), qty: people },
      ],
    },
  ],
  allowSplit: false,
  budget: { limit, value: itemValues(extra.channel ?? "instore") },
  supplyCaps: budgetCaps(people, exclude),
  ...extra,
});

/** 拿到的全部品項（分配 + 多出來的） */
const got = (plan: Plan) => {
  const m = new Map<string, number>();
  for (const a of plan.allocations) for (const i of a.items) m.set(i.itemId, (m.get(i.itemId) ?? 0) + i.qty);
  for (const i of plan.surplus) m.set(i.itemId, (m.get(i.itemId) ?? 0) + i.qty);
  return m;
};
const valueOf = (plan: Plan, channel: "instore" | "delivery" = "instore") => {
  const v = itemValues(channel);
  return [...got(plan)].reduce((s, [id, q]) => s + (v[id] ?? 0) * q, 0);
};
const count = (plan: Plan, ids: string[]) => ids.reduce((s, id) => s + (got(plan).get(id) ?? 0), 0);

describe("預算模式", () => {
  it("不超過預算，有一份主餐、一杯飲料", async () => {
    const plan = await solveOrder(menu, budgetReq(150));
    expect(plan.status).toBe("optimal");
    expect(plan.total).toBeLessThanOrEqual(150);
    expect(count(plan, mainIds)).toBeGreaterThanOrEqual(1);
    expect(count(plan, anyDrinkIds)).toBe(1);
    // 拿到的原價價值至少等於花的錢（不會越買越虧）
    expect(valueOf(plan)).toBeGreaterThanOrEqual(plan.total);
  });

  it("預算越多，拿到的價值不會變少", async () => {
    const a = await solveOrder(menu, budgetReq(120));
    const b = await solveOrder(menu, budgetReq(200));
    expect(valueOf(b)).toBeGreaterThanOrEqual(valueOf(a));
  });

  it("份量上限：漢堡、沙拉各最多一份，大中小薯最多一份", async () => {
    const plan = await solveOrder(menu, budgetReq(500));
    expect(plan.status).toBe("optimal");
    expect(count(plan, group("burger").ids)).toBeLessThanOrEqual(1);
    expect(count(plan, group("salad").anyIds)).toBeLessThanOrEqual(1);
    expect(count(plan, ["fries_s", "fries_m", "fries_l"])).toBeLessThanOrEqual(1);
    expect(count(plan, anyDrinkIds)).toBe(1);
  });

  it("排除的品項不會出現：整類沙拉、蘋果派、熱飲", async () => {
    const hot = anyDrinkIds.filter((id) => id.endsWith("_hot") || id === "hot_tea");
    const exclude = [...group("salad").ids, "pie_apple", "pie_blueberry", ...hot];
    const plan = await solveOrder(menu, budgetReq(400, 1, exclude));
    expect(plan.status).toBe("optimal");
    expect(count(plan, exclude)).toBe(0);
    expect(count(plan, group("burger").ids)).toBe(1);
  });

  it("預算太少，或必選的類別全被排除時回報不夠", async () => {
    expect((await solveOrder(menu, budgetReq(30))).status).toBe("infeasible");
    const noDrink = await solveOrder(menu, budgetReq(300, 1, anyDrinkIds));
    expect(noDrink.status).toBe("infeasible");
  });

  it("外送含服務費也在預算內", async () => {
    const plan = await solveOrder(deliveryMenu, budgetReq(200, 1, [], { channel: "delivery" }));
    expect(plan.status).toBe("optimal");
    expect(plan.total).toBeLessThanOrEqual(200);
    expect(plan.orders[0].fee).toBe(39);
  });

  it("兩個人：主餐、飲料各兩份", async () => {
    const plan = await solveOrder(menu, budgetReq(300, 2));
    expect(plan.status).toBe("optimal");
    expect(count(plan, mainIds)).toBeGreaterThanOrEqual(2);
    expect(count(plan, anyDrinkIds)).toBe(2);
    expect(plan.total).toBeLessThanOrEqual(300);
  });
});

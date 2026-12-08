import { describe, expect, it } from "vitest";
import { solveOrder } from "@/engine/solve";
import type { OrderRequest, Plan } from "@/engine/types";
import { FOOD_GROUPS, budgetCaps, itemValues } from "./item-values";
import { deliveryMenu } from "./menu-delivery";
import { instoreMenu as menu } from "./menu-instore";

const group = (id: string) => FOOD_GROUPS.find((g) => g.id === id)!;

/** 和畫面上一樣：勾選的類別每人一份（隨便），沒勾的不會出現 */
const budgetReq = (
  limit: number,
  people = 1,
  want = ["burger", "fried", "drink"],
  extra: Partial<OrderRequest> = {},
): OrderRequest => ({
  channel: "instore",
  period: "regular",
  people: [{ id: "all", name: "全部", wants: want.map((id) => ({ acceptable: group(id).anyIds, qty: people })) }],
  allowSplit: false,
  budget: { limit, value: itemValues(extra.channel ?? "instore") },
  supplyCaps: budgetCaps(people, want),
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
  it("不超過預算，勾選的類別每人一份", async () => {
    const plan = await solveOrder(menu, budgetReq(150));
    expect(plan.status).toBe("optimal");
    expect(plan.total).toBeLessThanOrEqual(150);
    expect(count(plan, group("burger").ids)).toBe(1);
    expect(count(plan, group("drink").ids)).toBe(1);
    expect(count(plan, ["fries_s", "fries_m", "fries_l"])).toBe(1);
    // 拿到的原價價值至少等於花的錢（不會越買越虧）
    expect(valueOf(plan)).toBeGreaterThanOrEqual(plan.total);
  });

  it("預算越多，拿到的價值不會變少", async () => {
    const a = await solveOrder(menu, budgetReq(120));
    const b = await solveOrder(menu, budgetReq(200));
    expect(valueOf(b)).toBeGreaterThanOrEqual(valueOf(a));
  });

  it("沒勾的類別不會出現，同一家品項（大中小薯）一人最多一份", async () => {
    const plan = await solveOrder(menu, budgetReq(400));
    expect(plan.status).toBe("optimal");
    expect(count(plan, group("salad").ids)).toBe(0);
    expect(count(plan, group("dessert").ids)).toBe(0);
    expect(count(plan, ["corn_soup_s", "corn_soup_l", "fruit_apple", "corn_cup"])).toBe(0);
    expect(count(plan, ["fries_s", "fries_m", "fries_l"])).toBe(1);
    expect(count(plan, group("burger").ids)).toBe(1);
  });

  it("預算太少時回報不夠", async () => {
    const plan = await solveOrder(menu, budgetReq(30));
    expect(plan.status).toBe("infeasible");
    expect(plan.message).toContain("預算不夠");
  });

  it("外送含服務費也在預算內", async () => {
    const plan = await solveOrder(deliveryMenu, budgetReq(200, 1, ["burger", "drink"], { channel: "delivery" }));
    expect(plan.status).toBe("optimal");
    expect(plan.total).toBeLessThanOrEqual(200);
    expect(plan.orders[0].fee).toBe(39);
  });

  it("兩個人：每類各兩份", async () => {
    const plan = await solveOrder(menu, budgetReq(400, 2, ["burger", "dessert", "drink"]));
    expect(plan.status).toBe("optimal");
    expect(count(plan, group("burger").ids)).toBe(2);
    expect(count(plan, group("dessert").ids)).toBe(2);
    expect(count(plan, group("drink").ids)).toBe(2);
    expect(plan.total).toBeLessThanOrEqual(400);
  });
});

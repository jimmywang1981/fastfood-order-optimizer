import { describe, expect, it } from "vitest";
import { instoreMenu } from "@/data/menu-instore";
import { solveOrder } from "@/engine/solve";
import type { OrderRequest } from "@/engine/types";
import { introSaving, introWants, smartTotal, usualTotal } from "./introExample";

const request: OrderRequest = {
  channel: "instore",
  period: "regular",
  allowSplit: false,
  people: [{ id: "all", name: "全部", wants: introWants.map(([id, qty]) => ({ acceptable: [id], qty })) }],
};

describe("形象頁範例", () => {
  it("一般點法＝只用套餐的最省價格", async () => {
    const meals = await solveOrder(instoreMenu, { ...request, allowedKinds: ["single", "meal"], excludeTags: ["one_plus_one"] });
    expect(meals.total).toBe(usualTotal);
  });

  it("速算堡點法＝有甜心卡時的最省價格，而且真的比較省", async () => {
    const all = await solveOrder(instoreMenu, { ...request, ownedGroups: { sweetheart: 1 } });
    expect(all.total).toBe(smartTotal);
    expect(introSaving).toBeGreaterThan(0);
  });
});

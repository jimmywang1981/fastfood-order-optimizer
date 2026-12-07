import { describe, expect, it } from "vitest";
import { sampleMenu } from "@/data/sample-menu";
import { solveIndividually, solveOrder } from "./solve";
import type { Menu, OrderRequest, Person, Plan } from "./types";

const person = (id: string, wants: [string[], number][]): Person => ({
  id,
  name: id,
  wants: wants.map(([acceptable, qty]) => ({ acceptable, qty })),
});

const base = (people: Person[], extra: Partial<OrderRequest> = {}): OrderRequest => ({
  channel: "instore",
  period: "regular",
  people,
  allowSplit: false,
  ...extra,
});

/** 檢查每個人的每項需求都被滿足（含升級替代） */
function expectSatisfied(menu: Menu, req: OrderRequest, plan: Plan) {
  expect(plan.status).toBe("optimal");
  const canReplace = (have: string, want: string): boolean => {
    if (have === want) return true;
    const it = menu.items.find((i) => i.id === have);
    return (it?.satisfies ?? []).some((s) => canReplace(s, want));
  };
  for (const p of req.people) {
    const got = plan.allocations.find((a) => a.personId === p.id)!.items;
    for (const w of p.wants) {
      const qty = got
        .filter((g) => w.acceptable.some((a) => canReplace(g.itemId, a)))
        .reduce((s, g) => s + g.qty, 0);
      expect(qty, `${p.name} 的 ${w.acceptable.join("/")}`).toBeGreaterThanOrEqual(w.qty);
    }
  }
}

describe("solveOrder", () => {
  it("四人各要大麥克+中薯+中杯可樂+6 塊雞塊：共享比各自點便宜", async () => {
    const people = ["A", "B", "C", "D"].map((n) =>
      person(n, [
        [["bigmac"], 1],
        [["fries_m"], 1],
        [["coke_m"], 1],
        [["nugget"], 6],
      ]),
    );
    const req = base(people);
    const plan = await solveOrder(sampleMenu, req);
    expectSatisfied(sampleMenu, req, plan);

    const individual = await solveIndividually(sampleMenu, req);
    expect(individual).not.toBeNull();
    expect(plan.total).toBeLessThanOrEqual(individual!);
    // 示意價格下，用 20 塊分享盒湊 24 塊比每人加購划算
    const names = plan.orders[0].lines.map((l) => l.offerId);
    expect(names).toContain("nugget20");
  });

  it("想喝咖啡的人不會被換成可樂", async () => {
    const req = base([person("A", [[["bigmac"], 1], [["americano"], 1]])]);
    const plan = await solveOrder(sampleMenu, req);
    expectSatisfied(sampleMenu, req, plan);
    const got = plan.allocations[0].items.map((i) => i.itemId);
    expect(got).toContain("americano");
    expect(got).not.toContain("coke_m");
  });

  it("大薯可以滿足想吃中薯的需求（升級替代）", async () => {
    const menu: Menu = {
      ...sampleMenu,
      offers: sampleMenu.offers.filter((o) => o.id !== "fries_m_a" && o.id !== "bigmac_meal"),
    };
    const req = base([person("A", [[["fries_m"], 1]])]);
    const plan = await solveOrder(menu, req);
    expectSatisfied(menu, req, plan);
    expect(plan.allocations[0].items[0].itemId).toBe("fries_l");
  });

  it("每單限用一張券：允許拆單時會拆成兩單用兩張券", async () => {
    const req = base([person("A", [[["nugget"], 12]]), person("B", [[["nugget"], 12]])], {
      ownedOffers: { coupon_nugget_bogo: 2 },
    });
    const single = await solveOrder(sampleMenu, req);
    const split = await solveOrder(sampleMenu, { ...req, allowSplit: true, maxOrders: 3 });
    expectSatisfied(sampleMenu, req, single);
    expectSatisfied(sampleMenu, req, split);
    expect(split.orders.length).toBe(2);
    expect(split.total).toBe(138);
    expect(split.total).toBeLessThan(single.total);
  });

  it("沒有持有優惠券時不會用到它", async () => {
    const req = base([person("A", [[["nugget"], 12]])]);
    const plan = await solveOrder(sampleMenu, req);
    const used = plan.orders.flatMap((o) => o.lines.map((l) => l.offerId));
    expect(used).not.toContain("coupon_nugget_bogo");
  });

  it("外送：計入外送費與最低消費，1+1 不提供外送", async () => {
    const req = base([person("A", [[["mcchicken"], 1]])], { channel: "delivery" });
    const plan = await solveOrder(sampleMenu, req);
    expectSatisfied(sampleMenu, req, plan);
    expect(plan.orders[0].subtotal).toBeGreaterThanOrEqual(200);
    expect(plan.orders[0].fee).toBe(50);
    expect(plan.orders[0].lines.map((l) => l.offerId)).not.toContain("one_plus_one");
  });

  it("買不到的東西回傳 infeasible", async () => {
    const menu: Menu = { ...sampleMenu, items: [...sampleMenu.items, { id: "pie", name: "派" }] };
    const plan = await solveOrder(menu, base([person("A", [[["pie"], 1]])]));
    expect(plan.status).toBe("infeasible");
  });
});

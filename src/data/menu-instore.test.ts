import { describe, expect, it } from "vitest";
import { solveIndividually, solveOrder } from "@/engine/solve";
import type { OrderRequest, Person } from "@/engine/types";
import { instoreMenu as menu, itemCategories } from "./menu-instore";

const person = (id: string, wants: [string[], number][]): Person => ({
  id,
  name: id,
  wants: wants.map(([acceptable, qty]) => ({ acceptable, qty })),
});
const req = (people: Person[], extra: Partial<OrderRequest> = {}): OrderRequest => ({
  channel: "instore",
  period: "regular",
  people,
  allowSplit: false,
  ...extra,
});
const used = (plan: Awaited<ReturnType<typeof solveOrder>>) =>
  plan.orders.flatMap((o) => o.lines.map((l) => l.offerId));

describe("店內菜單資料", () => {
  it("offer id 不重複，引用的品項都存在", () => {
    const ids = menu.offers.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    const itemIds = new Set(menu.items.map((i) => i.id));
    for (const o of menu.offers) {
      const refs = [...o.items, ...(o.slots ?? []).flatMap((s) => s.options.flatMap((x) => x.items))];
      for (const r of refs) expect(itemIds.has(r.itemId), `${o.id} → ${r.itemId}`).toBe(true);
    }
  });

  it("點餐介面分類裡的品項都存在，且不重複", () => {
    const itemIds = new Set(menu.items.map((i) => i.id));
    const listed = itemCategories.flatMap((c) => c.ids);
    for (const id of listed) expect(itemIds.has(id), id).toBe(true);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it("ABC 套餐 = 單點 + 70、DE = 單點 + 104", () => {
    const price = (id: string) => menu.offers.find((o) => o.id === id)!.price.instore!;
    expect(price("bigarch_abc")).toBe(239);
    expect(price("bigarch_de")).toBe(273);
    expect(price("bigmac_abc")).toBe(148);
  });
});

describe("用真實菜單求解", () => {
  it("一人：大麥克 + 中薯 + 中杯可樂 → 大麥克 ABC 餐 148", async () => {
    const plan = await solveOrder(menu, req([person("A", [[["bigmac"], 1], [["fries_m"], 1], [["coke_m"], 1]])]));
    expect(plan.status).toBe("optimal");
    expect(plan.total).toBe(148);
    expect(used(plan)).toEqual(["bigmac_abc"]);
  });

  it("四人各要中杯可樂：用不到分享盒時，不會出現買一送一", async () => {
    const people = ["A", "B", "C", "D"].map((n) => person(n, [[["coke_m"], 1]]));
    const plan = await solveOrder(menu, req(people));
    expect(plan.status).toBe("optimal");
    expect(used(plan).some((id) => id.startsWith("bogo_"))).toBe(false);
  });

  it("四人各要 6 塊雞塊 + 中杯可樂：分享盒 + 飲料買一送一", async () => {
    const people = ["A", "B", "C", "D"].map((n) => person(n, [[["nugget"], 6], [["coke_m"], 1]]));
    const r = req(people);
    const plan = await solveOrder(menu, r);
    expect(plan.status).toBe("optimal");
    const ids = used(plan);
    expect(ids.some((id) => id.startsWith("box_"))).toBe(true);
    // 每盒最多 2 組，一盒剛好 4 杯
    expect(ids.filter((id) => id === "bogo_coke_m").length).toBe(1);
    const bogo = plan.orders[0].lines.find((l) => l.offerId === "bogo_coke_m")!;
    expect(bogo.qty).toBe(2);
    const individual = await solveIndividually(menu, r);
    expect(plan.total).toBeLessThan(individual!);
  });

  it("四人套餐情境在合理時間內算完", async () => {
    const people = ["A", "B", "C", "D"].map((n, i) =>
      person(n, [
        [["bigmac"], 1],
        [["fries_m"], 1],
        [[i === 3 ? "classic_americano_hot" : "coke_m"], 1],
        [["nugget"], 6],
      ]),
    );
    const t = performance.now();
    const plan = await solveOrder(menu, req(people, { allowSplit: true, maxOrders: 3 }));
    const ms = performance.now() - t;
    expect(plan.status).toBe("optimal");
    expect(ms).toBeLessThan(5000);
  });
});

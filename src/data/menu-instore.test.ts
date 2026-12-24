import { describe, expect, it } from "vitest";
import { solveIndividually, solveOrder } from "@/engine/solve";
import type { OrderRequest, Person } from "@/engine/types";
import { catalogCoupons, couponOffers, withCoupons } from "./coupons";
import { deliveryMenu } from "./menu-delivery";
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
    for (const id of ["mentai_angus", "mentai_spicy_chicken", "mentai_double_salmon"]) {
      expect(price(id)).toBe(149);
      expect(price(`${id}_abc`)).toBe(219);
      expect(price(`${id}_de`)).toBe(253);
      const delivery = (x: string) => deliveryMenu.offers.find((o) => o.id === `d_${x}`)!.price.delivery;
      expect([id, `${id}_abc`, `${id}_def`].map(delivery)).toEqual([154, 224, 289]);
    }
  });

  it("套餐固定附的薯條、杯子都有標在 includes，結果才會列出「內含」", async () => {
    for (const m of [menu, deliveryMenu]) {
      const meals = m.offers.filter((o) => /_(de|def|cup)$/.test(o.id) && o.kind === "meal");
      expect(meals.length).toBeGreaterThan(0);
      for (const o of meals) {
        const side = o.items.filter((i) => i.itemId.startsWith("fries_") || i.itemId === "color_cup");
        expect(side.length, o.id).toBeGreaterThan(0);
        expect(o.includes, o.id).toEqual(side);
      }
    }
    // 計算結果和套餐折價券都要帶著
    const wants = [person("A", [[["smoky_crispy"], 1], [["nugget"], 6], [["fries_s"], 1], [["coke_m"], 1]])];
    const coupon = { def: catalogCoupons(menu).find((c) => c.id === "crispy_meal_15off_2")!, count: 1 };
    for (const m of [menu, withCoupons(menu, [coupon])]) {
      const plan = await solveOrder(m, req(wants));
      const meal = plan.orders[0].lines.find((l) => l.offerId.endsWith("smoky_crispy_de"))!;
      expect(meal.includes).toEqual([{ itemId: "fries_s", qty: 1 }]);
    }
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

  it("甜心卡：有勾選才用，買 6 塊雞塊送小薯", async () => {
    const people = [person("A", [[["nugget"], 6], [["fries_s"], 1]])];
    const without = await solveOrder(menu, req(people));
    expect(used(without).some((id) => id.startsWith("sweet_"))).toBe(false);
    const withCard = await solveOrder(menu, req(people, { ownedGroups: { sweetheart: 1 } }));
    expect(withCard.total).toBe(68);
    const line = withCard.orders[0].lines[0];
    expect(line.offerId).toBe("sweet_nugget6");
    expect(line.kind).toBe("coupon");
    expect(line.units[0].choices[0].label).toBe("小薯");
  });

  it("甜心卡：同一組 A+B 每單限一次，不同組合可以同單", async () => {
    const coupons = (p: Awaited<ReturnType<typeof solveOrder>>) =>
      p.orders.flatMap((o) => o.lines).filter((l) => l.kind === "coupon");
    // 兩人都要大杯玉米湯 + 小薯：同組合只能一組
    const same = ["A", "B"].map((n) => person(n, [[["corn_soup_l"], 1], [["fries_s"], 1]]));
    const p1 = await solveOrder(menu, req(same, { ownedGroups: { sweetheart: 1 } }));
    expect(p1.status).toBe("optimal");
    for (const l of coupons(p1)) for (const c of l.choices) expect(c.qty, `${l.name} 送 ${c.label}`).toBe(1);
    const soupFries = coupons(p1).find((l) => l.offerId === "sweet_corn_soup_l");
    expect(soupFries?.choices.filter((c) => c.label === "小薯").length ?? 0).toBeLessThanOrEqual(1);
    // 大杯玉米湯 + 小薯、大杯玉米湯 + 蛋捲冰淇淋：不同組合，兩組都能用
    const diff = [person("A", [[["corn_soup_l"], 1], [["fries_s"], 1]]), person("B", [[["corn_soup_l"], 1], [["cone"], 1]])];
    const p2 = await solveOrder(menu, req(diff, { ownedGroups: { sweetheart: 1 } }));
    expect(coupons(p2).reduce((s, l) => s + l.qty, 0)).toBe(2);
    expect(p2.total).toBe(116);
  });

  it("甜心卡：多送的品項顯示 B 區任選，並排除同單用過的組合", async () => {
    const plan = await solveOrder(menu, req([person("A", [[["coke_m"], 3]])], { ownedGroups: { sweetheart: 1 } }));
    expect(plan.total).toBe(76);
    // 不會叫人買沒點的 Zero 來送可樂
    expect(new Set(used(plan))).toEqual(new Set(["sweet_coke_m"]));
    const units = plan.orders[0].lines.flatMap((l) => l.units);
    expect(units).toHaveLength(2);
    const free = units.flatMap((u) => u.choices).filter((c) => c.picks);
    expect(free).toHaveLength(1);
    expect(free[0].label).toBe("B 區任選");
    // 中可樂送中可樂已經用掉，同一張單不能再選
    expect(free[0].picks).not.toContain("可口可樂（中）");
    expect(free[0].picks).toContain("小薯");
    expect(free[0].picks).toHaveLength(11);
    expect(plan.surplus).toEqual([]);
    expect(plan.freePicks).toEqual([{ label: "B 區任選", qty: 1 }]);
  });

  it("甜心卡：有點的贈品照舊顯示名稱", async () => {
    const plan = await solveOrder(menu, req([person("A", [[["nugget"], 6], [["fries_s"], 1]])], { ownedGroups: { sweetheart: 1 } }));
    expect(plan.freePicks).toEqual([]);
    expect(plan.orders[0].lines[0].units[0].choices).toEqual([{ slot: "送", label: "小薯", extra: 0 }]);
  });

  describe("App 優惠券同單規則", () => {
    const spend = (id: string, minSpend: number, amount: number, count = 1) => ({
      def: { id, title: id, rule: { type: "discount" as const, minSpend, amount } },
      count,
    });
    const catalog = (id: string, count = 1) => ({ def: catalogCoupons(menu).find((c) => c.id === id)!, count });

    it("滿額才送，可以和甜心卡同單", async () => {
      const m = withCoupons(menu, [catalog("spend300_nugget6")]);
      const cheap = await solveOrder(m, req([person("A", [[["nugget"], 6]])]));
      expect(used(cheap).some((id) => id.startsWith("cp_"))).toBe(false);
      // 一般品項：大麥克 78×2＋ABC 餐 148＝304，滿 300 送雞塊；
      // 甜心卡 190 元（大薯×2 送可樂、小薯；大杯玉米湯送可樂）不計入門檻
      const people = ["A", "B", "C"].map((n) => person(n, [[["bigmac"], 1], [["fries_m"], 1], [["coke_m"], 1]]));
      people.push(person("D", [[["nugget"], 6], [["corn_soup_l"], 1], [["fries_s"], 1]]));
      const plan = await solveOrder(m, req(people, { ownedGroups: { sweetheart: 1 } }));
      expect(plan.orders).toHaveLength(1);
      expect(used(plan)).toContain("cp_spend300_nugget6");
      expect(used(plan).some((id) => id.startsWith("sweet_"))).toBe(true);
      expect(plan.total).toBe(304 + 190);
    });

    it("不同的券可以同單，同一張券每單限用 1 張", async () => {
      const cones = [person("A", [[["cone"], 4], [["lemon_tea_m"], 2]])];
      const m = withCoupons(menu, [catalog("cone_bogo", 2), catalog("lemon_tea_bogo")]);
      const couponQty = (p: Awaited<ReturnType<typeof solveOrder>>) =>
        p.orders.map((o) => o.lines.filter((l) => l.offerId.startsWith("cp_cone_bogo")).reduce((s, l) => s + l.qty, 0));
      const one = await solveOrder(m, req(cones));
      expect(couponQty(one)).toEqual([1]);
      expect(used(one).some((id) => id.startsWith("cp_lemon_tea_bogo"))).toBe(true);
      const split = await solveOrder(m, req(cones, { allowSplit: true, maxOrders: 2 }));
      expect(couponQty(split)).toEqual([1, 1]);
      expect(split.total).toBeLessThan(one.total);
    });

    it("滿額門檻不計入其他優惠券和甜心卡的金額", async () => {
      const combo = { def: { id: "combo", title: "combo", rule: { type: "combo" as const, price: 99, items: [{ itemId: "bigmac", qty: 1 }, { itemId: "fries_m", qty: 1 }] } }, count: 1 };
      const people = [person("A", [[["bigmac"], 1], [["fries_m"], 1]])];
      const both = await solveOrder(withCoupons(menu, [combo, spend("s90", 90, 5)]), req(people));
      expect(both.total).toBe(99);
      expect(used(both)).toEqual(["cp_combo"]);
      // 買 6 塊雞塊 68 元送小薯：68 元不能湊滿 60
      const sweet = await solveOrder(
        withCoupons(menu, [spend("s60", 60, 5)]),
        req([person("A", [[["nugget"], 6], [["fries_s"], 1]])], { ownedGroups: { sweetheart: 1 } }),
      );
      expect(sweet.total).toBe(68);
    });

    it("多張滿額券的門檻要分別滿足", async () => {
      const m = withCoupons(menu, [spend("a", 100, 10), spend("b", 100, 10)]);
      const meal = (n: number) => [person("A", [[["bigmac"], n], [["fries_m"], n], [["coke_m"], n]])];
      expect((await solveOrder(m, req(meal(1)))).total).toBe(148 - 10);
      expect((await solveOrder(m, req(meal(2)))).total).toBe(148 * 2 - 20);
    });
  });

  it("常見優惠券清單：每張都能展開，引用的品項都存在", () => {
    const itemIds = new Set(menu.items.map((i) => i.id));
    for (const def of catalogCoupons(menu)) {
      const { offers } = couponOffers(menu, def, 1);
      expect(offers.length, def.id).toBeGreaterThan(0);
      for (const o of offers) {
        const refs = [...o.items, ...(o.slots ?? []).flatMap((s) => s.options.flatMap((x) => x.items))];
        for (const r of refs) expect(itemIds.has(r.itemId), `${o.id} → ${r.itemId}`).toBe(true);
      }
    }
  });

  it("常見優惠券清單：名稱、使用範圍、失效日都有填", () => {
    const all = catalogCoupons(menu);
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
    for (const c of all) {
      expect(c.title.trim(), `${c.id} 缺名稱`).not.toBe("");
      expect(c.channels.length, `${c.id} 缺使用範圍`).toBeGreaterThan(0);
      if (c.expiryVaries) continue;
      const d = new Date(`${c.expires}T00:00:00Z`);
      const valid = !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === c.expires;
      expect(valid, `${c.id} 失效日不是有效的 YYYY-MM-DD：${c.expires}`).toBe(true);
    }
  });

  it("12/22 新增的券：買一送一、滿 250 送中薯、套餐折 15", async () => {
    const totalWith = async (id: string, wants: [string[], number][]) => {
      const def = catalogCoupons(menu).find((c) => c.id === id)!;
      const plan = await solveOrder(withCoupons(menu, [{ def, count: 1 }]), req([person("A", wants)]));
      expect(used(plan).some((x) => x.startsWith(`cp_${id}`)), id).toBe(true);
      return plan.total;
    };
    expect(await totalWith("fries_l_bogo", [[["fries_l"], 2]])).toBe(66);
    expect(await totalWith("nugget6_bogo", [[["nugget"], 12]])).toBe(68);
    expect(await totalWith("oreo_flurry_bogo", [[["oreo_flurry"], 2]])).toBe(59);
    expect(await totalWith("spend250_fries_m", [[["bigmac"], 2], [["fries_m"], 3], [["coke_m"], 2]])).toBe(148 * 2);
    expect(await totalWith("crispy_meal_15off_2", [[["smoky_crispy"], 1], [["fries_m"], 1], [["coke_m"], 1]])).toBe(99 + 70 - 15);
    expect(await totalWith("survey_mcchicken", [[["mcchicken"], 1], [["fries_s"], 1]])).toBe(48);
    expect(await totalWith("survey_mcchicken", [[["mcchicken"], 1], [["cone"], 1]])).toBe(48);
  });

  it("使用者 12/22 用 App 實測過的組合", async () => {
    const run = (ids: string[], wants: [string[], number][], sweet = 0) =>
      solveOrder(
        withCoupons(menu, ids.map((id) => ({ def: catalogCoupons(menu).find((c) => c.id === id)!, count: 1 }))),
        req([person("A", wants)], { ownedGroups: { sweetheart: sweet } }),
      );
    // 兩張買一送一同單，再加甜心卡
    const two: [string[], number][] = [[["fries_l"], 2], [["oreo_flurry"], 2]];
    expect((await run(["fries_l_bogo", "oreo_flurry_bogo"], two)).total).toBe(125);
    const withSweet = await run(["fries_l_bogo", "oreo_flurry_bogo"], [...two, [["corn_soup_l"], 1], [["cone"], 1]], 1);
    expect(withSweet.total).toBe(183);
    // 1+1 的金額可以湊滿 250：套餐 164 + 1+1 兩組 100
    const p = await run(["spend250_fries_m"], [[["bigmac"], 1], [["coke_m"], 1], [["fries_m"], 2], [["mcchicken"], 2], [["coke_s"], 2]]);
    expect(used(p)).toContain("cp_spend250_fries_m");
    expect(p.total).toBe(264);
  });

  it("限手機點餐和限餐廳出示的券不能同單，拆單就都能用", async () => {
    const m = withCoupons(
      menu,
      ["spend250_fries_m", "nugget6_bogo", "oreo_flurry_bogo"].map((id) => ({
        def: catalogCoupons(menu).find((c) => c.id === id)!,
        count: 1,
      })),
    );
    const wants: [string[], number][] = [[["bigmac"], 2], [["fries_m"], 3], [["coke_m"], 2], [["nugget"], 12], [["oreo_flurry"], 2]];
    const has = (ids: string[], c: string) => ids.some((id) => id.startsWith(`cp_${c}`));
    const one = used(await solveOrder(m, req([person("A", wants)])));
    expect(has(one, "spend250_fries_m") && has(one, "nugget6_bogo")).toBe(false);
    expect(has(one, "oreo_flurry_bogo")).toBe(true);
    const split = await solveOrder(m, req([person("A", wants)], { allowSplit: true, maxOrders: 2 }));
    expect(split.total).toBe(148 * 2 + 68 + 59);
    for (const o of split.orders) {
      const ids = o.lines.map((l) => l.offerId);
      expect(has(ids, "spend250_fries_m") && has(ids, "nugget6_bogo")).toBe(false);
    }
  });

  it("買套餐送蘋果派：一張券只能用一次", async () => {
    const def = catalogCoupons(menu).find((c) => c.id === "meal_apple_pie")!;
    const people = ["A", "B"].map((n) => person(n, [[["bigmac"], 1], [["fries_m"], 1], [["coke_m"], 1], [["pie_apple"], 1]]));
    const plan = await solveOrder(withCoupons(menu, [{ def, count: 1 }]), req(people));
    const lines = plan.orders.flatMap((o) => o.lines).filter((l) => l.kind === "app_coupon");
    expect(lines.reduce((s, l) => s + l.qty, 0)).toBe(1);
    expect(plan.total).toBe(148 * 2 + 40);
  });

  it("三種方案：全部單點、只用套餐、全部使用", async () => {
    const wants = [person("A", [[["bigmac"], 2], [["fries_m"], 2], [["coke_m"], 2], [["nugget"], 6]])];
    const singles = await solveOrder(menu, req(wants, { allowedKinds: ["single"], exactItems: true }));
    expect(singles.total).toBe(78 * 2 + 50 * 2 + 38 * 2 + 68);
    expect(singles.orders[0].lines.every((l) => l.kind === "single")).toBe(true);
    const meals = await solveOrder(menu, req(wants, { allowedKinds: ["single", "meal"], excludeTags: ["one_plus_one"] }));
    expect(meals.orders[0].lines.some((l) => l.offerId.startsWith("1p1_"))).toBe(false);
    expect(meals.total).toBeLessThan(singles.total);
    const all = await solveOrder(menu, req(wants));
    expect(all.total).toBeLessThanOrEqual(meals.total);
  });

  it("全部單點不升級替代：要中薯就買中薯", async () => {
    // 只能買剛好的小薯，不會用中薯、大薯或其他東西代替
    const plan = await solveOrder(menu, req([person("A", [[["fries_s"], 1]])], { allowedKinds: ["single"], exactItems: true }));
    expect(plan.orders[0].lines.map((l) => l.offerId)).toEqual(["fries_s"]);
  });

  it("滿額門檻不計單買變色杯", async () => {
    const def = catalogCoupons(menu).find((c) => c.id === "spend300_nugget6")!;
    const m = withCoupons(menu, [{ def, count: 1 }]);
    // 變色杯 139 + 大麥克 ABC 148 + 雞塊 = 單買變色杯不算，門檻不夠
    const p = await solveOrder(m, req([person("A", [[["color_cup"], 1], [["bigmac"], 1], [["fries_m"], 1], [["coke_m"], 1], [["nugget"], 6]])]));
    expect(used(p).some((id) => id.startsWith("cp_"))).toBe(false);
  });

  it("蛋捲買一送一、套餐折 15、滿額折抵", async () => {
    const all = catalogCoupons(menu);
    const cone = await solveOrder(
      withCoupons(menu, [{ def: all.find((c) => c.id === "cone_bogo")!, count: 1 }]),
      req([person("A", [[["cone"], 2]])]),
    );
    expect(cone.total).toBe(18);
    const crispy = await solveOrder(
      withCoupons(menu, [{ def: all.find((c) => c.id === "crispy_meal_15off")!, count: 1 }]),
      req([person("A", [[["cajun_crispy"], 1], [["fries_m"], 1], [["coke_m"], 1]])]),
    );
    expect(crispy.total).toBe(99 + 70 - 15);
    const discount = {
      id: "d",
      title: "滿 199 折 30",
      rule: { type: "discount" as const, minSpend: 199, amount: 30 },
    };
    const d = await solveOrder(
      withCoupons(menu, [{ def: discount, count: 1 }]),
      req([person("A", [[["bigarch"], 1], [["fries_m"], 1], [["coke_m"], 1]])]),
    );
    expect(d.total).toBe(239 - 30);
  });

  it("套餐逐份明細：不同飲料分開列出", async () => {
    const people = [
      person("A", [[["bigmac"], 1], [["fries_m"], 1], [["coke_m"], 1]]),
      person("B", [[["bigmac"], 1], [["fries_m"], 1], [["classic_americano_hot"], 1]]),
    ];
    const plan = await solveOrder(menu, req(people));
    const meal = plan.orders[0].lines.find((l) => l.offerId === "bigmac_abc")!;
    expect(meal.qty).toBe(2);
    expect(meal.units.length).toBe(2);
    expect(meal.units.every((u) => u.qty === 1)).toBe(true);
  });
});

import type { Channel, GroupRule, ItemQty, Menu, Offer, Slot } from "@/engine/types";

/**
 * App 優惠券的通用定義。常見券清單與使用者自訂範本都用這個格式，
 * 再由 couponOffers() 依菜單展開成可計算的 Offer。
 *
 * 共同規則（使用者 2026-12-22 用 App 實測）：
 * - 不同的券可以同單，也可以和甜心卡同單；同一張券每單限用 1 張（官方 FAQ：每券限兌換一次）。
 * - 滿額券的門檻不能計入其他優惠券和甜心卡的金額，1+1 可以計入；多張滿額券的門檻要分別滿足（官方優惠券頁）。
 */
export type CouponRule =
  /** 單筆滿額送：滿 minSpend 元送 items；有 oneOf 時再從中擇一組 */
  | { type: "gift"; minSpend: number; items: ItemQty[]; oneOf?: ItemQty[][] }
  /** 單筆滿額折抵：滿 minSpend 元折 amount 元 */
  | { type: "discount"; minSpend: number; amount: number }
  /** 優惠價組合：price 元買 items */
  | { type: "combo"; price: number; items: ItemQty[] }
  /** 單點買一送一：指定的單點 offer，付一份價錢拿兩份 */
  | { type: "bogo"; offerIds: string[] }
  /**
   * 買指定餐點送／折：買 offerIds 其中一份（套餐的配餐、飲料照常選），
   * 折 amountOff 元，並送 gifts 其中一組（多組代表可擇一）。
   */
  | { type: "buy"; offerIds: string[]; amountOff?: number; gifts?: ItemQty[][] };

export interface CouponDef {
  id: string;
  title: string;
  /** 本券失效日（含當天），YYYY-MM-DD */
  expires?: string;
  /** 解讀規則時的假設，顯示給使用者 */
  note?: string;
  /** 可用通路；未指定 = 只限手機點餐（店內） */
  channels?: Channel[];
  /** 店內只有一種兌換方式：mobile = 限手機點餐，restaurant = 限在餐廳出示 QR Code；兩種不能同單 */
  redeem?: "mobile" | "restaurant";
  rule: CouponRule;
}

/**
 * 本期常見優惠券（維護者新增）：名稱、使用範圍、失效日都必填，漏填型別檢查就不會過。
 * 每個人期限不同的券（例如問卷禮）不填 expires，改標 expiryVaries: true。
 */
export type CatalogCoupon = CouponDef & { channels: Channel[] } & (
    | { expires: string; expiryVaries?: never }
    | { expires?: never; expiryVaries: true }
  );

export const couponChannels = (def: CouponDef): Channel[] => def.channels ?? ["instore"];

const q = (itemId: string, qty = 1): ItemQty => ({ itemId, qty });

/** 同一組主餐的 ABC／DE 套餐 offer id */
export const mealIds = (menu: Menu, suffixes: ("abc" | "de" | "cup")[], mains?: string[]) =>
  menu.offers
    .filter((o) => o.kind === "meal" && suffixes.some((s) => o.id.endsWith(`_${s}`)))
    .filter((o) => !mains || mains.some((m) => o.id === `${m}_abc` || o.id === `${m}_de` || o.id === `${m}_cup`))
    .map((o) => o.id);

/**
 * 本期常見優惠券：維護者定期用 App「回饋優惠」頁截圖更新。
 * 來源：screenshots/coupons IMG_3737–3742（2026-12-07）、使用者口述（2026-12-22）。
 * 「超值全餐」＝ ABC 與 DE 餐，不含變色杯特餐（使用者確認）；
 * 「指定」套餐若 App 未列出範圍，暫以全部主餐計算。
 */
export function catalogCoupons(menu: Menu): CatalogCoupon[] {
  const valueMeals = mealIds(menu, ["abc", "de"]);
  return [
    // 2026-12-22 使用者提供
    {
      // 和 12/17 到期的那張內容相同；用新 id，之前勾過舊券的人才不會被自動勾選
      id: "crispy_meal_15off_2",
      title: "煙燻／肯瓊勁脆雞腿堡套餐折 $15",
      expires: "2027-01-18",
      channels: ["instore", "delivery"],
      note: "ABC、DE 餐適用，變色杯特餐不適用",
      rule: { type: "buy", offerIds: mealIds(menu, ["abc", "de"], ["smoky_crispy", "cajun_crispy"]), amountOff: 15 },
    },
    {
      id: "fries_l_bogo",
      title: "單點大薯買一送一",
      expires: "2026-12-27",
      channels: ["instore", "delivery"],
      rule: { type: "bogo", offerIds: ["fries_l"] },
    },
    {
      id: "nugget6_bogo",
      title: "單點 6 塊麥克雞塊買一送一",
      expires: "2026-12-27",
      channels: ["instore"],
      note: "只能在餐廳出示 QR Code，不能用手機點餐",
      redeem: "restaurant",
      rule: { type: "bogo", offerIds: ["nugget6"] },
    },
    {
      id: "oreo_flurry_bogo",
      title: "單點 OREO 冰炫風買一送一",
      expires: "2026-12-27",
      channels: ["instore", "delivery"],
      rule: { type: "bogo", offerIds: ["oreo_flurry"] },
    },
    {
      id: "spend250_fries_m",
      title: "單筆滿 $250 送中薯",
      expires: "2026-12-27",
      channels: ["instore"],
      note: "限手機點餐",
      redeem: "mobile",
      rule: { type: "gift", minSpend: 250, items: [q("fries_m")] },
    },
    {
      id: "spend399_crispy",
      title: "單筆滿 $399 送 1 塊麥脆雞腿（原味或辣味）",
      expires: "2026-12-27",
      channels: ["delivery"],
      rule: { type: "gift", minSpend: 399, items: [], oneOf: [[q("crispy_orig")], [q("crispy_spicy")]] },
    },
    {
      // 填餐廳滿意度調查拿到的券，每個人的期限不同；薯餅等早餐菜單建立後再加
      id: "survey_mcchicken",
      title: "問卷禮：單點麥香雞送小薯或蛋捲冰淇淋",
      expiryVaries: true,
      channels: ["instore"],
      note: "期限看你的券；也可以選薯餅，但速算堡還沒有早餐品項",
      rule: { type: "buy", offerIds: ["mcchicken"], gifts: [[q("fries_s")], [q("cone")]] },
    },
    // 2026-12-07 截圖
    {
      id: "spend300_nugget6",
      title: "單筆滿 $300 送 6 塊麥克雞塊",
      expires: "2026-12-13",
      note: "限手機點餐／歡樂送；門檻含飲料，不含單買變色杯等周邊",
      channels: ["instore", "delivery"],
      rule: { type: "gift", minSpend: 300, items: [q("nugget", 6)] },
    },
    {
      id: "crispy_meal_15off",
      title: "煙燻／肯瓊勁脆雞腿堡套餐折 $15",
      expires: "2026-12-17",
      channels: ["instore"],
      note: "ABC、DE 餐適用，變色杯特餐不適用",
      rule: { type: "buy", offerIds: mealIds(menu, ["abc", "de"], ["smoky_crispy", "cajun_crispy"]), amountOff: 15 },
    },
    {
      id: "nugget4_corn_soup",
      title: "單點 4 塊麥克雞塊送小杯玉米湯",
      expires: "2027-01-05",
      channels: ["instore"],
      rule: { type: "buy", offerIds: ["nugget4"], gifts: [[q("corn_soup_s")]] },
    },
    {
      id: "meal_soup_or_fries",
      title: "買指定超值全餐送小杯玉米湯或中薯",
      expires: "2027-01-07",
      channels: ["instore"],
      note: "指定範圍未列出，暫以全部 ABC、DE 餐計算",
      rule: { type: "buy", offerIds: valueMeals, gifts: [[q("corn_soup_s")], [q("fries_m")]] },
    },
    {
      id: "meal_corn_soup",
      title: "買超值全餐送小杯玉米湯",
      expires: "2026-12-13",
      channels: ["instore"],
      rule: { type: "buy", offerIds: valueMeals, gifts: [[q("corn_soup_s")]] },
    },
    {
      id: "meal_apple_pie",
      title: "買超值全餐送蘋果派",
      expires: "2026-12-13",
      channels: ["instore"],
      rule: { type: "buy", offerIds: valueMeals, gifts: [[q("pie_apple")]] },
    },
    {
      id: "cone_bogo",
      title: "單點蛋捲冰淇淋買一送一",
      expires: "2026-12-13",
      channels: ["instore"],
      rule: { type: "bogo", offerIds: ["cone"] },
    },
    {
      id: "coke_sprite_bogo",
      title: "單點中杯可樂（含 Zero）／雪碧買一送一",
      expires: "2026-12-15",
      channels: ["instore"],
      note: "暫以兩杯同口味計算",
      rule: { type: "bogo", offerIds: ["coke_m", "zero_m", "sprite_m"] },
    },
    {
      id: "lemon_tea_bogo",
      title: "單點中杯檸檬風味紅茶買一送一",
      expires: "2026-12-15",
      channels: ["instore"],
      rule: { type: "bogo", offerIds: ["lemon_tea_m"] },
    },
  ];
}

export const CATALOG_UPDATED = "2026-12-22";

/** 一張券展開成的 offers，以及限制它總共能用幾次的群組 */
export function couponOffers(
  menu: Menu,
  def: CouponDef,
  count: number,
  channel: Channel = "instore",
): { offers: Offer[]; group: GroupRule } {
  const groupId = `cp_${def.id}`;
  const base = {
    kind: "app_coupon" as const,
    group: groupId,
    notCountedForMinSpend: true,
    periods: ["regular" as const],
  };
  const byId = new Map(menu.offers.map((o) => [o.id, o]));
  /** 外送菜單的 offer id 多了 d_ 前綴；自訂券用店內 id 選的也能對應 */
  const find = (id: string) => byId.get(id) ?? byId.get(`d_${id}`);
  const at = (n: number) => ({ [channel]: n });
  const r = def.rule;
  /** 多種贈品擇一的欄位；只有一種時直接放進 items */
  const giftSlotOf = (gifts: ItemQty[][]): Slot[] =>
    gifts.length > 1 ? [{ id: "gift", name: "送", freePickLabel: "任選一種", options: gifts.map((items) => ({ items, extra: 0 })) }] : [];
  let offers: Offer[] = [];

  if (r.type === "gift") {
    offers = [{ ...base, id: `${groupId}`, name: def.title, price: at(0), items: r.items, slots: giftSlotOf(r.oneOf ?? []), minSpend: r.minSpend }];
  } else if (r.type === "discount") {
    offers = [{ ...base, id: `${groupId}`, name: def.title, price: at(-r.amount), items: [], minSpend: r.minSpend }];
  } else if (r.type === "combo") {
    offers = [{ ...base, id: `${groupId}`, name: def.title, price: at(r.price), items: r.items }];
  } else {
    for (const oid of r.offerIds) {
      const o = find(oid);
      const p = o?.price[channel];
      if (!o || o.unavailable || p === undefined) continue;
      if (r.type === "bogo") {
        offers.push({
          ...base,
          id: `${groupId}__${oid}`,
          name: `${def.title}：${o.name} 2 份`,
          price: at(p),
          items: o.items.map((i) => ({ ...i, qty: i.qty * 2 })),
        });
      } else {
        const gifts = r.gifts ?? [];
        offers.push({
          ...base,
          id: `${groupId}__${oid}`,
          name: `${def.title}：${o.name}`,
          price: at(p - (r.amountOff ?? 0)),
          items: [...o.items, ...(gifts.length === 1 ? gifts[0] : [])],
          includes: o.includes,
          slots: [...(o.slots ?? []), ...giftSlotOf(gifts)],
        });
      }
    }
  }
  return { offers, group: { id: groupId, maxPerOrder: 1, maxTotal: count } };
}

/** 把選用的優惠券加進菜單 */
export function withCoupons(
  menu: Menu,
  selected: { def: CouponDef; count: number }[],
  channel: Channel = "instore",
): Menu {
  const active = selected.filter((s) => s.count > 0 && couponChannels(s.def).includes(channel));
  // 限手機點餐和限餐廳出示的券不能同單：每一對共用一個「每單限 1 張」的群組
  const pairs = active
    .filter((a) => a.def.redeem === "mobile")
    .flatMap((a) =>
      active
        .filter((b) => b.def.redeem === "restaurant")
        .map((b) => ({ id: `redeem_${a.def.id}_${b.def.id}`, members: [a.def.id, b.def.id] })),
    );
  const extra = active.map((s) => {
    const { offers, group } = couponOffers(menu, s.def, s.count, channel);
    const shared = pairs.filter((p) => p.members.includes(s.def.id)).map((p) => p.id);
    return { offers: offers.map((o) => ({ ...o, group: [group.id, ...shared] })), group };
  });
  return {
    ...menu,
    offers: [...menu.offers, ...extra.flatMap((e) => e.offers)],
    groups: [
      ...(menu.groups ?? []),
      ...extra.map((e) => e.group),
      ...pairs.map((p) => ({ id: p.id, maxPerOrder: 1 })),
    ],
  };
}

/** 產生自訂券的名稱 */
export function describeRule(menu: Menu, r: CouponRule): string {
  const name = new Map(menu.items.map((i) => [i.id, i.name]));
  const offerName = new Map(menu.offers.map((o) => [o.id, o.name]));
  const list = (items: ItemQty[]) =>
    items
      .map((i) => {
        const n = name.get(i.itemId) ?? i.itemId;
        // 以「塊」計算的品項 1 塊也顯示數量
        return `${n}${i.qty > 1 || n.includes("（塊）") ? ` ×${i.qty}` : ""}`;
      })
      .join("＋") || "（未選）";
  switch (r.type) {
    case "gift":
      return `單筆滿 $${r.minSpend} 送 ${list(r.items)}`;
    case "discount":
      return `單筆滿 $${r.minSpend} 折 $${r.amount}`;
    case "combo":
      return `${list(r.items)} 優惠價 $${r.price}`;
    case "bogo":
      return `${r.offerIds.map((id) => offerName.get(id) ?? id).join("／") || "（未選）"} 買一送一`;
    case "buy": {
      const what = r.offerIds.length > 3 ? `${r.offerIds.length} 種餐點` : r.offerIds.map((id) => offerName.get(id) ?? id).join("／");
      const parts = [r.amountOff ? `折 $${r.amountOff}` : "", r.gifts?.length ? `送 ${r.gifts.map(list).join(" 或 ")}` : ""];
      return `買 ${what || "（未選）"} ${parts.filter(Boolean).join("、")}`;
    }
  }
}

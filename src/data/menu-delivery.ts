import type { Menu, Offer, Slot, SlotOption } from "@/engine/types";
import { abcSideSlot, items, mains, shareBoxes } from "./menu-instore";

/**
 * 歡樂送 2.0 外送價菜單。
 * 來源：App 截圖 screenshots/delivery IMG_3743–3834（2026-12-07），整理紀錄見 docs/menu-delivery-draft.md。
 * 外送服務費每筆 39 元、無最低消費（網路資料，使用者請以結帳頁為準）。
 * 外送沒有：1+1 星級點、甜心卡、分享盒飲料買一送一、麥克雙牛堡、吉事漢堡、蛋捲冰淇淋、奶昔、卡布奇諾。
 */

type Q = [itemId: string, qty?: number];
const iq = (list: Q[]) => list.map(([itemId, qty = 1]) => ({ itemId, qty }));
const opt = (list: Q[], extra = 0): SlotOption => ({ items: iq(list), extra });
const single = (id: string, name: string, price: number, list: Q[], extra: Partial<Offer> = {}): Offer => ({
  id,
  name,
  price: { delivery: price },
  items: iq(list),
  ...extra,
});

// ───────────── 單點 ─────────────
/** 外送單點價（主餐） */
const mainPrice: Record<string, number> = {
  // 2026-12-24 App 截圖：單點 154、ABC 224、DEF 289
  mentai_angus: 154,
  mentai_spicy_chicken: 154,
  mentai_double_salmon: 154,
  bigarch: 174,
  smoky_crispy: 102,
  cajun_crispy: 102,
  blt_grilled: 132,
  bbq_grilled: 102,
  spicy_double_qp: 135,
  spicy_qp: 95,
  double_filet: 100,
  double_qp: 135,
  qp: 95,
  bigmac: 81,
  blt_angus: 125,
  mushroom_angus: 135,
  double_cheese: 75,
  spicy_chicken: 81,
  filet: 60,
  mcchicken: 51,
  salad_grilled: 162,
  salad_crispy: 142,
  salad_fish: 142,
  salad_quinoa: 112,
  nugget10: 110,
  nugget6: 69,
  crispy2_orig: 129,
  crispy2_spicy: 129,
};

/** 外送飲料單點價；套餐飲料加價 = 單點價 − 38（截圖全數符合） */
const drinks: [id: string, name: string, price: number][] = [
  ["coke_s", "可口可樂（小）", 33],
  ["coke_m", "可口可樂（中）", 38],
  ["zero_s", "可口可樂 Zero（小）", 33],
  ["zero_m", "可口可樂 Zero（中）", 38],
  ["sprite_s", "雪碧（小）", 33],
  ["sprite_m", "雪碧（中）", 38],
  ["lemon_tea_s", "檸檬風味紅茶（冰）（小）", 33],
  ["lemon_tea_m", "檸檬風味紅茶（冰）（中）", 41],
  ["green_tea_s", "無糖綠茶（冰）（小）", 35],
  ["green_tea_m", "無糖綠茶（冰）（中）", 44],
  ["black_tea_s", "無糖紅茶（冰）（小）", 35],
  ["black_tea_m", "無糖紅茶（冰）（中）", 44],
  ["hot_tea", "紅茶（熱）", 38],
  ["milk", "鮮乳", 33],
  ["evian", "Evian 礦泉水", 51],
  ["orange_juice", "台灣鮮榨柳丁汁", 69],
  ["milk_tea_ice", "奶茶（冰）", 51],
  ["milk_tea_hot", "奶茶（熱）", 51],
  ["honey_tea_ice", "蜂蜜紅茶（冰）", 59],
  ["honey_milk_tea_ice", "蜂蜜奶茶（冰）", 69],
  ["honey_milk_tea_hot", "蜂蜜奶茶（熱）", 69],
  ["caramel_milk_tea_ice", "焦糖奶茶（冰）", 69],
  ["corn_soup_s", "玉米湯（小）", 48],
  ["corn_soup_l", "玉米湯（大）", 58],
  ["classic_americano_hot", "經典美式咖啡（熱）", 65],
  ["classic_americano_ice", "經典美式咖啡（冰）", 65],
  ["premium_americano_hot", "金選美式咖啡（熱）", 75],
  ["premium_americano_ice", "金選美式咖啡（冰）", 75],
  ["premium_americano_ice_l", "金選美式咖啡（冰）（大）", 80],
  ["classic_latte_hot", "經典那堤（熱）", 78],
  ["classic_latte_ice", "經典那堤（冰）", 78],
  ["premium_latte_hot", "金選那堤（熱）", 88],
  ["premium_latte_ice", "金選那堤（冰）", 88],
];

const singleOffers: Offer[] = [
  ...mains.map((m) => single(`d_${m.id}`, `${m.name}（單點）`, mainPrice[m.id], m.contents)),
  single("d_nugget4", "麥克雞塊（4塊）", 49, [["nugget", 4]]),
  single("d_wing2", "勁辣香雞翅（2塊）", 50, [["wing", 2]]),
  single("d_wing6", "勁辣香雞翅（6塊）", 131, [["wing", 6]]),
  single("d_crispy1_orig", "原味麥脆雞腿（1塊）", 69, [["crispy_orig"]]),
  single("d_crispy1_spicy", "辣味麥脆雞腿（1塊）", 69, [["crispy_spicy"]]),
  single("d_hamburger", "漢堡", 36, [["hamburger"]]),
  single("d_fries_s", "薯條（小）", 40, [["fries_s"]]),
  single("d_fries_m", "薯條（中）", 50, [["fries_m"]]),
  single("d_fries_l", "薯條（大）", 66, [["fries_l"]]),
  single("d_side_salad", "四季沙拉", 56, [["side_salad"]]),
  single("d_fruit_apple", "水果袋（蘋果）", 43, [["fruit_apple"]], { unavailable: true }),
  single("d_pie_apple", "蘋果派", 41, [["pie_apple"]]),
  single("d_pie_blueberry", "藍莓卡士達雙餡派", 50, [["pie_blueberry"]]),
  single("d_oreo_flurry", "OREO冰炫風", 60, [["oreo_flurry"]]),
  single("d_double_oreo_flurry", "雙倍OREO冰炫風", 66, [["double_oreo_flurry"]]),
  single("d_color_cup", "有新藝變色杯", 139, [["color_cup"]], { notCountedForMinSpend: true }),
  ...drinks.map(([id, name, price]) => single(`d_${id}`, name, price, [[id]])),
];

// ───────────── 套餐 ─────────────
/** 外送套餐飲料：加價 = 外送單點價 − 38 */
const drinkSlot: Slot = {
  id: "drink",
  name: "飲料",
  options: drinks.filter(([id]) => !/_s$/.test(id) || id === "corn_soup_s").map(([id, , price]) => opt([[id]], Math.max(0, price - 38))),
};
const drinkSlot2: Slot = { ...drinkSlot, id: "drink2", name: "飲料" };

/** 外送加價購：金額等於外送單點價，沒有折扣 */
const addonSlot: Slot = {
  id: "addon",
  name: "加價購",
  options: [
    opt([]),
    opt([["nugget", 6]], 69),
    opt([["nugget", 4]], 49),
    opt([["wing", 2]], 50),
    opt([["crispy_orig", 1]], 69),
    opt([["crispy_spicy", 1]], 69),
    opt([["pie_apple"]], 41),
    opt([["pie_blueberry"]], 50),
  ],
};

/** DEF 餐配餐：大薯固定，另選麥脆雞腿或雞塊（原味麥脆雞腿 +20、6 塊雞塊 +20、4 塊雞塊 +0） */
const defSideSlot: Slot = {
  id: "side",
  name: "配餐",
  options: [opt([["nugget", 4]]), opt([["nugget", 6]], 20), opt([["crispy_orig", 1]], 20), opt([["crispy_spicy", 1]], 20)],
};

/** DEF 餐只在漢堡類截到；沙拉、雞塊、麥脆雞腿主餐暫不提供 */
const isBurger = (id: string) => !/^(salad_|nugget|crispy)/.test(id);

const mealOffers: Offer[] = mains.flatMap((m) => {
  const base = mainPrice[m.id];
  const list: Offer[] = [
    {
      id: `d_${m.id}_abc`,
      kind: "meal",
      name: `${m.name} ABC餐`,
      price: { delivery: base + 70 },
      periods: ["regular"],
      items: iq(m.contents),
      slots: [abcSideSlot, drinkSlot, addonSlot],
    },
  ];
  if (isBurger(m.id)) {
    list.push({
      id: `d_${m.id}_def`,
      kind: "meal",
      name: `${m.name} DEF餐`,
      price: { delivery: base + 135 },
      periods: ["regular"],
      items: iq([...m.contents, ["fries_l"]]),
      includes: iq([["fries_l"]]),
      slots: [defSideSlot, drinkSlot, addonSlot],
    });
  }
  if (m.cupMeal) {
    // 變色杯特餐外送價與店內相同
    list.push({
      id: `d_${m.id}_cup`,
      kind: "meal",
      name: `${m.name} 有新藝變色杯特餐`,
      price: { delivery: m.cupMeal },
      periods: ["regular"],
      items: iq([...m.contents, ["fries_m"], ["color_cup"]]),
      includes: iq([["fries_m"], ["color_cup"]]),
      slots: [drinkSlot, addonSlot],
    });
  }
  return list;
});

// ───────────── Happy Meal（不含讀本 89，與店內相同）─────────────
const happyMealOffers: Offer[] = (
  [
    ["d_hm_nugget4", "麥克雞塊（4塊）", [["nugget", 4]]],
    ["d_hm_sunshine_fish", "陽光鱈魚堡", [["sunshine_fish"]]],
    ["d_hm_hamburger", "漢堡", [["hamburger"]]],
  ] as [string, string, Q[]][]
).map(([id, name, contents]) => ({
  id,
  kind: "meal" as const,
  name: `Happy Meal：${name}（不含讀本）`,
  price: { delivery: 89 },
  items: iq(contents),
  slots: [
    { id: "side", name: "配餐", options: [opt([["fries_s"]]), opt([["corn_cup"]])] },
    {
      id: "drink",
      name: "飲料",
      options: [
        opt([["apple_juice"]]),
        opt([["orange_juice"]], 36),
        opt([["milk"]]),
        opt([["coke_s"]]),
        opt([["lemon_tea_s"]]),
        opt([["sprite_s"]]),
        opt([["zero_s"]]),
        opt([["green_tea_s"]], 2),
        opt([["black_tea_s"]], 2),
      ],
    },
  ],
}));

// ───────────── 分享餐：店內分享盒 +60（霸牛堡 +70），必附 2 杯飲料，沒有買一送一 ─────────────
const shareMealOffers: Offer[] = shareBoxes.map((b) => ({
  ...b,
  id: `d_${b.id}`,
  name: b.name.replace("分享盒", "分享餐"),
  price: { delivery: b.price.instore! + (b.id === "box_bigarch" ? 70 : 60) },
  slots: [drinkSlot, drinkSlot2],
  tags: ["sharebox"],
}));

// ───────────── 歡樂送獨家組合 ─────────────
const comboOffers: Offer[] = [
  single("d_pie_blueberry_x2", "藍莓卡士達派雙享組", 95, [["pie_blueberry", 2]]),
  single("d_oreo_flurry_x2", "OREO冰炫風 2入組", 120, [["oreo_flurry", 2]]),
  {
    id: "d_duo",
    name: "超值組合雙人餐",
    price: { delivery: 329 },
    items: [],
    // 主餐、配餐各選 2 份，不加價；飲料 2 杯，加價同一般套餐
    slots: ([1, 2] as const).flatMap((n) => [
      {
        id: `main${n}`,
        name: "主餐",
        options: [
          opt([["bigmac"]]),
          opt([["double_cheese"]]),
          opt([["spicy_chicken"]]),
          opt([["filet"]]),
          opt([["crispy_orig"]]),
          opt([["crispy_spicy"]]),
        ],
      },
      {
        id: `side${n}`,
        name: "配餐",
        options: [opt([["fries_m"]]), opt([["corn_soup_l"]]), opt([["wing", 2]]), opt([["oreo_flurry"]]), opt([["pie_apple"]])],
      },
    ]).concat([drinkSlot, drinkSlot2]),
  },
].map((o) => ({ ...o, kind: "sharebox" as const, periods: ["regular" as const], tags: ["combo"] }));

export const deliveryMenu: Menu = {
  updatedAt: "2026-12-07",
  source: "App 歡樂送 2.0 截圖（台北光復）",
  channels: {
    instore: { feePerOrder: 0, minOrder: 0 },
    delivery: { feePerOrder: 39, minOrder: 0 },
  },
  items,
  offers: [...mealOffers, ...singleOffers, ...shareMealOffers, ...comboOffers, ...happyMealOffers],
};

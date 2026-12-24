import type { Item, Menu, Offer, Slot, SlotOption } from "@/engine/types";

/**
 * 店內價（App 手機點餐）菜單。
 * 來源：App 截圖 IMG_3626–3728（台北光復，2026-12-07）與麥當勞台灣官網分享盒頁面。
 * 人工核對紀錄見 docs/menu-instore-draft.md。早餐菜單尚未建立。
 */

// ───────────── 品項 ─────────────
export const items: Item[] = [
  // 漢堡與沙拉
  { id: "mentai_angus", name: "明太子鮭魚安格斯牛肉堡" },
  { id: "mentai_spicy_chicken", name: "明太子鮭魚辣雞堡" },
  { id: "mentai_double_salmon", name: "明太子雙鮭堡" },
  { id: "bigarch", name: "霸牛堡" },
  { id: "smoky_crispy", name: "煙燻勁脆雞腿堡" },
  { id: "cajun_crispy", name: "肯瓊勁脆雞腿堡" },
  { id: "blt_grilled", name: "BLT香烙烤雞腿堡" },
  { id: "bbq_grilled", name: "炭燒醬烤雞腿堡" },
  { id: "spicy_double_qp", name: "辣味雙層四盎司牛肉堡" },
  { id: "spicy_qp", name: "辣味四盎司牛肉堡" },
  { id: "double_filet", name: "雙層麥香魚" },
  { id: "double_qp", name: "雙層四盎司牛肉堡" },
  { id: "qp", name: "四盎司牛肉堡" },
  { id: "bigmac", name: "大麥克" },
  { id: "blt_angus", name: "BLT安格斯牛肉堡" },
  { id: "mushroom_angus", name: "蕈菇安格斯牛肉堡" },
  { id: "double_cheese", name: "雙層牛肉吉事堡" },
  { id: "spicy_chicken", name: "勁辣雞腿堡" },
  { id: "filet", name: "麥香魚" },
  { id: "mcchicken", name: "麥香雞" },
  { id: "salad_grilled", name: "藜麥香烙烤雞沙拉" },
  { id: "salad_crispy", name: "藜麥辣脆雞沙拉" },
  { id: "salad_fish", name: "藜麥鱈魚沙拉" },
  { id: "salad_quinoa", name: "藜麥沙拉" },
  { id: "mcdouble", name: "麥克雙牛堡" },
  { id: "cheeseburger", name: "吉事漢堡" },
  { id: "hamburger", name: "漢堡" },
  { id: "sunshine_fish", name: "陽光鱈魚堡" },
  // 雞（以「塊」為單位）
  { id: "nugget", name: "麥克雞塊（塊）" },
  { id: "crispy_orig", name: "原味麥脆雞腿（塊）" },
  { id: "crispy_spicy", name: "辣味麥脆雞腿（塊）" },
  { id: "wing", name: "勁辣香雞翅（塊）" },
  // 配餐
  { id: "fries_s", name: "小薯" },
  { id: "fries_m", name: "中薯", satisfies: ["fries_s"] },
  { id: "fries_l", name: "大薯", satisfies: ["fries_m"] },
  { id: "side_salad", name: "四季沙拉" },
  { id: "fruit_apple", name: "水果袋（蘋果）" },
  { id: "corn_cup", name: "玉米杯" },
  { id: "corn_soup_s", name: "玉米湯（小）" },
  { id: "corn_soup_l", name: "玉米湯（大）", satisfies: ["corn_soup_s"] },
  // 甜點
  { id: "pie_apple", name: "蘋果派" },
  { id: "pie_blueberry", name: "藍莓卡士達雙餡派" },
  { id: "cone", name: "蛋捲冰淇淋" },
  { id: "cone_l", name: "大蛋捲冰淇淋", satisfies: ["cone"] },
  { id: "oreo_flurry", name: "OREO冰炫風" },
  { id: "double_oreo_flurry", name: "雙倍OREO冰炫風", satisfies: ["oreo_flurry"] },
  { id: "shake_strawberry", name: "奶昔（草莓風味）" },
  { id: "shake_vanilla", name: "奶昔（香草風味）" },
  // 飲料
  { id: "coke_s", name: "可口可樂（小）" },
  { id: "coke_m", name: "可口可樂（中）", satisfies: ["coke_s"] },
  { id: "zero_s", name: "可口可樂 Zero（小）" },
  { id: "zero_m", name: "可口可樂 Zero（中）", satisfies: ["zero_s"] },
  { id: "sprite_s", name: "雪碧（小）" },
  { id: "sprite_m", name: "雪碧（中）", satisfies: ["sprite_s"] },
  { id: "lemon_tea_s", name: "檸檬風味紅茶（冰）（小）" },
  { id: "lemon_tea_m", name: "檸檬風味紅茶（冰）（中）", satisfies: ["lemon_tea_s"] },
  { id: "green_tea_s", name: "無糖綠茶（冰）（小）" },
  { id: "green_tea_m", name: "無糖綠茶（冰）（中）", satisfies: ["green_tea_s"] },
  { id: "black_tea_s", name: "無糖紅茶（冰）（小）" },
  { id: "black_tea_m", name: "無糖紅茶（冰）（中）", satisfies: ["black_tea_s"] },
  { id: "hot_tea", name: "紅茶（熱）" },
  { id: "milk", name: "鮮乳" },
  { id: "evian", name: "Evian 礦泉水" },
  { id: "apple_juice", name: "蘋果綜合果汁" },
  { id: "orange_juice", name: "台灣鮮榨柳丁汁" },
  { id: "milk_tea_ice", name: "奶茶（冰）" },
  { id: "milk_tea_hot", name: "奶茶（熱）" },
  { id: "honey_tea_ice", name: "蜂蜜紅茶（冰）" },
  { id: "honey_milk_tea_ice", name: "蜂蜜奶茶（冰）" },
  { id: "honey_milk_tea_hot", name: "蜂蜜奶茶（熱）" },
  { id: "caramel_milk_tea_ice", name: "焦糖奶茶（冰）" },
  { id: "classic_americano_hot", name: "經典美式咖啡（熱）" },
  { id: "classic_americano_ice", name: "經典美式咖啡（冰）" },
  { id: "premium_americano_hot", name: "金選美式咖啡（熱）" },
  { id: "premium_americano_ice", name: "金選美式咖啡（冰）" },
  { id: "premium_americano_ice_l", name: "金選美式咖啡（冰）（大）", satisfies: ["premium_americano_ice"] },
  { id: "classic_cappuccino_hot", name: "經典卡布奇諾（熱）" },
  { id: "classic_cappuccino_ice", name: "經典卡布奇諾（冰）" },
  { id: "classic_latte_hot", name: "經典那堤（熱）" },
  { id: "classic_latte_ice", name: "經典那堤（冰）" },
  { id: "premium_latte_hot", name: "金選那堤（熱）" },
  { id: "premium_latte_ice", name: "金選那堤（冰）" },
  // 其他
  { id: "color_cup", name: "有新藝變色杯" },
];

// ───────────── 工具 ─────────────
type Q = [itemId: string, qty?: number];
const iq = (list: Q[]) => list.map(([itemId, qty = 1]) => ({ itemId, qty }));
const opt = (list: Q[], extra = 0): SlotOption => ({ items: iq(list), extra });
const single = (id: string, name: string, price: number, list: Q[], extra: Partial<Offer> = {}): Offer => ({
  id,
  name,
  price: { instore: price },
  items: iq(list),
  ...extra,
});

// ───────────── 套餐欄位 ─────────────
/** ABC／DE／變色杯特餐共用的飲料選擇（補差額） */
const mealDrinkSlot: Slot = {
  id: "drink",
  name: "飲料",
  options: [
    opt([["coke_m"]]),
    opt([["sprite_m"]]),
    opt([["zero_m"]]),
    opt([["hot_tea"]]),
    opt([["milk"]]),
    opt([["lemon_tea_m"]], 3),
    opt([["green_tea_m"]], 5),
    opt([["black_tea_m"]], 5),
    opt([["corn_soup_s"]], 10),
    opt([["classic_americano_hot"]], 10),
    opt([["classic_americano_ice"]], 10),
    opt([["evian"]], 12),
    opt([["milk_tea_ice"]], 12),
    opt([["milk_tea_hot"]], 12),
    opt([["corn_soup_l"]], 20),
    opt([["premium_americano_hot"]], 20),
    opt([["premium_americano_ice"]], 20),
    opt([["honey_tea_ice"]], 20),
    opt([["classic_cappuccino_hot"]], 23),
    opt([["premium_americano_ice_l"]], 30),
    opt([["honey_milk_tea_ice"]], 30),
    opt([["honey_milk_tea_hot"]], 30),
    opt([["caramel_milk_tea_ice"]], 30),
    opt([["orange_juice"]], 30),
    opt([["classic_cappuccino_ice"]], 39),
    opt([["classic_latte_ice"]], 39),
    opt([["classic_latte_hot"]], 39),
    opt([["shake_strawberry"]], 41),
    opt([["shake_vanilla"]], 41),
    opt([["premium_latte_hot"]], 49),
    opt([["premium_latte_ice"]], 49),
  ],
};

/** 套餐加價購（每份限選一樣，可不選） */
const mealAddonSlot: Slot = {
  id: "addon",
  name: "加價購",
  options: [
    opt([]),
    opt([["nugget", 6]], 59),
    opt([["nugget", 4]], 45),
    opt([["wing", 2]], 45),
    opt([["crispy_orig", 1]], 68),
    opt([["crispy_spicy", 1]], 68),
    opt([["pie_apple"]], 40),
    opt([["pie_blueberry"]], 50),
  ],
};

export const abcSideSlot: Slot = {
  id: "side",
  name: "配餐",
  options: [
    opt([["fries_m"]]),
    opt([["fries_l"]], 16),
    opt([["side_salad"]], 5),
    opt([["crispy_orig", 1]], 19),
    opt([["crispy_spicy", 1]], 19),
  ],
};

const deSideSlot: Slot = {
  id: "side",
  name: "配餐",
  options: [opt([["oreo_flurry"]]), opt([["double_oreo_flurry"]], 6), opt([["nugget", 6]])],
};

// ───────────── 主餐（可做 ABC／DE 套餐）─────────────
export interface Main {
  id: string;
  name: string;
  price: number;
  contents: Q[];
  /** 有新藝變色杯特餐價格；沒有代表不提供 */
  cupMeal?: number;
  /** 還沒有歡樂送價格，先不列入外送菜單 */
  instoreOnly?: boolean;
}

export const mains: Main[] = [
  // 期間限定，2026-12-24 使用者提供 App 手機點餐截圖（單點 149、套餐 219）；歡樂送價格未確認
  { id: "mentai_angus", name: "明太子鮭魚安格斯牛肉堡", price: 149, contents: [["mentai_angus"]], instoreOnly: true },
  { id: "mentai_spicy_chicken", name: "明太子鮭魚辣雞堡", price: 149, contents: [["mentai_spicy_chicken"]], instoreOnly: true },
  { id: "mentai_double_salmon", name: "明太子雙鮭堡", price: 149, contents: [["mentai_double_salmon"]], instoreOnly: true },
  { id: "bigarch", name: "霸牛堡", price: 169, contents: [["bigarch"]], cupMeal: 330 },
  { id: "smoky_crispy", name: "煙燻勁脆雞腿堡", price: 99, contents: [["smoky_crispy"]], cupMeal: 260 },
  { id: "cajun_crispy", name: "肯瓊勁脆雞腿堡", price: 99, contents: [["cajun_crispy"]], cupMeal: 260 },
  { id: "blt_grilled", name: "BLT香烙烤雞腿堡", price: 129, contents: [["blt_grilled"]], cupMeal: 290 },
  { id: "bbq_grilled", name: "炭燒醬烤雞腿堡", price: 99, contents: [["bbq_grilled"]], cupMeal: 260 },
  { id: "spicy_double_qp", name: "辣味雙層四盎司牛肉堡", price: 132, contents: [["spicy_double_qp"]], cupMeal: 293 },
  { id: "spicy_qp", name: "辣味四盎司牛肉堡", price: 92, contents: [["spicy_qp"]], cupMeal: 253 },
  { id: "double_filet", name: "雙層麥香魚", price: 92, contents: [["double_filet"]], cupMeal: 253 },
  { id: "double_qp", name: "雙層四盎司牛肉堡", price: 132, contents: [["double_qp"]], cupMeal: 293 },
  { id: "qp", name: "四盎司牛肉堡", price: 92, contents: [["qp"]], cupMeal: 253 },
  { id: "bigmac", name: "大麥克", price: 78, contents: [["bigmac"]], cupMeal: 239 },
  { id: "blt_angus", name: "BLT安格斯牛肉堡", price: 122, contents: [["blt_angus"]], cupMeal: 283 },
  { id: "mushroom_angus", name: "蕈菇安格斯牛肉堡", price: 132, contents: [["mushroom_angus"]], cupMeal: 293 },
  { id: "double_cheese", name: "雙層牛肉吉事堡", price: 72, contents: [["double_cheese"]], cupMeal: 233 },
  { id: "spicy_chicken", name: "勁辣雞腿堡", price: 78, contents: [["spicy_chicken"]], cupMeal: 239 },
  { id: "filet", name: "麥香魚", price: 52, contents: [["filet"]], cupMeal: 215 },
  { id: "mcchicken", name: "麥香雞", price: 48, contents: [["mcchicken"]], cupMeal: 209 },
  { id: "salad_grilled", name: "藜麥香烙烤雞沙拉", price: 159, contents: [["salad_grilled"]] },
  { id: "salad_crispy", name: "藜麥辣脆雞沙拉", price: 139, contents: [["salad_crispy"]] },
  { id: "salad_fish", name: "藜麥鱈魚沙拉", price: 139, contents: [["salad_fish"]] },
  { id: "salad_quinoa", name: "藜麥沙拉", price: 109, contents: [["salad_quinoa"]] },
  { id: "nugget10", name: "麥克雞塊（10塊）", price: 109, contents: [["nugget", 10]], cupMeal: 269 },
  { id: "nugget6", name: "麥克雞塊（6塊）", price: 68, contents: [["nugget", 6]], cupMeal: 228 },
  { id: "crispy2_orig", name: "原味麥脆雞腿（2塊）", price: 126, contents: [["crispy_orig", 2]], cupMeal: 287 },
  { id: "crispy2_spicy", name: "辣味麥脆雞腿（2塊）", price: 126, contents: [["crispy_spicy", 2]], cupMeal: 287 },
];

const mainOffers: Offer[] = mains.flatMap((m) => {
  const list: Offer[] = [
    single(`${m.id}`, `${m.name}（單點）`, m.price, m.contents),
    {
      id: `${m.id}_abc`,
      kind: "meal",
      name: `${m.name} ABC餐`,
      price: { instore: m.price + 70 },
      periods: ["regular"],
      items: iq(m.contents),
      slots: [abcSideSlot, mealDrinkSlot, mealAddonSlot],
    },
    {
      id: `${m.id}_de`,
      kind: "meal",
      name: `${m.name} DE餐`,
      price: { instore: m.price + 104 },
      periods: ["regular"],
      items: iq([...m.contents, ["fries_s"]]),
      includes: iq([["fries_s"]]),
      slots: [deSideSlot, mealDrinkSlot, mealAddonSlot],
    },
  ];
  if (m.cupMeal) {
    list.push({
      id: `${m.id}_cup`,
      kind: "meal",
      name: `${m.name} 有新藝變色杯特餐`,
      price: { instore: m.cupMeal },
      periods: ["regular"],
      items: iq([...m.contents, ["fries_m"], ["color_cup"]]),
      includes: iq([["fries_m"], ["color_cup"]]),
      slots: [mealDrinkSlot, mealAddonSlot],
    });
  }
  return list;
});

// ───────────── 單點：點心、甜點、飲料 ─────────────
const singleOffers: Offer[] = [
  single("nugget4", "麥克雞塊（4塊）", 48, [["nugget", 4]]),
  single("wing2", "勁辣香雞翅（2塊）", 49, [["wing", 2]]),
  single("wing6", "勁辣香雞翅（6塊）", 130, [["wing", 6]]),
  single("crispy1_orig", "原味麥脆雞腿（1塊）", 68, [["crispy_orig", 1]]),
  single("crispy1_spicy", "辣味麥脆雞腿（1塊）", 68, [["crispy_spicy", 1]]),
  single("mcdouble", "麥克雙牛堡", 60, [["mcdouble"]]),
  single("cheeseburger", "吉事漢堡", 48, [["cheeseburger"]]),
  single("hamburger", "漢堡", 36, [["hamburger"]]),
  single("fries_s", "薯條（小）", 40, [["fries_s"]]),
  single("fries_m", "薯條（中）", 50, [["fries_m"]]),
  single("fries_l", "薯條（大）", 66, [["fries_l"]]),
  single("side_salad", "四季沙拉", 55, [["side_salad"]]),
  single("fruit_apple", "水果袋（蘋果）", 42, [["fruit_apple"]]),
  single("corn_soup_s", "玉米湯（小）", 48, [["corn_soup_s"]]),
  single("corn_soup_l", "玉米湯（大）", 58, [["corn_soup_l"]]),
  single("pie_apple", "蘋果派", 40, [["pie_apple"]]),
  single("pie_blueberry", "藍莓卡士達雙餡派", 50, [["pie_blueberry"]]),
  single("cone", "蛋捲冰淇淋", 18, [["cone"]]),
  single("cone_l", "大蛋捲冰淇淋", 32, [["cone_l"]]),
  single("oreo_flurry", "OREO冰炫風", 59, [["oreo_flurry"]]),
  single("double_oreo_flurry", "雙倍OREO冰炫風", 65, [["double_oreo_flurry"]]),
  single("shake_strawberry", "奶昔（草莓風味）", 79, [["shake_strawberry"]]),
  single("shake_vanilla", "奶昔（香草風味）", 79, [["shake_vanilla"]]),
  // 單買周邊不計入 App 優惠券的消費門檻（使用者確認）
  { ...single("color_cup", "有新藝變色杯", 139, [["color_cup"]]), notCountedForMinSpend: true },
  // 飲料
  single("coke_s", "可口可樂（小）", 33, [["coke_s"]]),
  single("coke_m", "可口可樂（中）", 38, [["coke_m"]]),
  single("zero_s", "可口可樂 Zero（小）", 33, [["zero_s"]]),
  single("zero_m", "可口可樂 Zero（中）", 38, [["zero_m"]]),
  single("sprite_s", "雪碧（小）", 33, [["sprite_s"]]),
  single("sprite_m", "雪碧（中）", 38, [["sprite_m"]]),
  single("lemon_tea_s", "檸檬風味紅茶（冰）（小）", 33, [["lemon_tea_s"]]),
  single("lemon_tea_m", "檸檬風味紅茶（冰）（中）", 41, [["lemon_tea_m"]]),
  single("green_tea_s", "無糖綠茶（冰）（小）", 35, [["green_tea_s"]]),
  single("green_tea_m", "無糖綠茶（冰）（中）", 43, [["green_tea_m"]]),
  single("black_tea_s", "無糖紅茶（冰）（小）", 35, [["black_tea_s"]]),
  single("black_tea_m", "無糖紅茶（冰）（中）", 43, [["black_tea_m"]]),
  single("hot_tea", "紅茶（熱）", 38, [["hot_tea"]]),
  single("milk", "鮮乳", 33, [["milk"]]),
  single("evian", "Evian 礦泉水", 50, [["evian"]]),
  single("orange_juice", "台灣鮮榨柳丁汁", 68, [["orange_juice"]]),
  single("milk_tea_ice", "奶茶（冰）", 50, [["milk_tea_ice"]]),
  single("milk_tea_hot", "奶茶（熱）", 50, [["milk_tea_hot"]]),
  single("honey_tea_ice", "蜂蜜紅茶（冰）", 58, [["honey_tea_ice"]]),
  single("honey_milk_tea_ice", "蜂蜜奶茶（冰）", 68, [["honey_milk_tea_ice"]]),
  single("honey_milk_tea_hot", "蜂蜜奶茶（熱）", 68, [["honey_milk_tea_hot"]]),
  single("caramel_milk_tea_ice", "焦糖奶茶（冰）", 68, [["caramel_milk_tea_ice"]]),
  single("classic_americano_hot", "經典美式咖啡（熱）", 50, [["classic_americano_hot"]]),
  single("classic_americano_ice", "經典美式咖啡（冰）", 50, [["classic_americano_ice"]]),
  single("premium_americano_hot", "金選美式咖啡（熱）", 60, [["premium_americano_hot"]]),
  single("premium_americano_ice", "金選美式咖啡（冰）", 60, [["premium_americano_ice"]]),
  single("premium_americano_ice_l", "金選美式咖啡（冰）（大）", 70, [["premium_americano_ice_l"]]),
  single("classic_cappuccino_hot", "經典卡布奇諾（熱）", 61, [["classic_cappuccino_hot"]]),
  single("classic_cappuccino_ice", "經典卡布奇諾（冰）", 77, [["classic_cappuccino_ice"]]),
  single("classic_latte_hot", "經典那堤（熱）", 77, [["classic_latte_hot"]]),
  single("classic_latte_ice", "經典那堤（冰）", 77, [["classic_latte_ice"]]),
  single("premium_latte_hot", "金選那堤（熱）", 87, [["premium_latte_hot"]]),
  single("premium_latte_ice", "金選那堤（冰）", 87, [["premium_latte_ice"]]),
  // 目前無供應（保留資料，恢復供應時移除 unavailable）
  single("blackforest_flurry", "黑森林冰炫風", 69, [], { unavailable: true }),
  single("perrier", "沛綠雅", 68, [], { unavailable: true }),
  single("croissant", "原味可頌", 50, [], { unavailable: true }),
  single("choco_croissant", "巧克力榛果可頌", 50, [], { unavailable: true }),
];

// ───────────── 1+1 星級點：1 個品項 + 1 杯小杯飲料 ─────────────
const onePlusOneDrinkSlot: Slot = {
  id: "drink",
  name: "飲料",
  options: [
    opt([["coke_s"]]),
    opt([["lemon_tea_s"]]),
    opt([["sprite_s"]]),
    opt([["zero_s"]]),
    opt([["green_tea_s"]]),
    opt([["black_tea_s"]]),
    opt([["hot_tea"]]),
  ],
};

const onePlusOne: [id: string, name: string, price: number, contents: Q[]][] = [
  ["crispy_orig", "原味麥脆雞腿", 69, [["crispy_orig", 1]]],
  ["crispy_spicy", "辣味麥脆雞腿", 69, [["crispy_spicy", 1]]],
  ["mcdouble", "麥克雙牛堡", 69, [["mcdouble"]]],
  ["nugget6", "麥克雞塊（6塊）", 69, [["nugget", 6]]],
  ["filet", "麥香魚", 69, [["filet"]]],
  ["oreo_flurry", "OREO冰炫風", 69, [["oreo_flurry"]]],
  ["cheeseburger", "吉事漢堡", 50, [["cheeseburger"]]],
  ["nugget4", "麥克雞塊（4塊）", 50, [["nugget", 4]]],
  ["wing2", "勁辣香雞翅（2塊）", 50, [["wing", 2]]],
  ["mcchicken", "麥香雞", 50, [["mcchicken"]]],
  ["fries_s", "薯條（小）", 50, [["fries_s"]]],
  ["pie_apple", "蘋果派", 50, [["pie_apple"]]],
  ["cone_l", "大蛋捲冰淇淋", 50, [["cone_l"]]],
];

const onePlusOneOffers: Offer[] = onePlusOne.map(([id, name, price, contents]) => ({
  id: `1p1_${id}`,
  kind: "meal",
  name: `1+1星級點：${name}`,
  price: { instore: price },
  periods: ["regular"],
  items: iq(contents),
  slots: [onePlusOneDrinkSlot],
  tags: ["one_plus_one"],
}));

// ───────────── 分享盒 + 飲料買一送一 ─────────────
export const shareBoxes: Offer[] = [
  single("box_bigarch", "霸牛堡分享盒", 430, [["bigarch"], ["mcchicken"], ["nugget", 20], ["fries_l"]]),
  single("box_nugget20", "麥克雞塊分享盒（20塊）", 220, [["nugget", 20], ["fries_l"]]),
  single("box_nugget30", "麥克雞塊分享盒（30塊）", 313, [["nugget", 30], ["fries_l"]]),
  single("box_crispy_orig", "原味麥脆雞腿分享盒", 453, [["crispy_orig", 6], ["fries_l", 2]]),
  single("box_crispy_spicy", "辣味麥脆雞腿分享盒", 453, [["crispy_spicy", 6], ["fries_l", 2]]),
  single("box_combo_orig", "雞塊雞腿分享盒（原味雞腿）", 546, [["crispy_orig", 6], ["nugget", 10], ["fries_l", 2]]),
  single("box_combo_spicy", "雞塊雞腿分享盒（辣味雞腿）", 546, [["crispy_spicy", 6], ["nugget", 10], ["fries_l", 2]]),
  single("box_wing", "勁辣香雞翅分享盒", 264, [["wing", 12], ["fries_l"]]),
].map((o) => ({ ...o, kind: "sharebox" as const, periods: ["regular" as const], tags: ["sharebox"], includes: o.items }));

/** 每組 = 兩杯同樣的飲料，付一杯的價格 */
const bogoDrinks: [itemId: string, name: string, price: number][] = [
  ["coke_m", "可口可樂（中）", 38],
  ["zero_m", "可口可樂 Zero（中）", 38],
  ["sprite_m", "雪碧（中）", 38],
  ["lemon_tea_m", "檸檬風味紅茶（冰）（中）", 41],
  ["green_tea_m", "無糖綠茶（冰）（中）", 43],
  ["black_tea_m", "無糖紅茶（冰）（中）", 43],
  ["classic_americano_hot", "經典美式咖啡（熱）", 50],
  ["classic_americano_ice", "經典美式咖啡（冰）", 50],
  ["premium_americano_hot", "金選美式咖啡（熱）", 60],
  ["premium_americano_ice", "金選美式咖啡（冰）", 60],
  ["premium_americano_ice_l", "金選美式咖啡（冰）（大）", 70],
  ["caramel_milk_tea_ice", "焦糖奶茶（冰）", 68],
];

const bogoOffers: Offer[] = bogoDrinks.map(([itemId, name, price]) => ({
  id: `bogo_${itemId}`,
  kind: "sharebox_addon",
  name: `飲料買一送一：${name} 2 杯`,
  price: { instore: price },
  periods: ["regular"],
  items: iq([[itemId, 2]]),
  tags: ["sharebox_bogo"],
}));

// ───────────── 2026 甜心卡：買 A 區產品送 B 區產品 ─────────────
// 來源：官網 whats-hot/2026_DessertCard.html 與優惠內容圖（2026/3/18–2027/3/31）。
// 規則：限單點使用；不適用歡樂送；可用於手機點餐。條款寫「不得與其他優惠合併」，但實測可以和 App 優惠券同單。
// 同一組 A+B 每單限用一次，不同組合可同單多組（maxPerOptionPerOrder）；
// 可以和 App 優惠券、分享盒、套餐同單（使用者確認）；金額不計入滿額券的門檻。
const sweetheartB: Slot = {
  id: "free",
  name: "送",
  maxPerOptionPerOrder: 1,
  freePickLabel: "B 區任選",
  options: [
    opt([["coke_m"]]),
    opt([["sprite_m"]]),
    opt([["zero_m"]]),
    opt([["lemon_tea_m"]]),
    opt([["black_tea_m"]]),
    opt([["green_tea_m"]]),
    opt([["classic_americano_hot"]]),
    opt([["classic_americano_ice"]]),
    opt([["cone"]]),
    opt([["fries_s"]]),
    opt([["hot_tea"]]),
    opt([["milk_tea_hot"]]),
    // 薯餅只在早餐時段（10:30 前），早餐菜單建立後再加入
  ],
};

const sweetheartA: [id: string, name: string, price: number, contents: Q[]][] = [
  ["premium_latte_ice", "金選那堤（冰）", 87, [["premium_latte_ice"]]],
  ["premium_latte_hot", "金選那堤（熱）", 87, [["premium_latte_hot"]]],
  ["premium_americano_ice", "金選美式咖啡（冰）", 60, [["premium_americano_ice"]]],
  ["premium_americano_hot", "金選美式咖啡（熱）", 60, [["premium_americano_hot"]]],
  ["classic_latte_ice", "經典那堤（冰）", 77, [["classic_latte_ice"]]],
  ["classic_latte_hot", "經典那堤（熱）", 77, [["classic_latte_hot"]]],
  ["classic_cappuccino_ice", "經典卡布奇諾（冰）", 77, [["classic_cappuccino_ice"]]],
  ["classic_cappuccino_hot", "經典卡布奇諾（熱）", 61, [["classic_cappuccino_hot"]]],
  ["classic_americano_ice", "經典美式咖啡（冰）", 50, [["classic_americano_ice"]]],
  ["classic_americano_hot", "經典美式咖啡（熱）", 50, [["classic_americano_hot"]]],
  ["honey_tea_ice", "蜂蜜紅茶（冰）", 58, [["honey_tea_ice"]]],
  ["honey_milk_tea_ice", "蜂蜜奶茶（冰）", 68, [["honey_milk_tea_ice"]]],
  ["honey_milk_tea_hot", "蜂蜜奶茶（熱）", 68, [["honey_milk_tea_hot"]]],
  ["caramel_milk_tea_ice", "焦糖奶茶（冰）", 68, [["caramel_milk_tea_ice"]]],
  ["milk_tea_ice", "奶茶（冰）", 50, [["milk_tea_ice"]]],
  ["coke_m", "可口可樂（中）", 38, [["coke_m"]]],
  ["sprite_m", "雪碧（中）", 38, [["sprite_m"]]],
  ["zero_m", "可口可樂 Zero（中）", 38, [["zero_m"]]],
  ["lemon_tea_m", "檸檬風味紅茶（冰）（中）", 41, [["lemon_tea_m"]]],
  ["black_tea_m", "無糖紅茶（冰）（中）", 43, [["black_tea_m"]]],
  ["green_tea_m", "無糖綠茶（冰）（中）", 43, [["green_tea_m"]]],
  ["nugget4", "麥克雞塊（4塊）", 48, [["nugget", 4]]],
  ["nugget6", "麥克雞塊（6塊）", 68, [["nugget", 6]]],
  ["nugget10", "麥克雞塊（10塊）", 109, [["nugget", 10]]],
  ["fries_l", "薯條（大）", 66, [["fries_l"]]],
  ["corn_soup_l", "玉米湯（大）", 58, [["corn_soup_l"]]],
  ["oreo_flurry", "OREO冰炫風", 59, [["oreo_flurry"]]],
  ["double_oreo_flurry", "雙倍OREO冰炫風", 65, [["double_oreo_flurry"]]],
];

const sweetheartOffers: Offer[] = sweetheartA.map(([id, name, price, contents]) => ({
  id: `sweet_${id}`,
  kind: "coupon",
  name: `甜心卡：買${name}`,
  price: { instore: price },
  periods: ["regular"],
  items: iq(contents),
  slots: [sweetheartB],
  group: "sweetheart",
  notCountedForMinSpend: true,
}));

// ───────────── Happy Meal（不含讀本 89 元）─────────────
const happyMealOffers: Offer[] = (
  [
    ["hm_nugget4", "麥克雞塊（4塊）", [["nugget", 4]]],
    ["hm_sunshine_fish", "陽光鱈魚堡", [["sunshine_fish"]]],
    ["hm_hamburger", "漢堡", [["hamburger"]]],
  ] as [string, string, Q[]][]
).map(([id, name, contents]) => ({
  id,
  kind: "meal" as const,
  name: `Happy Meal：${name}（不含讀本）`,
  price: { instore: 89 },
  items: iq(contents),
  slots: [
    { id: "side", name: "配餐", options: [opt([["fries_s"]]), opt([["corn_cup"]]), opt([["fruit_apple"]])] },
    {
      id: "drink",
      name: "飲料",
      options: [
        opt([["apple_juice"]]),
        opt([["orange_juice"]], 35),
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

export const instoreMenu: Menu = {
  updatedAt: "2026-12-07",
  source: "App 手機點餐截圖（台北光復）＋官網分享盒頁面",
  channels: {
    instore: { feePerOrder: 0, minOrder: 0 },
    // 外送價尚未建立；此菜單的品項都沒有 delivery 價格
    delivery: { feePerOrder: 0, minOrder: 0 },
  },
  addonRules: [{ addonTag: "sharebox_bogo", parentTag: "sharebox", maxPerParent: 2 }],
  groups: [
    { id: "sweetheart", requiresOwnership: true },
  ],
  items,
  offers: [...mainOffers, ...singleOffers, ...onePlusOneOffers, ...shareBoxes, ...bogoOffers, ...sweetheartOffers, ...happyMealOffers],
};

/** 點餐介面的品項分類（只列可以直接想吃的東西） */
export const itemCategories: { name: string; ids: string[] }[] = [
  {
    name: "漢堡",
    ids: [
      "mentai_angus", "mentai_spicy_chicken", "mentai_double_salmon", "bigarch", "bigmac", "double_qp", "qp", "spicy_double_qp", "spicy_qp", "blt_angus", "mushroom_angus",
      "double_cheese", "cheeseburger", "mcdouble", "hamburger", "spicy_chicken", "mcchicken", "cajun_crispy",
      "smoky_crispy", "blt_grilled", "bbq_grilled", "filet", "double_filet", "sunshine_fish",
    ],
  },
  { name: "沙拉", ids: ["salad_grilled", "salad_crispy", "salad_fish", "salad_quinoa", "side_salad"] },
  { name: "雞塊・雞腿・雞翅（以塊計）", ids: ["nugget", "crispy_orig", "crispy_spicy", "wing"] },
  { name: "薯條・配餐", ids: ["fries_s", "fries_m", "fries_l", "corn_soup_s", "corn_soup_l", "corn_cup", "fruit_apple"] },
  {
    name: "甜點",
    ids: ["pie_apple", "pie_blueberry", "cone", "cone_l", "oreo_flurry", "double_oreo_flurry", "shake_strawberry", "shake_vanilla"],
  },
  {
    name: "汽水・茶",
    ids: [
      "coke_s", "coke_m", "zero_s", "zero_m", "sprite_s", "sprite_m", "lemon_tea_s", "lemon_tea_m", "green_tea_s",
      "green_tea_m", "black_tea_s", "black_tea_m", "hot_tea", "honey_tea_ice", "milk_tea_ice", "milk_tea_hot",
      "honey_milk_tea_ice", "honey_milk_tea_hot", "caramel_milk_tea_ice",
    ],
  },
  {
    name: "咖啡",
    ids: [
      "classic_americano_hot", "classic_americano_ice", "premium_americano_hot", "premium_americano_ice",
      "premium_americano_ice_l", "classic_cappuccino_hot", "classic_cappuccino_ice", "classic_latte_hot",
      "classic_latte_ice", "premium_latte_hot", "premium_latte_ice",
    ],
  },
  { name: "其他飲品", ids: ["milk", "evian", "orange_juice", "apple_juice"] },
  { name: "周邊", ids: ["color_cup"] },
];

/** 「飲料都可以」時可接受的飲料 */
export const anyDrinkIds = itemCategories
  .filter((c) => ["汽水・茶", "咖啡", "其他飲品"].includes(c.name))
  .flatMap((c) => c.ids);

/**
 * 點餐最佳化引擎的資料模型。
 *
 * 核心概念：
 * - Item（品項）：實際拿到手的最小單位，例如「麥克雞塊（1 塊）」「中薯」「中杯可樂」。
 * - Offer（購買選項）：能用一個價格買到一組品項的方式。單點、套餐、分享盒、
 *   1+1、甜心卡、App 優惠券全部都是 Offer，差別只在內容與限制。
 * - Demand（需求）：某個人想吃的東西（可接受的品項 + 數量）。
 */

export type Channel = "instore" | "delivery";
export type MealPeriod = "breakfast" | "regular";

export interface Item {
  id: string;
  name: string;
  /**
   * 這個品項可以「升級替代」哪些品項。例如大薯可替代中薯：
   * { id: "fries_l", satisfies: ["fries_m", "fries_s"] }
   * 只能往上替代同一種東西（中杯可樂 → 大杯可樂），不能換種類（咖啡 ≠ 可樂）。
   */
  satisfies?: string[];
}

export interface ItemQty {
  itemId: string;
  qty: number;
}

/** 套餐中的可選欄位，例如「飲料：中杯可樂 +0 / 大杯可樂 +5 / 美式咖啡 +12」 */
export interface Slot {
  id: string;
  name: string;
  options: SlotOption[];
  /** 同一張單中，同一份 offer 的每個選項最多選幾次（甜心卡：同一組 A+B 每單限一次） */
  maxPerOptionPerOrder?: number;
  /** 贈品欄位：選到的東西沒有人要時，改顯示這個名稱並列出還能選什麼，例如「B 區任選」 */
  freePickLabel?: string;
}

export interface SlotOption {
  items: ItemQty[];
  /** 選這個選項要加多少錢（補差額） */
  extra: number;
}

/** 結果顯示的分類：分享盒 → 套餐 → 單點；分享盒附屬優惠跟著分享盒顯示 */
export type OfferKind = "sharebox" | "sharebox_addon" | "meal" | "single" | "coupon" | "app_coupon";

export interface Offer {
  id: string;
  name: string;
  /** 顯示分類，未指定視為單點 */
  kind?: OfferKind;
  /** 各管道的價格；沒有列出的管道代表該管道不提供 */
  price: Partial<Record<Channel, number>>;
  /** 供應時段；未指定代表全天 */
  periods?: MealPeriod[];
  /** 固定內容 */
  items: ItemQty[];
  /** items 裡名稱看不出來的固定附餐（例如 DE 餐附的小薯），只用來顯示「內含」 */
  includes?: ItemQty[];
  /** 可選欄位，每個欄位每份必須剛好選一個選項 */
  slots?: Slot[];
  /** 每張單最多幾份 */
  maxPerOrder?: number;
  /** 全部訂單合計最多幾份（例如使用者手上只有 2 張這種券） */
  maxTotal?: number;
  /** 所屬群組（可多個），例如每張 App 優惠券自成一組，限制每單 1 張與總張數 */
  group?: string | string[];
  /** 需要使用者持有才能用（App 優惠券、甜心卡），id 對應 OrderRequest.ownedOffers */
  requiresOwnership?: boolean;
  /** 標籤，用於附屬優惠規則，例如分享盒標 "sharebox" */
  tags?: string[];
  /** 消費門檻：同一張單可計入的金額需達到此金額才能使用（例如滿 300 送雞塊）；多張滿額券的門檻要分別滿足 */
  minSpend?: number;
  /** 不計入消費門檻（單買周邊商品，例如變色杯、娃娃；App 優惠券和甜心卡的金額） */
  notCountedForMinSpend?: boolean;
  /** 目前無供應（App 顯示「現無供應」），保留資料但不參與計算 */
  unavailable?: boolean;
}

/**
 * 附屬優惠：必須同一張單買了「主商品」才能加購，且有份數上限。
 * 例：每盒分享盒最多加購 2 組飲料買一送一 →
 * { addonTag: "sharebox_bogo", parentTag: "sharebox", maxPerParent: 2 }
 */
export interface AddonRule {
  addonTag: string;
  parentTag: string;
  maxPerParent: number;
}

export interface GroupRule {
  id: string;
  /** 每張單最多幾份；未指定代表不限 */
  maxPerOrder?: number;
  /** 全部訂單合計最多幾份；未指定代表不限 */
  maxTotal?: number;
  /** 需要使用者持有（例如甜心卡）：OrderRequest.ownedGroups[id] 為 0 時整個群組不能用 */
  requiresOwnership?: boolean;
}

export interface ChannelRule {
  /** 每張單的固定費用（外送費） */
  feePerOrder: number;
  /** 每張單的最低消費（不含外送費） */
  minOrder: number;
}

export interface Menu {
  items: Item[];
  offers: Offer[];
  groups?: GroupRule[];
  addonRules?: AddonRule[];
  channels: Record<Channel, ChannelRule>;
  /** 資料版本與更新時間，顯示給使用者 */
  updatedAt: string;
  source: string;
}

export interface Demand {
  /** 可接受的品項（任一即可）。例如想喝咖啡：["americano_m"]；飲料都可以：所有飲料 */
  acceptable: string[];
  qty: number;
}

export interface Person {
  id: string;
  name: string;
  wants: Demand[];
}

export interface OrderRequest {
  channel: Channel;
  period: MealPeriod;
  people: Person[];
  /** 是否允許拆成多張單結帳 */
  allowSplit: boolean;
  /** 允許拆單時最多幾張 */
  maxOrders?: number;
  /** 使用者持有的優惠：offerId → 張數 */
  ownedOffers?: Record<string, number>;
  /** 只用這些種類的 offer（未指定 = 全部），例如只用單點：["single"] */
  allowedKinds?: OfferKind[];
  /** 排除帶有這些標籤的 offer，例如不用 1+1：["one_plus_one"] */
  excludeTags?: string[];
  /** 不做升級替代：想要中薯就只能拿中薯 */
  exactItems?: boolean;
  /** 使用者持有的卡：群組 id → 是否持有（> 0 代表持有，例如 { sweetheart: 1 }） */
  ownedGroups?: Record<string, number>;
  /**
   * 預算模式：總金額（含外送費）不超過 limit，並讓拿到的品項「價值」總和最高；
   * wants 變成「一定要有」的條件，可以是空的。
   */
  budget?: { limit: number; value: Record<string, number> };
  /** 拿到的品項數量上限：items 的數量 × 權重（未指定為 1）合計 ≤ max */
  supplyCaps?: { items: string[]; max: number; weight?: Record<string, number> }[];
  /** 求解時間上限（秒），預設 10 */
  timeLimit?: number;
}

export interface UnitChoice {
  slot: string;
  label: string;
  extra: number;
  /** 沒有人指定、可以自由選的贈品：還能選哪些 */
  picks?: string[];
}

export interface OrderLine {
  offerId: string;
  name: string;
  qty: number;
  unitPrice: number;
  kind: OfferKind;
  /** 各欄位選了什麼，與加價（全部份數加總） */
  choices: { slot: string; label: string; qty: number; extra: number }[];
  /**
   * 逐份拆開後、相同組合合併的明細，例如
   * [{ qty: 2, choices: [配餐:中薯, 飲料:可樂] }, { qty: 1, choices: [配餐:中薯, 飲料:美式 +10] }]
   */
  units: { qty: number; choices: UnitChoice[] }[];
  /** 每份固定附的東西（見 Offer.includes） */
  includes?: ItemQty[];
}

export interface PlannedOrder {
  lines: OrderLine[];
  subtotal: number;
  fee: number;
  total: number;
}

export interface Allocation {
  personId: string;
  personName: string;
  items: ItemQty[];
}

export interface Plan {
  status: "optimal" | "infeasible" | "error";
  /** optimal 時也可能有：計算超時，顯示目前找到的最好點法 */
  message?: string;
  orders: PlannedOrder[];
  total: number;
  allocations: Allocation[];
  /** 買多出來、沒有分配到的品項（不含 freePicks） */
  surplus: ItemQty[];
  /** 多送、可以自由選的贈品，例如 [{ label: "B 區任選", qty: 1 }] */
  freePicks: { label: string; qty: number }[];
}

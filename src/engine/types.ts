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
}

export interface SlotOption {
  items: ItemQty[];
  /** 選這個選項要加多少錢（補差額） */
  extra: number;
}

export interface Offer {
  id: string;
  name: string;
  /** 各管道的價格；沒有列出的管道代表該管道不提供 */
  price: Partial<Record<Channel, number>>;
  /** 供應時段；未指定代表全天 */
  periods?: MealPeriod[];
  /** 固定內容 */
  items: ItemQty[];
  /** 可選欄位，每個欄位每份必須剛好選一個選項 */
  slots?: Slot[];
  /** 每張單最多幾份 */
  maxPerOrder?: number;
  /** 全部訂單合計最多幾份（例如使用者手上只有 2 張這種券） */
  maxTotal?: number;
  /** 互斥群組，例如所有優惠券同屬 "coupon" 群組，限制每單總張數 */
  group?: string;
  /** 需要使用者持有才能用（App 優惠券、甜心卡），id 對應 OrderRequest.ownedOffers */
  requiresOwnership?: boolean;
  /** 標籤，用於附屬優惠規則，例如分享盒標 "sharebox" */
  tags?: string[];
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
  maxPerOrder: number;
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
}

export interface OrderLine {
  offerId: string;
  name: string;
  qty: number;
  unitPrice: number;
  /** 各欄位選了什麼，與加價 */
  choices: { slot: string; label: string; qty: number; extra: number }[];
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
  message?: string;
  orders: PlannedOrder[];
  total: number;
  allocations: Allocation[];
  /** 買多出來、沒有分配到的品項 */
  surplus: ItemQty[];
}

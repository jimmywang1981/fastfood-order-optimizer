"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATALOG_UPDATED,
  couponChannels,
  type CouponDef,
  type CouponRule,
  catalogCoupons,
  describeRule,
  mealIds,
} from "@/data/coupons";
import { instoreMenu as menu } from "@/data/menu-instore";
import type { Channel, ItemQty } from "@/engine/types";
import { ItemPicker, defaultQty } from "./ItemPicker";

/** 範本表單：依類型只用到其中幾個欄位 */
export interface CouponForm {
  type: CouponRule["type"];
  minSpend: number;
  amount: number;
  price: number;
  /** 送的品項（gift / buy）或組合內容（combo） */
  items: ItemQty[];
  /** 指定的單點或套餐 offer（bogo / buy） */
  offerIds: string[];
}

export interface CustomCoupon {
  id: string;
  enabled: boolean;
  count: number;
  form: CouponForm;
}

export interface CouponState {
  /** 本期清單：券 id → 持有張數（0 或沒有 = 沒有這張） */
  catalog: Record<string, number>;
  custom: CustomCoupon[];
}

export const emptyCoupons: CouponState = { catalog: {}, custom: [] };

const TEMPLATES: { type: CouponRule["type"]; label: string; example: string }[] = [
  { type: "gift", label: "滿額送", example: "單筆滿 $300 送 6 塊雞塊" },
  { type: "discount", label: "滿額折抵", example: "單筆滿 $199 折 $30" },
  { type: "buy", label: "買指定餐點送／折", example: "買超值全餐送蘋果派、套餐折 $15" },
  { type: "bogo", label: "單點買一送一", example: "中杯可樂買一送一" },
  { type: "combo", label: "優惠價組合", example: "大麥克＋中薯 $99" },
];

export function formToRule(f: CouponForm): CouponRule {
  switch (f.type) {
    case "gift":
      return { type: "gift", minSpend: f.minSpend, items: f.items };
    case "discount":
      return { type: "discount", minSpend: f.minSpend, amount: f.amount };
    case "combo":
      return { type: "combo", price: f.price, items: f.items };
    case "bogo":
      return { type: "bogo", offerIds: f.offerIds };
    case "buy":
      return {
        type: "buy",
        offerIds: f.offerIds,
        amountOff: f.amount || undefined,
        gifts: f.items.length ? [f.items] : undefined,
      };
  }
}

/** 填好了才能計算 */
export function formReady(f: CouponForm): boolean {
  switch (f.type) {
    case "gift":
      return f.items.length > 0;
    case "discount":
      return f.amount > 0;
    case "combo":
      return f.items.length > 0;
    case "bogo":
      return f.offerIds.length > 0;
    case "buy":
      return f.offerIds.length > 0 && (f.amount > 0 || f.items.length > 0);
  }
}

export const customDef = (c: CustomCoupon): CouponDef => ({
  id: c.id,
  title: describeRule(menu, formToRule(c.form)),
  rule: formToRule(c.form),
  channels: ["instore", "delivery"],
});

/** 今天的日期（YYYY-MM-DD，台灣時間）；只在事件處理或 effect 中呼叫 */
export const todayTW = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });

const catalog = catalogCoupons(menu);
const itemName = new Map(menu.items.map((i) => [i.id, i.name]));
let seq = 0;
const newCouponId = () => `u${Date.now().toString(36)}${seq++}`;

const numberInput =
  "w-20 rounded-md border border-zinc-300 px-2 py-1 text-right tabular-nums focus:border-amber-400 focus:outline-none";

function CountSelect({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <select
      aria-label="張數"
      className="rounded-md border border-zinc-300 px-1 py-0.5 text-xs"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <option key={n} value={n}>
          {n} 張
        </option>
      ))}
    </select>
  );
}

export function CouponSection({
  value,
  onChange,
  channel,
}: {
  value: CouponState;
  onChange: (v: CouponState) => void;
  channel: Channel;
}) {
  const [today, setToday] = useState<string | null>(null);
  const [itemPickerFor, setItemPickerFor] = useState<string | null>(null);
  const [offerPickerFor, setOfferPickerFor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- 預渲染時不能讀取目前時間，掛載後再判斷是否過期
  useEffect(() => setToday(todayTW()), []);

  const visible = catalog.filter((c) => !today || !c.expires || c.expires >= today);
  const hidden = catalog.length - visible.length;
  const owned = visible.filter((c) => value.catalog[c.id]).length + value.custom.filter((c) => c.enabled).length;

  const setCatalog = (id: string, n: number) => onChange({ ...value, catalog: { ...value.catalog, [id]: n } });
  const updateCustom = (id: string, fn: (c: CustomCoupon) => CustomCoupon) =>
    onChange({ ...value, custom: value.custom.map((c) => (c.id === id ? fn(c) : c)) });
  const setForm = (id: string, patch: Partial<CouponForm>) =>
    updateCustom(id, (c) => ({ ...c, form: { ...c.form, ...patch } }));

  const addCustom = (type: CouponRule["type"]) => {
    onChange({
      ...value,
      custom: [
        ...value.custom,
        {
          id: newCouponId(),
          enabled: true,
          count: 1,
          form: { type, minSpend: 0, amount: 0, price: 0, items: [], offerIds: [] },
        },
      ],
    });
    setAdding(false);
  };

  const itemTarget = value.custom.find((c) => c.id === itemPickerFor) ?? null;
  const offerTarget = value.custom.find((c) => c.id === offerPickerFor) ?? null;

  return (
    <details className="mt-3 text-sm" open={owned > 0 || undefined}>
      <summary className="cursor-pointer text-zinc-700">
        我的 App 優惠券{owned > 0 && <span className="text-zinc-400">（已選 {owned} 張）</span>}
      </summary>
      <p className="mt-1 text-xs text-zinc-400">不同的券可以同單，也能和甜心卡同單；同一張券每單限用 1 張。滿額券的門檻不計入其他優惠券和甜心卡的金額（1+1 可以計入）。</p>

      <h4 className="mt-3 text-xs font-medium text-zinc-500">本期常見優惠券（{CATALOG_UPDATED} 更新），勾選你手上有的</h4>
      <ul className="mt-1.5 space-y-1.5">
        {visible.map((c) => {
          const n = value.catalog[c.id] ?? 0;
          const usable = couponChannels(c).includes(channel);
          return (
            <li key={c.id} className={`flex items-start gap-2 ${usable ? "" : "opacity-50"}`}>
              <input
                id={`cp-${c.id}`}
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-amber-500"
                checked={n > 0}
                onChange={(e) => setCatalog(c.id, e.target.checked ? 1 : 0)}
              />
              <label htmlFor={`cp-${c.id}`} className="flex-1 text-zinc-700">
                {c.title}
                {!usable && <span className="ml-1 text-xs text-red-500">（{channel === "delivery" ? "歡樂送不適用" : "限歡樂送"}）</span>}
                <span className="block text-xs text-zinc-400">
                  {[c.expires && `到 ${c.expires}`, c.note].filter(Boolean).join("｜")}
                </span>
              </label>
              {n > 0 && <CountSelect value={n} onChange={(v) => setCatalog(c.id, v)} />}
            </li>
          );
        })}
      </ul>
      {hidden > 0 && <p className="mt-1 text-xs text-zinc-400">另有 {hidden} 張已過期，已隱藏。</p>}

      <h4 className="mt-4 text-xs font-medium text-zinc-500">清單裡沒有的券，用範本新增</h4>
      {value.custom.length > 0 && (
        <ul className="mt-1.5 space-y-2.5">
          {value.custom.map((c) => (
            <CustomCouponCard
              key={c.id}
              coupon={c}
              onToggle={(enabled) => updateCustom(c.id, (x) => ({ ...x, enabled }))}
              onCount={(count) => updateCustom(c.id, (x) => ({ ...x, count }))}
              onForm={(patch) => setForm(c.id, patch)}
              onRemove={() => onChange({ ...value, custom: value.custom.filter((x) => x.id !== c.id) })}
              onPickItems={() => setItemPickerFor(c.id)}
              onPickOffers={() => setOfferPickerFor(c.id)}
            />
          ))}
        </ul>
      )}

      {adding ? (
        <div className="mt-2 grid gap-1.5 rounded-xl bg-zinc-50 p-2 ring-1 ring-zinc-200">
          {TEMPLATES.map((t) => (
            <button
              key={t.type}
              className="rounded-lg px-2 py-1.5 text-left hover:bg-amber-100"
              onClick={() => addCustom(t.type)}
            >
              <span className="font-medium text-zinc-800">{t.label}</span>
              <span className="ml-2 text-xs text-zinc-400">例：{t.example}</span>
            </button>
          ))}
          <button className="text-xs text-zinc-400" onClick={() => setAdding(false)}>
            取消
          </button>
        </div>
      ) : (
        <button
          className="mt-2 rounded-full border border-dashed border-zinc-300 px-3 py-1.5 text-zinc-500 hover:border-amber-400 hover:text-amber-700"
          onClick={() => setAdding(true)}
        >
          ＋ 新增優惠券
        </button>
      )}

      {itemTarget && (
        <ItemPicker
          title={itemTarget.form.type === "combo" ? "組合內容" : "送什麼？"}
          selected={new Map(itemTarget.form.items.map((i) => [i.itemId, i.qty]))}
          onPick={(itemId) => {
            // 優惠券送的雞塊常見 4 塊，所以從 4 塊起，之後每點一下加 2 塊（4→6→8→10）；
            // 送麥脆雞常見 1 塊，所以從 1 塊起，之後每點一下加 1 塊
            const step = itemId === "nugget" ? 2 : 1;
            const first = itemId === "nugget" ? 4 : itemId.startsWith("crispy") ? 1 : defaultQty(itemId);
            const items = itemTarget.form.items;
            const existing = items.find((i) => i.itemId === itemId);
            setForm(itemTarget.id, {
              items: existing
                ? items.map((i) => (i.itemId === itemId ? { ...i, qty: i.qty + step } : i))
                : [...items, { itemId, qty: first }],
            });
          }}
          onClose={() => setItemPickerFor(null)}
        />
      )}
      {offerTarget && (
        <OfferPicker
          mealsToo={offerTarget.form.type === "buy"}
          selected={offerTarget.form.offerIds}
          onChange={(offerIds) => setForm(offerTarget.id, { offerIds })}
          onClose={() => setOfferPickerFor(null)}
        />
      )}
    </details>
  );
}

function CustomCouponCard({
  coupon: c,
  onToggle,
  onCount,
  onForm,
  onRemove,
  onPickItems,
  onPickOffers,
}: {
  coupon: CustomCoupon;
  onToggle: (v: boolean) => void;
  onCount: (n: number) => void;
  onForm: (patch: Partial<CouponForm>) => void;
  onRemove: () => void;
  onPickItems: () => void;
  onPickOffers: () => void;
}) {
  const f = c.form;
  const offerName = useMemo(() => new Map(menu.offers.map((o) => [o.id, o.name])), []);
  const num = (label: string, key: "minSpend" | "amount" | "price", suffix = "元") => (
    <label className="flex items-center gap-1.5">
      {label}
      <input
        type="number"
        min={0}
        inputMode="numeric"
        className={numberInput}
        value={f[key]}
        onChange={(e) => onForm({ [key]: Math.max(0, Number(e.target.value) || 0) })}
      />
      {suffix}
    </label>
  );
  const chips = (list: { key: string; label: string; onRemove: () => void }[], add: () => void, addLabel: string) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {list.map((x) => (
        <button
          key={x.key}
          title="點一下移除"
          className="rounded-full bg-white px-2.5 py-1 text-zinc-700 ring-1 ring-zinc-200 hover:ring-red-300"
          onClick={x.onRemove}
        >
          {x.label} ✕
        </button>
      ))}
      <button className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-200" onClick={add}>
        {addLabel}
      </button>
    </div>
  );
  const itemChips = chips(
    f.items.map((i) => ({
      key: i.itemId,
      // 以「塊」計算的品項（雞塊、雞腿、雞翅）1 塊也要顯示數量，不然看不出是幾塊
      label: `${itemName.get(i.itemId)}${i.qty > 1 || itemName.get(i.itemId)?.includes("（塊）") ? ` ×${i.qty}` : ""}`,
      onRemove: () => onForm({ items: f.items.filter((x) => x.itemId !== i.itemId) }),
    })),
    onPickItems,
    "＋ 品項",
  );
  const offerChips = chips(
    (f.offerIds.length > 6 ? [] : f.offerIds).map((id) => ({
      key: id,
      label: offerName.get(id) ?? id,
      onRemove: () => onForm({ offerIds: f.offerIds.filter((x) => x !== id) }),
    })),
    onPickOffers,
    f.offerIds.length > 6 ? `已選 ${f.offerIds.length} 種，修改` : "＋ 選餐點",
  );
  const template = TEMPLATES.find((t) => t.type === f.type)!;

  return (
    <li className="rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200">
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          aria-label="使用這張優惠券"
          className="h-4 w-4 accent-amber-500"
          checked={c.enabled}
          onChange={(e) => onToggle(e.target.checked)}
        />
        <span className="flex-1 font-medium text-zinc-800">
          <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">{template.label}</span>
          {formReady(f) ? describeRule(menu, formToRule(f)) : <span className="text-zinc-400">填好下面的欄位</span>}
        </span>
        <CountSelect value={c.count} onChange={onCount} />
        <button className="text-zinc-400 hover:text-red-500" onClick={onRemove}>
          刪除
        </button>
      </div>
      <div className="mt-2 space-y-2 text-zinc-600">
        {f.type === "gift" && (
          <>
            {num("單筆滿", "minSpend")}
            <div className="flex items-start gap-1.5">
              <span className="pt-1">送：</span>
              {itemChips}
            </div>
          </>
        )}
        {f.type === "discount" && (
          <div className="flex flex-wrap gap-4">
            {num("單筆滿", "minSpend")}
            {num("折", "amount")}
          </div>
        )}
        {f.type === "combo" && (
          <>
            {num("優惠價", "price")}
            <div className="flex items-start gap-1.5">
              <span className="pt-1">內容：</span>
              {itemChips}
            </div>
          </>
        )}
        {f.type === "bogo" && (
          <div className="flex items-start gap-1.5">
            <span className="pt-1">單點：</span>
            {offerChips}
          </div>
        )}
        {f.type === "buy" && (
          <>
            <div className="flex items-start gap-1.5">
              <span className="pt-1">買：</span>
              {offerChips}
            </div>
            {num("折", "amount")}
            <div className="flex items-start gap-1.5">
              <span className="pt-1">送：</span>
              {itemChips}
            </div>
          </>
        )}
      </div>
    </li>
  );
}

/** 選擇單點或套餐（買一送一、買指定餐點用） */
function OfferPicker({
  mealsToo,
  selected,
  onChange,
  onClose,
}: {
  mealsToo: boolean;
  selected: string[];
  onChange: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim();
  const sel = new Set(selected);
  const offers = menu.offers.filter(
    (o) => !o.unavailable && ((o.kind ?? "single") === "single" || (mealsToo && o.kind === "meal" && !o.id.startsWith("hm_"))),
  );
  const shown = offers.filter((o) => !q || o.name.includes(q));
  const toggle = (id: string) => onChange(sel.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const quick = mealsToo
    ? [
        { label: "全部 ABC 餐（超值全餐）", ids: mealIds(menu, ["abc"]) },
        { label: "全部 DE 餐", ids: mealIds(menu, ["de"]) },
      ]
    : [];

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="選擇餐點"
        className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-white sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-100 p-4">
          <h2 className="flex-1 text-base font-semibold">選擇適用的{mealsToo ? "餐點" : "單點"}（已選 {selected.length}）</h2>
          <button className="rounded-full bg-amber-400 px-4 py-1.5 text-sm font-semibold text-black" onClick={onClose}>
            完成
          </button>
        </div>
        <div className="space-y-2 px-4 pt-3">
          <input
            autoFocus
            placeholder="搜尋，例如：勁脆、ABC、可樂"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="flex flex-wrap gap-2 text-xs">
            {quick.map((x) => (
              <button
                key={x.label}
                className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900"
                onClick={() => onChange([...new Set([...selected, ...x.ids])])}
              >
                ＋ {x.label}
              </button>
            ))}
            {q && (
              <button
                className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900"
                onClick={() => onChange([...new Set([...selected, ...shown.map((o) => o.id)])])}
              >
                ＋ 全選搜尋結果（{shown.length}）
              </button>
            )}
            {selected.length > 0 && (
              <button className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-600" onClick={() => onChange([])}>
                清除
              </button>
            )}
          </div>
        </div>
        <ul className="overflow-y-auto p-4 pt-2 text-sm">
          {shown.map((o) => (
            <li key={o.id}>
              <label className="flex items-center gap-2 py-1.5">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-amber-500"
                  checked={sel.has(o.id)}
                  onChange={() => toggle(o.id)}
                />
                <span className="flex-1">{o.name}</span>
                <span className="tabular-nums text-zinc-400">{o.price.instore}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { catalogCoupons, withCoupons } from "@/data/coupons";
import { deliveryMenu } from "@/data/menu-delivery";
import { anyDrinkIds, instoreMenu as menu } from "@/data/menu-instore";
import { loadSolver, solveOrder } from "@/engine/solve";
import type { Channel, Menu, OrderRequest, Plan } from "@/engine/types";
import { type CouponState, CouponSection, customDef, emptyCoupons, formReady, todayTW } from "./CouponSection";
import { ItemPicker } from "./ItemPicker";
import { type ScenarioId, type ScenarioResults, PlanView } from "./PlanView";

/** 整張訂單要的東西：品項與數量，加上「飲料都可以」幾杯 */
interface Wants {
  items: { itemId: string; qty: number }[];
  anyDrink: number;
}

interface Settings {
  channel: Channel;
  allowSplit: boolean;
  maxOrders: number;
  /** 是否持有 2026 甜心卡（張數不影響用法） */
  sweetheart: boolean;
}

const defaultSettings: Settings = { channel: "instore", allowSplit: false, maxOrders: 2, sweetheart: false };
const emptyWants: Wants = { items: [], anyDrink: 0 };

const STORAGE_KEY = "order-optimizer:v1";
const itemName = new Map(menu.items.map((i) => [i.id, i.name]));
const menus: Record<Channel, Menu> = { instore: menu, delivery: deliveryMenu };

/** 這個通路買得到的品項（單點、套餐內容或可選項目裡有的） */
function availableItems(m: Menu, channel: Channel): Set<string> {
  const set = new Set<string>();
  for (const o of m.offers) {
    if (o.unavailable || o.price[channel] === undefined) continue;
    for (const it of o.items) set.add(it.itemId);
    for (const s of o.slots ?? []) for (const x of s.options) for (const it of x.items) set.add(it.itemId);
  }
  return set;
}
const availableByChannel: Record<Channel, Set<string>> = {
  instore: availableItems(menu, "instore"),
  delivery: availableItems(deliveryMenu, "delivery"),
};

/** 舊版存的是每個人各自的清單，合併成一張 */
function migrateDiners(diners: { wants: { itemId: string; qty: number }[]; anyDrink: boolean }[]): Wants {
  const items: Wants["items"] = [];
  for (const d of diners) {
    for (const w of d.wants) {
      const existing = items.find((x) => x.itemId === w.itemId);
      if (existing) existing.qty += w.qty;
      else items.push({ ...w });
    }
  }
  return { items, anyDrink: diners.filter((d) => d.anyDrink).length };
}

function QtyControl({ qty, onChange }: { qty: number; onChange: (q: number) => void }) {
  return (
    <span className="flex items-center gap-2">
      <button aria-label="減少" className="h-7 w-7 rounded-full bg-zinc-100 text-zinc-700" onClick={() => onChange(qty - 1)}>
        −
      </button>
      <span className="w-6 text-center tabular-nums">{qty}</span>
      <button aria-label="增加" className="h-7 w-7 rounded-full bg-zinc-100 text-zinc-700" onClick={() => onChange(qty + 1)}>
        +
      </button>
    </span>
  );
}

export default function OrderApp() {
  const [wants, setWants] = useState<Wants>(emptyWants);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [coupons, setCoupons] = useState<CouponState>(emptyCoupons);
  const [picking, setPicking] = useState(false);
  const [results, setResults] = useState<ScenarioResults | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // 讀取／保存上次的輸入
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.wants?.items) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 只在掛載時還原一次
        setWants({ ...emptyWants, ...saved.wants });
      } else if (saved?.diners?.length) {
        setWants(migrateDiners(saved.diners));
      }
      if (saved?.settings) {
        setSettings({
          ...defaultSettings,
          ...saved.settings,
          // 舊版存的是張數
          sweetheart: saved.settings.sweetheart ?? (saved.settings.sweetheartCards ?? 0) > 0,
        });
      }
      if (saved?.coupons?.catalog) setCoupons({ ...emptyCoupons, ...saved.coupons });
    } catch {
      /* 壞掉的儲存資料直接忽略 */
    }
    setLoaded(true);
    loadSolver({ locateFile: (f: string) => `/${f}` }).catch(() => {});
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify({ wants, settings, coupons }));
  }, [wants, settings, coupons, loaded]);

  const changeWants = (fn: (w: Wants) => Wants) => {
    setWants(fn);
    setResults(null);
  };
  const addItem = (itemId: string) =>
    changeWants((w) => {
      const existing = w.items.find((x) => x.itemId === itemId);
      return {
        ...w,
        items: existing
          ? w.items.map((x) => (x.itemId === itemId ? { ...x, qty: x.qty + (itemId === "nugget" ? 6 : 1) } : x))
          : [...w.items, { itemId, qty: itemId === "nugget" ? 6 : itemId.startsWith("crispy") ? 2 : 1 }],
      };
    });
  const setQty = (itemId: string, qty: number) =>
    changeWants((w) => ({
      ...w,
      items: qty <= 0 ? w.items.filter((x) => x.itemId !== itemId) : w.items.map((x) => (x.itemId === itemId ? { ...x, qty } : x)),
    }));

  const channel = settings.channel;
  const activeMenu = menus[channel];
  const available = availableByChannel[channel];
  const missing = useMemo(() => wants.items.filter((w) => !available.has(w.itemId)), [wants, available]);
  const hasWants = wants.items.length > missing.length || wants.anyDrink > 0;

  async function calculate() {
    setBusy(true);
    try {
      const base: OrderRequest = {
        channel,
        period: "regular",
        people: [
          {
            id: "all",
            name: "全部",
            wants: [
              ...wants.items.filter((w) => available.has(w.itemId)).map((w) => ({ acceptable: [w.itemId], qty: w.qty })),
              ...(wants.anyDrink > 0 ? [{ acceptable: anyDrinkIds, qty: wants.anyDrink }] : []),
            ],
          },
        ],
        allowSplit: settings.allowSplit,
        maxOrders: settings.maxOrders,
      };
      const today = todayTW();
      const fullMenu = withCoupons(activeMenu, [
        ...catalogCoupons(menu)
          .filter((d) => (coupons.catalog[d.id] ?? 0) > 0 && (!d.expires || d.expires >= today))
          .map((def) => ({ def, count: coupons.catalog[def.id] })),
        ...coupons.custom.filter((c) => c.enabled && formReady(c.form)).map((c) => ({ def: customDef(c), count: c.count })),
      ], channel);

      // 先算「全部使用」並顯示，另外兩種接著補上
      const all = await solveOrder(fullMenu, {
        ...base,
        ownedGroups: { sweetheart: settings.sweetheart && channel === "instore" ? 1 : 0 },
      });
      setResults({ all });
      requestAnimationFrame(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth" }));
      if (all.status !== "optimal") return;

      const scenarios: [ScenarioId, () => Promise<Plan>][] = [
        // 只用套餐：單點＋套餐，不用分享盒、1+1、甜心卡、App 優惠券
        ["meals", () => solveOrder(activeMenu, { ...base, allowedKinds: ["single", "meal"], excludeTags: ["one_plus_one"] })],
        // 全部單點：不做升級替代
        ["singles", () => solveOrder(activeMenu, { ...base, allowedKinds: ["single"], exactItems: true })],
      ];
      for (const [id, run] of scenarios) {
        await new Promise((r) => setTimeout(r, 0)); // 求解會占住主執行緒，先讓畫面更新
        const plan = await run();
        setResults((r) => (r ? { ...r, [id]: plan } : r));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-32 pt-6">
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-zinc-900">多人點餐省錢計算</h1>
        <p className="mt-1 text-sm text-zinc-500">
          選好這次要點的東西和數量，算出最划算的點法。非官方工具，價格以官方 App 為準（資料更新：{menu.updatedAt}）。
        </p>
      </header>

      <section className="mb-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
        <div className="flex items-center gap-2 text-sm" role="radiogroup" aria-label="點餐方式">
          {(
            [
              ["instore", "店內／手機點餐"],
              ["delivery", "歡樂送外送"],
            ] as [Channel, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              role="radio"
              aria-checked={channel === id}
              className={`rounded-full px-3 py-1 font-medium ${
                channel === id ? "bg-amber-400 text-zinc-900" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
              onClick={() => {
                setSettings((s) => ({ ...s, channel: id }));
                setResults(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {channel === "delivery" && (
          <p className="mt-2 text-xs text-zinc-500">
            外送價和店內不同；每張單另收外送服務費 39 元、無最低消費（以結帳頁為準）。外送沒有 1+1、甜心卡、分享盒飲料買一送一。
          </p>
        )}
        <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
          <input
            type="checkbox"
            className="h-4 w-4 accent-amber-500"
            checked={settings.allowSplit}
            onChange={(e) => {
              setSettings((s) => ({ ...s, allowSplit: e.target.checked }));
              setResults(null);
            }}
          />
          允許拆成多張單結帳
          {settings.allowSplit && (
            <select
              className="ml-1 rounded-md border border-zinc-300 px-1 py-0.5"
              value={settings.maxOrders}
              onChange={(e) => {
                setSettings((s) => ({ ...s, maxOrders: Number(e.target.value) }));
                setResults(null);
              }}
            >
              {[2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  最多 {n} 張
                </option>
              ))}
            </select>
          )}
        </label>
        <label
          className={`mt-3 flex items-center gap-2 text-sm ${channel === "delivery" ? "text-zinc-400" : "text-zinc-700"}`}
        >
          <input
            type="checkbox"
            className="h-4 w-4 accent-amber-500"
            disabled={channel === "delivery"}
            checked={settings.sweetheart}
            onChange={(e) => {
              setSettings((s) => ({ ...s, sweetheart: e.target.checked }));
              setResults(null);
            }}
          />
          我有 2026 甜心卡（買 A 送 B）{channel === "delivery" && "：歡樂送不適用"}
        </label>
        {settings.sweetheart && channel === "instore" && (
          <p className="mt-1 pl-6 text-xs text-zinc-400">
            同一組 A＋B 每張單限用一次，不同組合可以同單；限單點，不能和 App 優惠券同單，不適用歡樂送。
          </p>
        )}
        <CouponSection
          channel={channel}
          value={coupons}
          onChange={(next) => {
            setCoupons(next);
            setResults(null);
          }}
        />
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
        <h2 className="text-base font-semibold text-zinc-900">要點什麼</h2>
        {!hasWants && (
          <p className="mt-1 text-sm text-zinc-400">例如：大麥克 2、中薯 2、雞塊 12 塊、可樂 1、飲料都可以 1。</p>
        )}
        {hasWants && (
          <ul className="mt-2 divide-y divide-zinc-100">
            {wants.items.map((w) => (
              <li key={w.itemId} className="flex items-center justify-between py-1.5 text-sm">
                <span>
                  <span className={available.has(w.itemId) ? "text-zinc-800" : "text-zinc-400 line-through"}>
                    {itemName.get(w.itemId)}
                  </span>
                  {!available.has(w.itemId) && (
                    <span className="ml-1 text-xs text-red-500">（{channel === "delivery" ? "外送" : "店內"}沒有供應，不計算）</span>
                  )}
                </span>
                <QtyControl qty={w.qty} onChange={(q) => setQty(w.itemId, q)} />
              </li>
            ))}
            {wants.anyDrink > 0 && (
              <li className="flex items-center justify-between py-1.5 text-sm">
                <span className="text-zinc-800">
                  飲料都可以 <span className="text-xs text-zinc-400">（挑最划算的）</span>
                </span>
                <QtyControl qty={wants.anyDrink} onChange={(q) => changeWants((w) => ({ ...w, anyDrink: Math.max(0, q) }))} />
              </li>
            )}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-200"
            onClick={() => setPicking(true)}
          >
            ＋ 加品項
          </button>
          <button
            className="rounded-full bg-zinc-100 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-200"
            onClick={() => changeWants((w) => ({ ...w, anyDrink: w.anyDrink + 1 }))}
          >
            ＋ 飲料都可以
          </button>
          {hasWants && (
            <button className="ml-auto text-sm text-zinc-400 hover:text-red-500" onClick={() => changeWants(() => emptyWants)}>
              全部清除
            </button>
          )}
        </div>
      </section>

      {results && (
        <div id="result" className="mt-6">
          <PlanView results={results} itemName={itemName} />
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur">
        <button
          className="mx-auto block w-full max-w-xl rounded-xl bg-amber-400 py-3 text-base font-bold text-zinc-900 disabled:opacity-40"
          disabled={!hasWants || busy}
          onClick={calculate}
        >
          {busy ? "計算中…" : "算出最划算的點法"}
        </button>
      </div>

      {picking && (
        <ItemPicker
          title="要點什麼？"
          available={available}
          onPick={addItem}
          selected={new Map(wants.items.map((w) => [w.itemId, w.qty]))}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

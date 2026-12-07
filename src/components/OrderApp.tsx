"use client";

import { useEffect, useMemo, useState } from "react";
import { anyDrinkIds, instoreMenu as menu } from "@/data/menu-instore";
import { loadSolver, solveIndividually, solveOrder } from "@/engine/solve";
import type { OrderRequest, Person, Plan } from "@/engine/types";
import { ItemPicker } from "./ItemPicker";
import { PlanView } from "./PlanView";

/** 介面上的一位用餐者：想吃的品項與數量 */
interface Diner {
  id: string;
  name: string;
  wants: { itemId: string; qty: number }[];
  /** 飲料都可以（不指定種類） */
  anyDrink: boolean;
}

interface Settings {
  allowSplit: boolean;
  maxOrders: number;
}

const STORAGE_KEY = "order-optimizer:v1";
const itemName = new Map(menu.items.map((i) => [i.id, i.name]));
let idSeq = 0;
/** 只在事件處理中呼叫（預渲染時不能讀取目前時間） */
const newId = () => `p${Date.now().toString(36)}${idSeq++}`;
const newDiner = (n: number, id = newId()): Diner => ({ id, name: `第 ${n} 位`, wants: [], anyDrink: false });

function toPeople(diners: Diner[]): Person[] {
  return diners.map((d) => ({
    id: d.id,
    name: d.name,
    wants: [
      ...d.wants.map((w) => ({ acceptable: [w.itemId], qty: w.qty })),
      ...(d.anyDrink ? [{ acceptable: anyDrinkIds, qty: 1 }] : []),
    ],
  }));
}

export default function OrderApp() {
  const [diners, setDiners] = useState<Diner[]>(() => [newDiner(1, "p1"), newDiner(2, "p2")]);
  const [settings, setSettings] = useState<Settings>({ allowSplit: false, maxOrders: 2 });
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [result, setResult] = useState<{ plan: Plan; individual: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // 讀取／保存上次的輸入
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.diners?.length) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 只在掛載時還原一次
        setDiners(saved.diners);
        setSettings(saved.settings ?? { allowSplit: false, maxOrders: 2 });
      }
    } catch {
      /* 壞掉的儲存資料直接忽略 */
    }
    setLoaded(true);
    loadSolver({ locateFile: (f: string) => `/${f}` }).catch(() => {});
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify({ diners, settings }));
  }, [diners, settings, loaded]);

  const update = (id: string, fn: (d: Diner) => Diner) => {
    setDiners((ds) => ds.map((d) => (d.id === id ? fn(d) : d)));
    setResult(null);
  };

  const addWant = (id: string, itemId: string) =>
    update(id, (d) => {
      const existing = d.wants.find((w) => w.itemId === itemId);
      return {
        ...d,
        wants: existing
          ? d.wants.map((w) => (w.itemId === itemId ? { ...w, qty: w.qty + (itemId === "nugget" ? 6 : 1) } : w))
          : [...d.wants, { itemId, qty: itemId === "nugget" ? 6 : itemId.startsWith("crispy") ? 2 : 1 }],
      };
    });

  const setQty = (id: string, itemId: string, qty: number) =>
    update(id, (d) => ({
      ...d,
      wants: qty <= 0 ? d.wants.filter((w) => w.itemId !== itemId) : d.wants.map((w) => (w.itemId === itemId ? { ...w, qty } : w)),
    }));

  const hasWants = diners.some((d) => d.wants.length || d.anyDrink);
  const pickerDiner = useMemo(() => diners.find((d) => d.id === pickerFor) ?? null, [diners, pickerFor]);

  async function calculate() {
    setBusy(true);
    try {
      const req: OrderRequest = {
        channel: "instore",
        period: "regular",
        people: toPeople(diners.filter((d) => d.wants.length || d.anyDrink)),
        allowSplit: settings.allowSplit,
        maxOrders: settings.maxOrders,
      };
      const plan = await solveOrder(menu, req);
      const individual = plan.status === "optimal" ? await solveIndividually(menu, req) : null;
      setResult({ plan, individual });
      requestAnimationFrame(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth" }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-32 pt-6">
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-zinc-900">多人點餐省錢計算</h1>
        <p className="mt-1 text-sm text-zinc-500">
          選好每個人想吃的，算出最划算的點法。非官方工具，價格以官方 App 為準（資料更新：{menu.updatedAt}）。
        </p>
      </header>

      <section className="mb-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
        <div className="flex items-center gap-2 text-sm">
          <span className="rounded-full bg-amber-400 px-3 py-1 font-medium text-zinc-900">店內／手機點餐</span>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-400" title="外送價尚未建立">
            歡樂送（即將推出）
          </span>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
          <input
            type="checkbox"
            className="h-4 w-4 accent-amber-500"
            checked={settings.allowSplit}
            onChange={(e) => {
              setSettings((s) => ({ ...s, allowSplit: e.target.checked }));
              setResult(null);
            }}
          />
          允許拆成多張單結帳
          {settings.allowSplit && (
            <select
              className="ml-1 rounded-md border border-zinc-300 px-1 py-0.5"
              value={settings.maxOrders}
              onChange={(e) => {
                setSettings((s) => ({ ...s, maxOrders: Number(e.target.value) }));
                setResult(null);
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
      </section>

      <div className="space-y-3">
        {diners.map((d) => (
          <section key={d.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
            <div className="flex items-center gap-2">
              <input
                aria-label="名字"
                className="min-w-0 flex-1 rounded-md border border-transparent px-1 text-base font-semibold text-zinc-900 hover:border-zinc-200 focus:border-amber-400 focus:outline-none"
                value={d.name}
                onChange={(e) => update(d.id, (x) => ({ ...x, name: e.target.value }))}
              />
              {diners.length > 1 && (
                <button
                  className="text-sm text-zinc-400 hover:text-red-500"
                  onClick={() => {
                    setDiners((ds) => ds.filter((x) => x.id !== d.id));
                    setResult(null);
                  }}
                >
                  移除
                </button>
              )}
            </div>

            {d.wants.length > 0 && (
              <ul className="mt-2 divide-y divide-zinc-100">
                {d.wants.map((w) => (
                  <li key={w.itemId} className="flex items-center justify-between py-1.5 text-sm">
                    <span className="text-zinc-800">{itemName.get(w.itemId)}</span>
                    <span className="flex items-center gap-2">
                      <button
                        aria-label="減少"
                        className="h-7 w-7 rounded-full bg-zinc-100 text-zinc-700"
                        onClick={() => setQty(d.id, w.itemId, w.qty - 1)}
                      >
                        −
                      </button>
                      <span className="w-6 text-center tabular-nums">{w.qty}</span>
                      <button
                        aria-label="增加"
                        className="h-7 w-7 rounded-full bg-zinc-100 text-zinc-700"
                        onClick={() => setQty(d.id, w.itemId, w.qty + 1)}
                      >
                        +
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-200"
                onClick={() => setPickerFor(d.id)}
              >
                ＋ 加想吃的
              </button>
              <label className="flex items-center gap-1.5 text-sm text-zinc-600">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-amber-500"
                  checked={d.anyDrink}
                  onChange={(e) => update(d.id, (x) => ({ ...x, anyDrink: e.target.checked }))}
                />
                飲料都可以
              </label>
            </div>
          </section>
        ))}
      </div>

      <button
        className="mt-3 w-full rounded-2xl border-2 border-dashed border-zinc-300 py-3 text-sm text-zinc-500 hover:border-amber-400 hover:text-amber-700"
        onClick={() => setDiners((ds) => [...ds, newDiner(ds.length + 1)])}
      >
        ＋ 再加一位
      </button>

      {result && (
        <div id="result" className="mt-6">
          <PlanView plan={result.plan} individual={result.individual} itemName={itemName} />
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

      {pickerDiner && (
        <ItemPicker
          title={`${pickerDiner.name} 想吃什麼？`}
          onPick={(itemId) => addWant(pickerDiner.id, itemId)}
          selected={new Map(pickerDiner.wants.map((w) => [w.itemId, w.qty]))}
          onClose={() => setPickerFor(null)}
        />
      )}
    </div>
  );
}

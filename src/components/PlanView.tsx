"use client";

import { useState } from "react";
import type { OrderLine, Plan, PlannedOrder } from "@/engine/types";

export type ScenarioId = "singles" | "meals" | "all";
/** 三種方案的結果；「全部使用」先算出來，另外兩種陸續補上 */
export type ScenarioResults = { all: Plan } & Partial<Record<Exclude<ScenarioId, "all">, Plan>>;

/** 由簡單到複雜；同價時推薦較簡單的 */
const SCENARIOS: { id: ScenarioId; label: string; hint: string }[] = [
  { id: "singles", label: "全部單點", hint: "照點的東西一樣一樣買，不升級替代" },
  { id: "meals", label: "只用套餐", hint: "單點加套餐，不用分享盒、1+1、甜心卡、優惠券" },
  { id: "all", label: "全部使用", hint: "分享盒、1+1、甜心卡、優惠券都算" },
];

type Unit = OrderLine["units"][number];

/** 一個顯示列：名稱、份數、金額，以及下方的明細 */
interface Row {
  key: string;
  name: string;
  qty: number;
  amount: number;
  details: { text: string; extra?: number }[];
}

const unitAmount = (l: OrderLine, u: Unit) => (l.unitPrice + u.choices.reduce((s, c) => s + c.extra, 0)) * u.qty;

/** 套餐明細：配餐、飲料、加價購寫在同一份套餐下面 */
const unitDetails = (u: Unit) =>
  u.choices
    .filter((c) => !(c.slot === "加價購" && c.label === "不需要"))
    .flatMap((c) => [
      { text: `${c.slot}：${c.label}`, extra: c.extra || undefined },
      ...(c.picks ? [{ text: `可選：${c.picks.join("、")}${u.qty > 1 ? "（每份要選不同的）" : ""}` }] : []),
    ]);

/** 固定附的東西寫在最前面，接著是選的配餐、飲料 */
const lineDetails = (l: OrderLine, u: Unit, label: (id: string, qty: number) => string): Row["details"] => [
  ...(l.includes?.length ? [{ text: `內含：${l.includes.map((i) => label(i.itemId, i.qty)).join("、")}` }] : []),
  ...unitDetails(u),
];

export function buildSections(order: PlannedOrder, label: (id: string, qty: number) => string) {
  const boxes: Row[] = [];
  const meals: Row[] = [];
  const singles: Row[] = [];
  const coupons: Row[] = [];
  const appCoupons: Row[] = [];

  // 分享盒逐盒列出，附屬的飲料買一送一每盒最多 2 組，依序分配
  const addons = order.lines
    .filter((l) => l.kind === "sharebox_addon")
    .flatMap((l) => Array.from({ length: l.qty }, () => l));
  for (const l of order.lines.filter((x) => x.kind === "sharebox")) {
    l.units
      .flatMap((u) => Array.from({ length: u.qty }, () => ({ ...u, qty: 1 })))
      .forEach((u, i) => {
        const mine = addons.splice(0, 2);
        boxes.push({
          key: `${l.offerId}-${i}`,
          name: l.name,
          qty: 1,
          amount: unitAmount(l, u) + mine.reduce((s, a) => s + a.unitPrice, 0),
          details: [
            ...lineDetails(l, u, label),
            ...mine.map((a) => ({ text: `＋ ${a.name}`, extra: a.unitPrice })),
          ],
        });
      });
  }

  for (const l of order.lines) {
    if (l.kind === "sharebox" || l.kind === "sharebox_addon") continue;
    const target =
      l.kind === "meal" ? meals : l.kind === "coupon" ? coupons : l.kind === "app_coupon" ? appCoupons : singles;
    l.units.forEach((u, i) =>
      target.push({
        key: `${l.offerId}-${i}`,
        name: l.name,
        qty: u.qty,
        amount: unitAmount(l, u),
        details: lineDetails(l, u, label),
      }),
    );
  }

  return [
    { title: "分享盒／分享餐", rows: boxes },
    { title: "套餐", rows: meals },
    { title: "單點", rows: singles },
    { title: "甜心卡", rows: coupons },
    { title: "App 優惠券", rows: appCoupons },
  ].filter((s) => s.rows.length);
}

export function OrderDetail({
  plan,
  itemName,
  showSurplus = true,
}: {
  plan: Plan;
  itemName: Map<string, string>;
  /** 顯示「會多拿到」；預算模式整份都是要的，不用顯示 */
  showSurplus?: boolean;
}) {
  const label = (id: string, qty: number) => `${itemName.get(id) ?? id}${qty > 1 ? ` ×${qty}` : ""}`;
  return (
    <div className="space-y-3">
      {plan.orders.map((o, i) => (
        <section key={i} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
          <h3 className="mb-1 font-semibold">{plan.orders.length > 1 ? `第 ${i + 1} 張單` : "這樣點"}</h3>
          {buildSections(o, label).map((sec) => (
            <div key={sec.title} className="mt-3">
              <h4 className="mb-1.5 text-xs font-medium tracking-wide text-amber-700">{sec.title}</h4>
              <ul className="space-y-2.5">
                {sec.rows.map((r) => (
                  <li key={r.key} className="text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="font-medium text-zinc-900">
                        {r.name}
                        {r.qty > 1 && <span className="text-zinc-500"> ×{r.qty}</span>}
                      </span>
                      <span className="tabular-nums text-zinc-700">{r.amount || "免費"}</span>
                    </div>
                    {r.details.length > 0 && (
                      <ul className="mt-0.5 space-y-0.5 pl-3 text-xs text-zinc-500">
                        {r.details.map((d, j) => (
                          <li key={j} className="flex justify-between gap-3">
                            <span>{d.text}</span>
                            {d.extra ? <span className="tabular-nums">+{d.extra}</span> : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {o.fee > 0 && (
            <div className="mt-3 flex justify-between border-t border-zinc-100 pt-2 text-sm text-zinc-600">
              <span>外送服務費</span>
              <span className="tabular-nums">{o.fee}</span>
            </div>
          )}
          <div className="mt-3 flex justify-between border-t border-zinc-100 pt-2 text-sm font-semibold">
            <span>小計</span>
            <span className="tabular-nums">NT$ {o.total}</span>
          </div>
        </section>
      ))}
      {showSurplus && plan.surplus.length + plan.freePicks.length > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
          會多拿到（附在套餐、分享盒或優惠裡）：
          {[
            ...plan.surplus.map((i) => label(i.itemId, i.qty)),
            ...plan.freePicks.map((f) => `${f.label} ${f.qty} 樣`),
          ].join("、")}
        </p>
      )}
    </div>
  );
}

/** 計算超時等提醒 */
export function TimeoutNote({ text }: { text: string }) {
  return <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{text}</p>;
}

export function PlanView({ results, itemName }: { results: ScenarioResults; itemName: Map<string, string> }) {
  const [picked, setPicked] = useState<ScenarioId | null>(null);

  if (results.all.status !== "optimal") {
    return <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{results.all.message}</div>;
  }
  const total = (id: ScenarioId) => {
    const p = results[id];
    return p?.status === "optimal" ? p.total : undefined;
  };
  const singles = total("singles");
  const done = SCENARIOS.every((s) => results[s.id]);
  // 預設展開最省的；同價時選較簡單的方案（三種都算完才決定，之前先看「全部使用」）
  const best = done
    ? SCENARIOS.filter((s) => total(s.id) !== undefined).reduce((a, b) => (total(b.id)! < total(a.id)! ? b : a)).id
    : "all";
  const selected = picked ?? best;
  const selectedPlan = results[selected];
  const info = SCENARIOS.find((s) => s.id === selected)!;

  return (
    <div className="space-y-3">
      {results.all.message && <TimeoutNote text={results.all.message} />}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2">
        {SCENARIOS.map((s) => {
          const plan = results[s.id];
          const t = total(s.id);
          const active = s.id === selected;
          let note: string;
          if (!plan) note = "計算中…";
          else if (t === undefined) note = "無法組出";
          else if (s.id === "singles") note = "比較基準";
          else if (singles === undefined) note = "　";
          else note = singles - t > 0 ? `省 NT$ ${singles - t}` : "同價";
          const saving = note.startsWith("省");
          return (
            <button
              key={s.id}
              onClick={() => plan && setPicked(s.id)}
              disabled={!plan}
              className={`rounded-2xl p-3 text-left ring-1 transition ${
                active
                  ? "bg-zinc-900 text-white ring-zinc-900 dark:bg-amber-100 dark:text-zinc-900 dark:ring-amber-400"
                  : "bg-white text-zinc-900 ring-zinc-200 hover:ring-amber-400"
              }`}
            >
              <div className={`text-xs ${active ? "text-zinc-300 dark:text-zinc-500" : "text-zinc-500"}`}>{s.label}</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums">{t !== undefined ? `$${t}` : "—"}</div>
              <div className={`mt-0.5 text-xs ${saving ? (active ? "text-amber-300 dark:text-amber-700" : "text-amber-700") : "text-zinc-400"}`}>
                {note}
              </div>
              {done && s.id === best && (
                <div className={`mt-1 text-[0.6875rem] font-medium ${active ? "text-amber-300 dark:text-amber-700" : "text-amber-700"}`}>最划算</div>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-zinc-500">
        {info.label}：{info.hint}。點上面的方案看其他點法。
      </p>
      {selectedPlan?.status === "optimal" ? (
        <OrderDetail plan={selectedPlan} itemName={itemName} />
      ) : (
        selectedPlan && <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{selectedPlan.message}</div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { catalogCoupons, withCoupons } from "@/data/coupons";
import {
  BUDGET_LIMITS_TEXT,
  FOOD_GROUPS,
  anyDrinkIds,
  budgetCaps,
  budgetCategories,
  itemValues,
  mainIds,
} from "@/data/item-values";
import { deliveryMenu } from "@/data/menu-delivery";
import { instoreMenu as menu } from "@/data/menu-instore";
import { loadSolver, solveOrder } from "@/engine/solve";
import { budgetFailContext, savingBucket, track } from "@/lib/analytics";
import { feedbackEnabled } from "@/lib/feedback";
import { type Report, fixedUnnotified, markNotified } from "@/lib/reports";
import { SHOW_INTRO_EVENT } from "@/lib/intro";
import type { Channel, Menu, OrderRequest, Plan } from "@/engine/types";
import { FeedbackDialog } from "./FeedbackDialog";
import { type CouponState, CouponSection, customDef, emptyCoupons, formReady, todayTW } from "./CouponSection";
import { ItemPicker, defaultQty, itemOrder } from "./ItemPicker";
import { type ScenarioId, type ScenarioResults, OrderDetail, PlanView, TimeoutNote } from "./PlanView";
import { QtyControl } from "./QtyControl";
import { ThemeToggle } from "./ThemeToggle";

/** 整張訂單要的東西：品項與數量，加上各分類「都可以」幾份（分類 id → 份數，例如飲料都可以 2 杯） */
interface Wants {
  items: { itemId: string; qty: number }[];
  anyOf: Record<string, number>;
}

interface Settings {
  channel: Channel;
  allowSplit: boolean;
  maxOrders: number;
  /** 是否持有 2026 甜心卡（張數不影響用法） */
  sweetheart: boolean;
}

const defaultSettings: Settings = { channel: "instore", allowSplit: false, maxOrders: 2, sweetheart: false };
const emptyWants: Wants = { items: [], anyOf: {} };
const anyCount = (w: Wants) => Object.values(w.anyOf).reduce((s, n) => s + n, 0);

/** 舊版存的是 anyDrink（飲料都可以幾杯） */
function restoreWants(saved: { items?: Wants["items"]; anyOf?: Wants["anyOf"]; anyDrink?: number }): Wants {
  const anyOf = { ...(saved.anyOf ?? {}) };
  if (saved.anyDrink) anyOf.drink = (anyOf.drink ?? 0) + saved.anyDrink;
  return { items: saved.items ?? [], anyOf };
}

/** 快速模式記住最近選過的品項（新的在前） */
const RECENT_MAX = 40;
/** 快速模式的預設熱門品項；使用者選過的會排在前面 */
const POPULAR = [
  "bigmac", "mcchicken", "spicy_chicken", "double_cheese", "filet", "smoky_crispy",
  "nugget", "crispy_orig", "fries_m", "fries_l", "corn_soup_s", "pie_apple", "cone", "coke_m",
];
/** 快速模式最多顯示幾個品項（不含已選的） */
const QUICK_MAX = 16;

/** 快速：選幾樣就自動算；預算：給錢算最多東西；完整：三種方案比較 */
type Mode = "quick" | "budget" | "full";
const MODES: { id: Mode; label: string; who: string; hint: string }[] = [
  {
    id: "quick",
    label: "快速",
    who: "1～2 人",
    hint: "點幾下想吃的，馬上算出最省的點法。",
  },
  {
    id: "budget",
    label: "預算",
    who: "不知道吃什麼",
    hint: "說好預算和人數，幫你配出同樣的錢拿到最多東西。",
  },
  {
    id: "full",
    label: "完整",
    who: "3 人以上",
    hint: "比較全部單點、只用套餐、全部使用三種點法，也能拆成多張單結帳。",
  },
];

interface BudgetState {
  limit: number;
  people: number;
  /** 每人一定要有一份主餐（漢堡或沙拉） */
  needMain: boolean;
  /** 每人一定要有一杯飲料 */
  needDrink: boolean;
  /** 勾選「不要」的品項 */
  exclude: string[];
}
const defaultBudget: BudgetState = { limit: 150, people: 1, needMain: true, needDrink: true, exclude: [] };

function restoreBudget(saved: Partial<BudgetState>): BudgetState {
  return {
    limit: saved.limit ?? defaultBudget.limit,
    people: saved.people ?? 1,
    needMain: saved.needMain ?? true,
    needDrink: saved.needDrink ?? true,
    exclude: Array.isArray(saved.exclude) ? saved.exclude.filter((x) => typeof x === "string") : [],
  };
}
/** 預算快選：外送每單另收服務費、也沒有 1+1，100 元連 1 人份都配不出來 */
const BUDGET_PRESETS: Record<Channel, number[]> = {
  instore: [100, 150, 200, 300, 500],
  delivery: [150, 200, 300, 500, 800],
};
/** 切到外送時預算的下限 */
const DELIVERY_MIN_BUDGET = 150;
const DELIVERY_FEE = deliveryMenu.channels.delivery.feePerOrder;

/** 預算模式失敗時的設定；need = 不限預算時最少要花多少（湊不出來時沒有） */
type BudgetFail = BudgetState & { need?: number };

/** 「計算中…」至少顯示的時間（毫秒） */
const MIN_BUSY_MS = 400;
/** 有甜心卡至少能再省這麼多才提示 */
const SWEET_HINT_MIN = 20;
/** 甜心卡提示的計算時間上限（秒）；主要結果已經顯示，不值得等太久 */
const SWEET_HINT_TIME_LIMIT = 3;

interface QuickResult {
  all: Plan;
  singles?: Plan;
}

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

const ownedGroupsOf = (s: Settings) => ({ sweetheart: s.sweetheart && s.channel === "instore" ? 1 : 0 });

/** 回報問題時附上的點餐內容（不含個人資料），方便重現問題 */
function feedbackContext(o: {
  mode: Mode;
  wants: Wants;
  settings: Settings;
  coupons: CouponState;
  budget: BudgetState;
  results: ScenarioResults | null;
  quick: QuickResult | null;
  budgetPlan: Plan | null;
}): string {
  const { mode, wants, settings, coupons, budget } = o;
  const lines = [
    `模式：${MODES.find((m) => m.id === mode)!.label}｜${settings.channel === "delivery" ? "外送" : "店內"}${
      settings.sweetheart && settings.channel === "instore" ? "｜有甜心卡" : ""
    }${settings.allowSplit ? `｜可拆 ${settings.maxOrders} 張單` : ""}`,
  ];
  if (mode === "budget") {
    lines.push(
      `預算：${budget.limit} 元、${budget.people} 人${budget.needMain ? "、每人主餐" : ""}${budget.needDrink ? "、每人飲料" : ""}`,
    );
  } else {
    const picked = [
      ...wants.items.map((w) => `${itemName.get(w.itemId) ?? w.itemId}×${w.qty}`),
      ...FOOD_GROUPS.filter((g) => (wants.anyOf[g.id] ?? 0) > 0).map((g) => `${g.anyLabel}×${wants.anyOf[g.id]}`),
    ];
    lines.push(`品項：${picked.join("、") || "（未選）"}`);
  }
  const titles = new Map(catalogCoupons(menu).map((d) => [d.id, d.title]));
  const couponNames = [
    ...Object.entries(coupons.catalog)
      .filter(([, n]) => n > 0)
      .map(([id, n]) => `${titles.get(id) ?? id}×${n}`),
    ...coupons.custom.filter((c) => c.enabled && formReady(c.form)).map((c) => `自訂：${customDef(c).title}×${c.count}`),
  ];
  if (couponNames.length) lines.push(`優惠券：${couponNames.join("、")}`);
  const total = (p?: Plan) => (p?.status === "optimal" ? `${p.total}` : p ? "算不出來" : "");
  if (mode === "quick" && o.quick) lines.push(`結果：${total(o.quick.all)}（全部單點 ${total(o.quick.singles) || "—"}）`);
  if (mode === "full" && o.results)
    lines.push(`結果：全部用 ${total(o.results.all)}、只用套餐 ${total(o.results.meals) || "—"}、單點 ${total(o.results.singles) || "—"}`);
  if (mode === "budget" && o.budgetPlan) lines.push(`結果：${total(o.budgetPlan)}`);
  lines.push(`版本：${process.env.NEXT_PUBLIC_BUILD ?? "local"}｜資料：${menu.updatedAt}｜畫面寬 ${window.innerWidth}`);
  return lines.join("\n");
}

/** 加上使用者勾選的 App 優惠券後的菜單 */
function fullMenuOf(settings: Settings, coupons: CouponState): Menu {
  const today = todayTW();
  return withCoupons(
    menus[settings.channel],
    [
      ...catalogCoupons(menu)
        .filter((d) => (coupons.catalog[d.id] ?? 0) > 0 && (!d.expires || d.expires >= today))
        .map((def) => ({ def, count: coupons.catalog[def.id] })),
      ...coupons.custom.filter((c) => c.enabled && formReady(c.form)).map((c) => ({ def: customDef(c), count: c.count })),
    ],
    settings.channel,
  );
}

/** 品項清單 → 求解需求（目前通路買不到的不算） */
function requestOf(wants: Wants, settings: Settings): OrderRequest {
  const available = availableByChannel[settings.channel];
  return {
    channel: settings.channel,
    period: "regular",
    people: [
      {
        id: "all",
        name: "全部",
        wants: [
          ...wants.items.filter((w) => available.has(w.itemId)).map((w) => ({ acceptable: [w.itemId], qty: w.qty })),
          ...FOOD_GROUPS.filter((g) => (wants.anyOf[g.id] ?? 0) > 0).map((g) => ({
            acceptable: g.anyIds,
            qty: wants.anyOf[g.id],
          })),
        ],
      },
    ],
    allowSplit: settings.allowSplit,
    maxOrders: settings.maxOrders,
  };
}

const hasWantsOf = (wants: Wants, settings: Settings) =>
  wants.items.some((w) => availableByChannel[settings.channel].has(w.itemId)) || anyCount(wants) > 0;

/** 讓畫面先畫出來再開始求解（求解會占住主執行緒）：等下一個畫面，再等畫完 */
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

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
  const drinks = diners.filter((d) => d.anyDrink).length;
  return { items, anyOf: drinks ? { drink: drinks } : {} };
}

export default function OrderApp() {
  const [wants, setWants] = useState<Wants>(emptyWants);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [coupons, setCoupons] = useState<CouponState>(emptyCoupons);
  const [mode, setMode] = useState<Mode>("quick");
  const [budget, setBudget] = useState<BudgetState>(defaultBudget);
  const [recent, setRecent] = useState<string[]>([]);
  /** 畫面上用的「最近選過」：進入快速模式時才更新，選的當下按鈕不會跳位置 */
  const [recentView, setRecentView] = useState<string[]>([]);
  const settingsRef = useRef<HTMLElement>(null);
  const [picking, setPicking] = useState(false);
  /** 這次打開挑選視窗新加的品項；關閉後短暫亮起，提示可以調數量 */
  const [addedInPicker, setAddedInPicker] = useState<string[]>([]);
  const [highlight, setHighlight] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<ScenarioResults | null>(null);
  const [quick, setQuick] = useState<QuickResult | null>(null);
  const [budgetPlan, setBudgetPlan] = useState<Plan | null>(null);
  /** 預算模式失敗時的說明：當時的設定與最少要多少錢 */
  const [budgetFail, setBudgetFail] = useState<BudgetFail | null>(null);
  /** 切到外送時自動調高預算的提示 */
  const [budgetNotice, setBudgetNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** 沒勾甜心卡時，另外算「有甜心卡可以再省多少」的結果 */
  const [sweetHint, setSweetHint] = useState<{ mode: Mode; saving: number } | null>(null);
  /** 每次計算或改輸入就加一；背景算完時用來判斷結果是不是過期了 */
  const calcRun = useRef(0);
  /** 按「我有甜心卡，幫我重算」後，等設定更新完再重算 */
  const recalcPending = useRef(false);
  /** 上一次送出統計的輸入；同樣的輸入連按好幾次只記一次 */
  const lastTracked = useRef("");
  const [loaded, setLoaded] = useState(false);
  const [feedback, setFeedback] = useState(false);
  /** 使用者回報過、已經修好的問題（打開時通知一次） */
  const [fixedReports, setFixedReports] = useState<Report[]>([]);

  // 讀取／保存上次的輸入
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.wants?.items) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 只在掛載時還原一次
        setWants(restoreWants(saved.wants));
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
      if (MODES.some((m) => m.id === saved?.mode)) setMode(saved.mode);
      if (saved?.budget) setBudget(restoreBudget(saved.budget));
      if (Array.isArray(saved?.recent)) {
        const list = saved.recent.filter((x: unknown) => typeof x === "string");
        setRecent(list);
        setRecentView(list);
      }
    } catch {
      /* 壞掉的儲存資料直接忽略 */
    }
    setFixedReports(fixedUnnotified());
    setLoaded(true);
    loadSolver({ locateFile: (f: string) => `/${f}` }).catch(() => {});
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify({ wants, settings, coupons, mode, budget, recent }));
  }, [wants, settings, coupons, mode, budget, recent, loaded]);

  const clearSweetHint = () => {
    calcRun.current++;
    setSweetHint(null);
  };
  const changeWants = (fn: (w: Wants) => Wants) => {
    setWants(fn);
    clearSweetHint();
    setResults(null);
    setQuick(null);
  };
  const changeSettings = (patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    clearSweetHint();
    setResults(null);
    setQuick(null);
    setBudgetPlan(null);
  };
  const changeBudget = (patch: Partial<BudgetState>) => {
    setBudget((b) => ({ ...b, ...patch }));
    setBudgetPlan(null);
    setBudgetNotice(null);
  };
  const changeChannel = (next: Channel) => {
    changeSettings({ channel: next });
    if (next === "delivery" && budget.limit < DELIVERY_MIN_BUDGET) {
      changeBudget({ limit: DELIVERY_MIN_BUDGET });
      setBudgetNotice(`外送每單另收 ${DELIVERY_FEE} 元服務費，預算已調成 ${DELIVERY_MIN_BUDGET} 元。`);
    } else {
      setBudgetNotice(null);
    }
  };
  const addItem = (itemId: string) => {
    changeWants((w) =>
      w.items.some((x) => x.itemId === itemId) ? w : { ...w, items: [...w.items, { itemId, qty: defaultQty(itemId) }] },
    );
    setAddedInPicker((a) => [...a, itemId]);
    if (mode === "quick") setRecent((r) => [itemId, ...r.filter((x) => x !== itemId)].slice(0, RECENT_MAX));
  };
  const setAny = (groupId: string, qty: number) =>
    changeWants((w) => {
      const anyOf = { ...w.anyOf };
      if (qty > 0) anyOf[groupId] = qty;
      else delete anyOf[groupId];
      return { ...w, anyOf };
    });
  const removeItem = (itemId: string) => {
    changeWants((w) => ({ ...w, items: w.items.filter((x) => x.itemId !== itemId) }));
    setAddedInPicker((a) => a.filter((x) => x !== itemId));
  };
  const setQty = (itemId: string, qty: number) =>
    changeWants((w) => ({
      ...w,
      items: qty <= 0 ? w.items.filter((x) => x.itemId !== itemId) : w.items.map((x) => (x.itemId === itemId ? { ...x, qty } : x)),
    }));
  const openPicker = () => {
    setAddedInPicker([]);
    setPicking(true);
  };
  const closePicker = () => {
    setPicking(false);
    if (addedInPicker.length) {
      const ids = new Set(addedInPicker);
      setHighlight(ids);
      setTimeout(() => setHighlight((h) => (h === ids ? new Set() : h)), 1200);
    }
  };

  const channel = settings.channel;
  const available = availableByChannel[channel];
  const hasWants = hasWantsOf(wants, settings);
  // 清單照挑選選單的順序（類別、類別內由貴到便宜）
  const sortedItems = useMemo(() => {
    const order = itemOrder(channel);
    return [...wants.items].sort((a, b) => (order.get(a.itemId) ?? 1e9) - (order.get(b.itemId) ?? 1e9));
  }, [wants, channel]);
  const selectedMap = new Map(wants.items.map((w) => [w.itemId, w.qty]));
  /** 快速模式顯示的品項：最近選過的在前，再用預設熱門品項補滿 */
  const quickIds = (() => {
    const shown: string[] = [];
    for (const id of [...recentView, ...POPULAR]) {
      if (shown.length >= QUICK_MAX) break;
      if (available.has(id) && !shown.includes(id)) shown.push(id);
    }
    // 已選的一定要看得到，才能取消
    for (const w of wants.items) if (available.has(w.itemId) && !shown.includes(w.itemId)) shown.push(w.itemId);
    return shown;
  })();
  // 計算全部完成、結果畫出來之後才捲動（計算中會占住主執行緒，太早捲會被打斷）
  const scrollPending = useRef(false);
  const scrollToResult = () => {
    scrollPending.current = true;
  };
  useEffect(() => {
    if (busy || !scrollPending.current) return;
    scrollPending.current = false;
    requestAnimationFrame(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [busy, results, quick, budgetPlan]);

  /** 計算結果的匿名統計：模式、點餐方式、省下金額區間、有沒有用甜心卡或優惠券（不送品項與金額） */
  function trackCalc(m: Mode, saving: number | undefined, ok = true, b: BudgetState = budget) {
    const sig = JSON.stringify([m, channel, settings, coupons, m === "budget" ? b : wants]);
    if (sig === lastTracked.current) return;
    lastTracked.current = sig;
    const sweet = settings.sweetheart && channel === "instore";
    const perks = [sweet ? "甜心卡" : "", couponCount ? "優惠券" : ""].filter(Boolean).join("+") || "無";
    track("calculate", {
      mode: m,
      channel,
      result: ok ? (m === "budget" ? "成功" : savingBucket(saving)) : "失敗",
      perks,
      // 預算模式失敗時多記當時的情境（分組過，不送確切金額與品項）
      ...(m === "budget" && !ok ? budgetFailContext(b) : {}),
    });
  }

  /** 開始計算；回傳開始時間給 endBusy */
  function startBusy() {
    setBusy(true);
    return performance.now();
  }
  /** 「計算中…」至少顯示一下：失敗很快就回來時，連按才看得出有反應 */
  async function endBusy(started: number) {
    const left = MIN_BUSY_MS - (performance.now() - started);
    if (left > 0) await new Promise((r) => setTimeout(r, left));
    setBusy(false);
  }

  /**
   * 沒勾甜心卡（店內）時，多算一次「有甜心卡」的情況；能再省 SWEET_HINT_MIN 元以上才提示。
   * 主要結果已經先顯示，這次計算時間上限較短，算不出來就不提示。
   */
  async function checkSweetHint(m: Mode, base: OrderRequest, all: Plan, run: number) {
    if (channel !== "instore" || settings.sweetheart || all.status !== "optimal" || all.message) return;
    await nextFrame();
    const plan = await solveOrder(fullMenuOf({ ...settings, sweetheart: true }, coupons), {
      ...base,
      ownedGroups: { sweetheart: 1 },
      timeLimit: SWEET_HINT_TIME_LIMIT,
    });
    if (run !== calcRun.current || plan.status !== "optimal") return;
    const saving = all.total - plan.total;
    if (saving < SWEET_HINT_MIN) return;
    setSweetHint({ mode: m, saving });
    track("sweet_hint", { saving: savingBucket(saving) });
  }
  const applySweetheart = () => {
    track("sweet_hint_apply");
    recalcPending.current = true;
    changeSettings({ sweetheart: true });
  };
  useEffect(() => {
    if (!recalcPending.current) return;
    recalcPending.current = false;
    if (mode === "quick") calculateQuick();
    else if (mode === "full") calculate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在按下重算、設定更新後跑一次
  }, [settings]);

  async function calculate() {
    const run = ++calcRun.current;
    setSweetHint(null);
    const started = startBusy();
    try {
      await nextFrame(); // 先讓按鈕顯示「計算中」，求解會占住主執行緒
      const base = requestOf(wants, settings);
      // 先算「全部使用」並顯示，另外兩種接著補上
      const all = await solveOrder(fullMenuOf(settings, coupons), { ...base, ownedGroups: ownedGroupsOf(settings) });
      setResults({ all });
      scrollToResult();
      if (all.status !== "optimal") return trackCalc("full", undefined, false);

      const activeMenu = menus[channel];
      const scenarios: [ScenarioId, () => Promise<Plan>][] = [
        // 只用套餐：單點＋套餐，不用分享盒、1+1、甜心卡、App 優惠券
        ["meals", () => solveOrder(activeMenu, { ...base, allowedKinds: ["single", "meal"], excludeTags: ["one_plus_one"] })],
        // 全部單點：不做升級替代
        ["singles", () => solveOrder(activeMenu, { ...base, allowedKinds: ["single"], exactItems: true })],
      ];
      for (const [id, run] of scenarios) {
        await nextFrame();
        const plan = await run();
        setResults((r) => (r ? { ...r, [id]: plan } : r));
        if (id === "singles") trackCalc("full", plan.status === "optimal" ? plan.total - all.total : undefined);
      }
      await checkSweetHint("full", base, all, run);
    } finally {
      await endBusy(started);
    }
  }

  async function calculateQuick() {
    const run = ++calcRun.current;
    setSweetHint(null);
    const started = startBusy();
    try {
      await nextFrame();
      const base = requestOf(wants, settings);
      const all = await solveOrder(fullMenuOf(settings, coupons), { ...base, ownedGroups: ownedGroupsOf(settings) });
      setQuick({ all });
      scrollToResult();
      if (all.status !== "optimal") return trackCalc("quick", undefined, false);
      await nextFrame();
      const singles = await solveOrder(menus[channel], { ...base, allowedKinds: ["single"], exactItems: true });
      setQuick({ all, singles });
      trackCalc("quick", singles.status === "optimal" ? singles.total - all.total : undefined);
      await checkSweetHint("quick", base, all, run);
    } finally {
      await endBusy(started);
    }
  }

  /** b：要用的預算設定（失敗提示的「改用 X 元」會直接帶新的預算進來） */
  async function calculateBudget(b: BudgetState = budget) {
    const started = startBusy();
    try {
      await nextFrame();
      const n = b.people;
      const req: OrderRequest = {
        channel,
        period: "regular",
        people: [
          {
            id: "all",
            name: "全部",
            wants: [
              ...(b.needMain ? [{ acceptable: mainIds.filter((id) => !b.exclude.includes(id)), qty: n }] : []),
              ...(b.needDrink ? [{ acceptable: anyDrinkIds.filter((id) => !b.exclude.includes(id)), qty: n }] : []),
            ],
          },
        ],
        allowSplit: settings.allowSplit,
        maxOrders: settings.maxOrders,
        ownedGroups: ownedGroupsOf(settings),
        supplyCaps: budgetCaps(n, b.exclude),
      };
      const menuNow = fullMenuOf(settings, coupons);
      const plan = await solveOrder(menuNow, { ...req, budget: { limit: b.limit, value: itemValues(channel) } });
      let fail: BudgetFail | null = null;
      if (plan.status === "infeasible") {
        // 不限預算再算一次最低價，告訴使用者至少要多少錢
        const cheapest = b.needMain || b.needDrink ? await solveOrder(menuNow, req) : null;
        fail = { ...b, need: cheapest?.status === "optimal" ? cheapest.total : undefined };
      }
      setBudgetFail(fail);
      setBudgetPlan(plan);
      scrollToResult();
      trackCalc("budget", undefined, plan.status === "optimal", b);
    } finally {
      await endBusy(started);
    }
  }

  const channelRow = (
    <div className="flex flex-wrap items-center gap-2 text-sm" role="radiogroup" aria-label="點餐方式">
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
          className={`whitespace-nowrap rounded-full px-3 py-1 font-medium ${
            channel === id ? "bg-amber-400 text-black" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
          }`}
          onClick={() => changeChannel(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const couponCount =
    Object.values(coupons.catalog).filter((n) => n > 0).length + coupons.custom.filter((c) => c.enabled).length;

  /** 算出來和全部單點同價時，提醒可以開甜心卡或優惠券 */
  const openSettings = () => {
    track("zero_tip_open");
    requestAnimationFrame(() => settingsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const zeroTip = (
    <ZeroSavingTip
      channel={channel}
      hasPerks={(settings.sweetheart && channel === "instore") || couponCount > 0}
      onOpen={openSettings}
    />
  );
  const noSaving = (r: { all: Plan; singles?: Plan } | null) =>
    !!r &&
    r.all.status === "optimal" &&
    r.singles?.status === "optimal" &&
    r.singles.total - r.all.total <= 0;
  /** 結果上方的提示：有甜心卡能再省就提示甜心卡，否則省 0 元時提示可以開設定 */
  const tipFor = (m: Mode, r: { all: Plan; singles?: Plan } | null) =>
    sweetHint?.mode === m ? (
      <SweetheartHint saving={sweetHint.saving} onApply={applySweetheart} />
    ) : noSaving(r) ? (
      zeroTip
    ) : null;
  const fullTip = tipFor("full", results);

  const settingsBody = (
    <>
      <label className={`mt-3 flex items-center gap-2 text-sm ${channel === "delivery" ? "text-zinc-400" : "text-zinc-700"}`}>
        <input
          type="checkbox"
          className="h-4 w-4 accent-amber-500"
          disabled={channel === "delivery"}
          checked={settings.sweetheart}
          onChange={(e) => changeSettings({ sweetheart: e.target.checked })}
        />
        我有 2026 甜心卡（買 A 送 B）{channel === "delivery" && "：歡樂送不適用"}
      </label>
      {settings.sweetheart && channel === "instore" && (
        <p className="mt-1 pl-6 text-xs text-zinc-400">
          同一組 A＋B 每張單限用一次，不同組合可以同單；限單點，不能和 App 優惠券同單，不適用歡樂送。
        </p>
      )}
      <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
        <input
          type="checkbox"
          className="h-4 w-4 accent-amber-500"
          checked={settings.allowSplit}
          onChange={(e) => changeSettings({ allowSplit: e.target.checked })}
        />
        允許拆成多張單結帳
        {settings.allowSplit && (
          <select
            className="ml-1 rounded-md border border-zinc-300 px-1 py-0.5"
            value={settings.maxOrders}
            onChange={(e) => changeSettings({ maxOrders: Number(e.target.value) })}
          >
            {[2, 3, 4].map((n) => (
              <option key={n} value={n}>
                最多 {n} 張
              </option>
            ))}
          </select>
        )}
      </label>
      <CouponSection
        channel={channel}
        value={coupons}
        onChange={(next) => {
          setCoupons(next);
          clearSweetHint();
          setResults(null);
          setQuick(null);
          setBudgetPlan(null);
        }}
      />
    </>
  );

  const wantsList = anyCount(wants) > 0 || wants.items.length > 0 ? (
    <ul className="mt-2 divide-y divide-zinc-100">
      {sortedItems.map((w) => (
        <li
          key={w.itemId}
          className={`-mx-2 flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors duration-700 ${
            highlight.has(w.itemId) ? "bg-amber-100" : "bg-transparent"
          }`}
        >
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
      {FOOD_GROUPS.filter((g) => (wants.anyOf[g.id] ?? 0) > 0).map((g) => (
        <li key={g.id} className="-mx-2 flex items-center justify-between px-2 py-1.5 text-sm">
          <span className="text-zinc-800">
            {g.anyLabel} <span className="text-xs text-zinc-400">（挑最划算的）</span>
          </span>
          <QtyControl qty={wants.anyOf[g.id]} onChange={(q) => setAny(g.id, q)} />
        </li>
      ))}
    </ul>
  ) : null;

  const modeInfo = MODES.find((m) => m.id === mode)!;

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-32 pt-6">
      <header className="mb-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="flex flex-wrap items-baseline gap-x-2">
            <button
              className="group relative whitespace-nowrap text-2xl font-bold text-zinc-900"
              aria-label="速算堡（看介紹）"
              onClick={() => window.dispatchEvent(new Event(SHOW_INTRO_EVENT))}
            >
              速算堡
              <span
                aria-hidden
                className="pointer-events-none absolute left-0 top-full z-10 mt-1 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                看看速算堡在做什麼
              </span>
            </button>
            <span className="whitespace-nowrap text-sm font-medium text-zinc-500">麥當勞點餐省錢計算</span>
          </h1>
          <ThemeToggle />
        </div>
        <p className="mt-1 text-sm text-zinc-500">
          非官方工具，價格以官方 App 為準（資料更新：{menu.updatedAt}）。
          <Link href="/tips" className="ml-1 whitespace-nowrap font-medium text-amber-700 hover:underline">
            想自己點？看省錢規則 →
          </Link>
        </p>
      </header>

      {fixedReports.length > 0 && (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          <span aria-hidden className="text-lg leading-none">
            🎉
          </span>
          <div className="flex-1">
            <p>
              你回報的
              {fixedReports.map((r) => `「${r.snippet || r.type}」`).join("、")}
              已經修正了，謝謝你！
            </p>
            <Link
              href="/changelog"
              className="font-medium text-emerald-700 hover:underline"
              onClick={() => markNotified(fixedReports.map((r) => r.code))}
            >
              看更新紀錄 →
            </Link>
          </div>
          <button
            aria-label="關閉通知"
            className="rounded-full px-2 text-emerald-700 hover:bg-emerald-100"
            onClick={() => {
              markNotified(fixedReports.map((r) => r.code));
              setFixedReports([]);
            }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-200/70 p-1" role="tablist" aria-label="模式">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            className={`rounded-lg py-1.5 ${
              mode === m.id ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
            }`}
            onClick={() => {
              if (m.id === mode) return;
              if (m.id === "quick") setRecentView(recent);
              setMode(m.id);
              track("mode", { mode: m.id });
            }}
          >
            <span className="block text-sm font-semibold">{m.label}</span>
            <span className={`block text-[0.6875rem] ${mode === m.id ? "text-amber-700" : "text-zinc-500"}`}>{m.who}</span>
          </button>
        ))}
      </div>
      <p className="mb-4 mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
        {modeInfo.hint}
      </p>

      <section ref={settingsRef} className="mb-4 scroll-mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
        {channelRow}
        {channel === "delivery" && (
          <p className="mt-2 text-xs text-zinc-500">
            外送價和店內不同；每張單另收外送服務費 39 元、無最低消費（以結帳頁為準）。外送沒有 1+1、甜心卡、分享盒飲料買一送一。
          </p>
        )}
        {settingsBody}
      </section>

      {mode === "quick" && (
        <>
          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-base font-semibold text-zinc-900">想吃什麼？</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {quickIds.map((id) => {
                const on = selectedMap.has(id);
                return (
                  <button key={id} aria-pressed={on} onClick={() => (on ? removeItem(id) : addItem(id))} className={chipClass(on)}>
                    {itemName.get(id)?.replace("（塊）", "")}
                  </button>
                );
              })}
              <button
                aria-pressed={(wants.anyOf.drink ?? 0) > 0}
                onClick={() => setAny("drink", (wants.anyOf.drink ?? 0) > 0 ? 0 : 1)}
                className={chipClass((wants.anyOf.drink ?? 0) > 0)}
              >
                飲料都可以
              </button>
              <button
                onClick={openPicker}
                className="rounded-full bg-zinc-100 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-200"
              >
                更多品項…
              </button>
            </div>
            {wantsList && (
              <>
                <div className="mt-4 flex items-center justify-between">
                  <h3 className="text-xs font-medium text-zinc-500">數量</h3>
                  <button className="text-sm text-zinc-400 hover:text-red-500" onClick={() => changeWants(() => emptyWants)}>
                    全部清除
                  </button>
                </div>
                {wantsList}
              </>
            )}
          </section>
          {quick && (
            <div id="result" className="mt-6">
              <QuickResultView result={quick} onFull={() => setMode("full")} tip={tipFor("quick", quick)} />
            </div>
          )}
        </>
      )}

      {mode === "budget" && (
        <>
          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-base font-semibold text-zinc-900">預算多少？</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {BUDGET_PRESETS[channel].map((v) => (
                <button
                  key={v}
                  aria-pressed={budget.limit === v}
                  onClick={() => changeBudget({ limit: v })}
                  className={`rounded-full px-3 py-1.5 text-sm tabular-nums ring-1 ${
                    budget.limit === v
                      ? "bg-amber-100 text-amber-900 ring-amber-300"
                      : "bg-white text-zinc-700 ring-zinc-200 hover:ring-amber-300"
                  }`}
                >
                  {v}
                </button>
              ))}
              <label className="flex items-center gap-1 text-sm text-zinc-600">
                自訂
                <input
                  aria-label="預算金額"
                  inputMode="numeric"
                  className="w-20 rounded-lg border border-zinc-300 px-2 py-1 text-right tabular-nums focus:border-amber-400 focus:outline-none"
                  value={budget.limit || ""}
                  onChange={(e) => changeBudget({ limit: Math.min(9999, Number(e.target.value.replace(/\D/g, "")) || 0) })}
                />
                元
              </label>
            </div>
            {budgetNotice ? (
              <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-900 ring-1 ring-amber-200">{budgetNotice}</p>
            ) : (
              channel === "delivery" && (
                <p className="mt-2 text-xs text-zinc-500">外送預算包含每單 {DELIVERY_FEE} 元外送服務費。</p>
              )
            )}
            <div className="mt-4 flex items-center justify-between text-sm text-zinc-800">
              <span>幾個人吃</span>
              <QtyControl qty={budget.people} removable={false} min={1} max={10} onChange={(q) => changeBudget({ people: q })} />
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-amber-500"
                checked={budget.needMain}
                onChange={(e) => changeBudget({ needMain: e.target.checked })}
              />
              每人一定要有一份主餐（漢堡或沙拉）
            </label>
            <label className="mt-2 flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-amber-500"
                checked={budget.needDrink}
                onChange={(e) => changeBudget({ needDrink: e.target.checked })}
              />
              每人一定要有一杯飲料
            </label>

            <div className="mt-4 flex items-center justify-between">
              <h3 className="text-sm font-medium text-zinc-800">不想吃的打勾</h3>
              {budget.exclude.length > 0 && (
                <button className="text-xs text-zinc-400 hover:text-red-500" onClick={() => changeBudget({ exclude: [] })}>
                  清除（已排除 {budget.exclude.length} 項）
                </button>
              )}
            </div>
            <p className="text-xs text-zinc-400">勾類別會整類都不要；也可以展開只勾某幾樣，例如只排除派、只要冰的飲料。</p>
            <div className="mt-2 divide-y divide-zinc-100">
              {budgetCategories.map((c) => (
                <ExcludeCategory
                  key={c.name}
                  name={c.name}
                  ids={c.ids.filter((id) => available.has(id))}
                  exclude={budget.exclude}
                  onChange={(exclude) => changeBudget({ exclude })}
                />
              ))}
            </div>
            <p className="mt-3 text-xs text-zinc-400">
              在預算內挑出「單點原價加起來最高」的組合，也就是同樣的錢拿到最多東西。為了不要點出五杯可樂，{BUDGET_LIMITS_TEXT}。
            </p>
          </section>
          {budgetPlan && (
            <div id="result" className="mt-6">
              {budgetPlan.status !== "optimal" && budgetFail ? (
                <BudgetFailView
                  fail={budgetFail}
                  onRaise={(limit) => {
                    changeBudget({ limit });
                    calculateBudget({ ...budget, limit });
                  }}
                />
              ) : (
                <BudgetResultView plan={budgetPlan} limit={budget.limit} channel={channel} />
              )}
            </div>
          )}
        </>
      )}

      {mode === "full" && (
        <>
          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-base font-semibold text-zinc-900">要點什麼</h2>
            {anyCount(wants) === 0 && wants.items.length === 0 && (
              <p className="mt-1 text-sm text-zinc-400">例如：大麥克 2、中薯 2、雞塊 12 塊、可樂 1、飲料都可以 1。</p>
            )}
            {wantsList}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-200"
                onClick={openPicker}
              >
                ＋ 加品項
              </button>
              <button
                className="rounded-full bg-zinc-100 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-200"
                onClick={() => setAny("drink", (wants.anyOf.drink ?? 0) + 1)}
              >
                ＋ 飲料都可以
              </button>
              {(anyCount(wants) > 0 || wants.items.length > 0) && (
                <button className="ml-auto text-sm text-zinc-400 hover:text-red-500" onClick={() => changeWants(() => emptyWants)}>
                  全部清除
                </button>
              )}
            </div>
          </section>
          {results && (
            <div id="result" className="mt-6">
              {fullTip && <div className="mb-3">{fullTip}</div>}
              <PlanView results={results} itemName={itemName} />
            </div>
          )}
        </>
      )}

      {feedbackEnabled() && (
        <p className="mt-10 text-center text-sm text-zinc-500">
          價格不對、算得怪怪的，或有什麼建議？
          <button className="ml-1 whitespace-nowrap font-medium text-amber-700 hover:underline" onClick={() => setFeedback(true)}>
            回報問題 →
          </button>
          <Link href="/changelog" className="ml-3 whitespace-nowrap text-zinc-500 hover:underline">
            更新紀錄
          </Link>
        </p>
      )}

      <p className={`${feedbackEnabled() ? "mt-3" : "mt-10"} text-center text-xs text-zinc-400`}>本站使用不含 Cookie 的匿名統計（Umami），只記錄使用次數與功能，不收集個人資料、品項或金額。</p>

      <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur">
        <button
          className="mx-auto flex w-full max-w-xl items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-base font-bold text-black disabled:opacity-40"
          disabled={busy || (mode === "budget" ? budget.limit <= 0 : !hasWants)}
          aria-busy={busy}
          onClick={() => (mode === "full" ? calculate() : mode === "quick" ? calculateQuick() : calculateBudget())}
        >
          {busy && <Spinner />}
          {busy ? "計算中…" : mode === "budget" ? `用 ${budget.limit} 元算算看` : "算出最划算的點法"}
        </button>
      </div>

      {feedback && (
        <FeedbackDialog
          context={feedbackContext({ mode, wants, settings, coupons, budget, results, quick, budgetPlan })}
          onClose={() => setFeedback(false)}
        />
      )}

      {picking && (
        <ItemPicker
          title="要點什麼？"
          available={available}
          channel={channel}
          onPick={addItem}
          onRemove={removeItem}
          selected={selectedMap}
          onClose={closePicker}
        />
      )}
    </div>
  );
}

/** 預算模式一個類別的「不要」勾選：勾類別等於整類都勾，展開可以逐項勾 */
function ExcludeCategory({
  name,
  ids,
  exclude,
  onChange,
}: {
  name: string;
  ids: string[];
  exclude: string[];
  onChange: (exclude: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const off = ids.filter((id) => exclude.includes(id)).length;
  const all = ids.length > 0 && off === ids.length;
  if (!ids.length) return null;
  const label = (id: string) => itemName.get(id)!.replace("（塊）", "");
  return (
    <div className="py-1.5">
      <div className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          aria-label={`${name}全部不要`}
          className="h-4 w-4 accent-zinc-600"
          checked={all}
          ref={(el) => {
            if (el) el.indeterminate = off > 0 && !all;
          }}
          onChange={(e) =>
            onChange(e.target.checked ? [...new Set([...exclude, ...ids])] : exclude.filter((id) => !ids.includes(id)))
          }
        />
        <button className="flex flex-1 items-center justify-between text-left" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className={all ? "text-zinc-400 line-through" : "text-zinc-800"}>{name}</span>
          <span className="text-xs text-zinc-400">
            {off > 0 && !all ? `不要 ${off} 項・` : ""}
            {ids.length} 項 {open ? "▴" : "▾"}
          </span>
        </button>
      </div>
      {open && (
        <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 pb-1 pl-6 sm:grid-cols-3">
          {ids.map((id) => {
            const checked = exclude.includes(id);
            return (
              <label key={id} className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-600"
                  checked={checked}
                  onChange={(e) => onChange(e.target.checked ? [...exclude, id] : exclude.filter((x) => x !== id))}
                />
                <span className={checked ? "text-zinc-400 line-through" : "text-zinc-700"}>{label(id)}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** 選項按鈕；negative 是「不要」這類排除選項，選中時用灰色 */
const chipClass = (on: boolean, negative = false) =>
  `rounded-full px-3 py-1.5 text-sm ring-1 ${
    on
      ? negative
        ? "bg-zinc-700 text-white ring-zinc-700"
        : "bg-amber-100 text-amber-900 ring-amber-300"
      : "bg-white text-zinc-700 ring-zinc-200 hover:ring-amber-300"
  }`;

function Spinner() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 animate-spin" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function ZeroSavingTip({ channel, hasPerks, onOpen }: { channel: Channel; hasPerks: boolean; onOpen: () => void }) {
  return (
    <div className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
      <p className="font-medium">你的點法已經是最省的了 👍</p>
      {hasPerks ? (
        <p className="mt-1">這次點的東西剛好用不到甜心卡或優惠券，直接照上面點就好。</p>
      ) : (
        <p className="mt-1">
          {channel === "instore"
            ? "只點 1～2 樣時，單點常常就是最划算的。有 2026 甜心卡或 App 優惠券的話，"
            : "歡樂送沒有甜心卡和 1+1。有歡樂送優惠券的話，"}
          在上方勾選甜心卡或加入優惠券後再算一次，可能還能再省。
          <button className="ml-1 whitespace-nowrap font-medium text-emerald-700 underline-offset-2 hover:underline" onClick={onOpen}>
            到設定 ↑
          </button>
        </p>
      )}
    </div>
  );
}

function SweetheartHint({ saving, onApply }: { saving: number; onApply: () => void }) {
  return (
    <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
      <p className="font-medium">如果有 2026 甜心卡，這單還能再省 NT$ {saving}</p>
      <p className="mt-1 text-xs text-amber-800">甜心卡要另外購買（買 A 送 B）。沒有卡的話，照下面點就是最省的。</p>
      <button
        className="mt-2 rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-zinc-900 hover:bg-amber-400"
        onClick={onApply}
      >
        我有甜心卡，幫我重算
      </button>
    </div>
  );
}

function QuickResultView({ result, onFull, tip }: { result: QuickResult; onFull: () => void; tip: ReactNode }) {
  const { all, singles } = result;
  if (all.status !== "optimal") return <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{all.message}</div>;
  const saving = singles?.status === "optimal" ? singles.total - all.total : undefined;
  return (
    <div className="space-y-3">
      {all.message && <TimeoutNote text={all.message} />}
      <div className="flex items-end justify-between palette-light rounded-2xl bg-zinc-900 p-4 text-white">
        <div>
          <div className="text-xs text-zinc-300">最划算的點法</div>
          <div className="text-3xl font-bold tabular-nums">NT$ {all.total}</div>
        </div>
        <div className="text-right text-sm">
          {saving === undefined ? (
            <span className="text-zinc-400">比較中…</span>
          ) : saving > 0 ? (
            <>
              <div className="font-semibold text-amber-300">省 NT$ {saving}</div>
              <div className="text-xs text-zinc-400">全部單點 {singles!.total}</div>
            </>
          ) : (
            <span className="text-zinc-300">和全部單點同價</span>
          )}
        </div>
      </div>
      {tip}
      <OrderDetail plan={all} itemName={itemName} />
      <button className="w-full text-center text-xs text-amber-700 hover:underline" onClick={onFull}>
        想比較只用套餐、全部單點的差別？切到完整模式 →
      </button>
    </div>
  );
}

function BudgetFailView({ fail, onRaise }: { fail: BudgetFail; onRaise: (limit: number) => void }) {
  const want = [fail.needMain && "主餐", fail.needDrink && "飲料"].filter(Boolean).join("＋");
  const tips = [
    fail.people > 1 && "減少人數",
    fail.needDrink && "取消「每人一定要有一杯飲料」",
    fail.needMain && "取消「每人一定要有一份主餐」",
    fail.exclude.length > 0 && `少排除一些品項（目前排除 ${fail.exclude.length} 項）`,
  ].filter(Boolean);
  return (
    <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
      {fail.need !== undefined ? (
        <>
          <p className="font-medium">
            {fail.limit} 元不夠配出 {fail.people} 人份的{want}，最少要 {fail.need} 元。
          </p>
          <button
            className="mt-3 rounded-full bg-amber-400 px-4 py-1.5 font-semibold text-black hover:bg-amber-300"
            onClick={() => onRaise(fail.need!)}
          >
            改用 {fail.need} 元算算看
          </button>
          {tips.length > 0 && <p className="mt-3">或是：{tips.join("、")}。</p>}
        </>
      ) : (
        <>
          <p className="font-medium">排除的品項太多，找不到可以配的{want || "餐點"}。</p>
          <p className="mt-1">試試少勾幾個「不想吃的」{fail.people > 1 ? "，或減少人數" : ""}。</p>
        </>
      )}
    </div>
  );
}

function BudgetResultView({ plan, limit, channel }: { plan: Plan; limit: number; channel: Channel }) {
  if (plan.status !== "optimal") return <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{plan.message}</div>;
  // 拿到的全部品項（分配到的 + 多出來的）
  const got = new Map<string, number>();
  for (const a of plan.allocations) for (const i of a.items) got.set(i.itemId, (got.get(i.itemId) ?? 0) + i.qty);
  for (const i of plan.surplus) got.set(i.itemId, (got.get(i.itemId) ?? 0) + i.qty);
  const values = itemValues(channel);
  const order = itemOrder(channel);
  const list = [...got].sort(([a], [b]) => (order.get(a) ?? 1e9) - (order.get(b) ?? 1e9));
  const value = Math.round(list.reduce((s, [id, q]) => s + (values[id] ?? 0) * q, 0));
  // 外送費不算拿到的東西，比較時從花費扣掉
  const fees = plan.orders.reduce((s, o) => s + o.fee, 0);
  const saving = value - (plan.total - fees);
  return (
    <div className="space-y-3">
      {plan.message && <TimeoutNote text={plan.message} />}
      <div className="palette-light rounded-2xl bg-zinc-900 p-4 text-white">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs text-zinc-300">要花</div>
            <div className="text-3xl font-bold tabular-nums">NT$ {plan.total}</div>
            <div className="text-xs text-zinc-400">
              預算 {limit}
              {limit - plan.total > 0 ? `，還剩 ${limit - plan.total}` : ""}
            </div>
          </div>
          <div className="text-right text-sm">
            <div className="text-xs text-zinc-300">這些東西單點要</div>
            <div className="font-semibold tabular-nums">NT$ {value}</div>
            {saving > 0 && <div className="text-xs font-semibold text-amber-300">等於省 NT$ {saving}</div>}
          </div>
        </div>
        <p className="mt-3 border-t border-zinc-700 pt-2 text-sm text-zinc-200">
          拿到：
          {list
            .map(([id, q]) => {
              const name = itemName.get(id) ?? id;
              return name.endsWith("（塊）") ? `${name.replace("（塊）", "")} ${q} 塊` : `${name}${q > 1 ? ` ×${q}` : ""}`;
            })
            .join("、")}
        </p>
      </div>
      <OrderDetail plan={plan} itemName={itemName} showSurplus={false} />
    </div>
  );
}

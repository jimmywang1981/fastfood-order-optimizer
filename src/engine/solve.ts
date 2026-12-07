import highsLoader from "highs";
import type {
  Allocation,
  ItemQty,
  Menu,
  Offer,
  OrderLine,
  OrderRequest,
  Plan,
  PlannedOrder,
} from "./types";

/**
 * 把點餐問題建成整數線性規劃（ILP）並求解。
 *
 * 變數：
 *   n_o_k       第 k 張單買幾份 offer o
 *   s_o_t_j_k   第 k 張單的 offer o，欄位 t 選了幾份選項 j（加總 = n_o_k）
 *   u_k         第 k 張單是否存在（外送費、低消用）
 *   a_i_d       品項 i 分給需求 d 幾份（需求屬於某個人）
 *
 * 目標：總金額最低；同價時偏好品項數較少、多餘較少的點法。
 */

type HighsInstance = Awaited<ReturnType<typeof highsLoader>>;
let highsPromise: Promise<HighsInstance> | null = null;

export function loadSolver(options?: Parameters<typeof highsLoader>[0]) {
  if (!highsPromise) highsPromise = highsLoader(options);
  return highsPromise;
}

/** 同價時的平手判斷權重：遠小於 1 元，不會影響最低價 */
const EPS_LINE = 0.001;
const EPS_ORDER = 0.01;

interface DemandRef {
  personIdx: number;
  qty: number;
  acceptable: Set<string>;
}

/** 計算升級替代的遞移閉包：item → 它可以替代的所有品項（含自己） */
function substitutionClosure(menu: Menu): Map<string, Set<string>> {
  const direct = new Map<string, string[]>();
  for (const it of menu.items) direct.set(it.id, it.satisfies ?? []);
  const closure = new Map<string, Set<string>>();
  for (const it of menu.items) {
    const seen = new Set<string>([it.id]);
    const stack = [...(direct.get(it.id) ?? [])];
    while (stack.length) {
      const x = stack.pop()!;
      if (seen.has(x)) continue;
      seen.add(x);
      stack.push(...(direct.get(x) ?? []));
    }
    closure.set(it.id, seen);
  }
  return closure;
}

const groupsOf = (o: Offer): string[] => (o.group === undefined ? [] : Array.isArray(o.group) ? o.group : [o.group]);

function availableOffers(menu: Menu, req: OrderRequest): Offer[] {
  return menu.offers.filter((o) => {
    if (o.unavailable) return false;
    if (req.allowedKinds && !req.allowedKinds.includes(o.kind ?? "single")) return false;
    if (req.excludeTags && o.tags?.some((t) => req.excludeTags!.includes(t))) return false;
    if (o.price[req.channel] === undefined) return false;
    if (o.periods && !o.periods.includes(req.period)) return false;
    if (o.requiresOwnership && !(req.ownedOffers?.[o.id] ?? 0)) return false;
    for (const id of groupsOf(o)) {
      const g = menu.groups?.find((x) => x.id === id);
      if (g?.requiresOwnership && !((req.ownedGroups?.[g.id] ?? 0) > 0)) return false;
    }
    return true;
  });
}

/** 組 LP 運算式，長運算式分行以符合 LP 檔格式 */
function expr(terms: [number, string][]): string {
  const parts = terms
    .filter(([c]) => c !== 0)
    .map(([c, v], i) => {
      const sign = c < 0 ? "-" : i === 0 ? "" : "+";
      const abs = Math.abs(c);
      return `${sign} ${abs === 1 ? "" : abs + " "}${v}`;
    });
  const lines: string[] = [];
  for (let i = 0; i < parts.length; i += 8) lines.push(parts.slice(i, i + 8).join(" "));
  return lines.join("\n   ");
}

export async function solveOrder(menu: Menu, req: OrderRequest): Promise<Plan> {
  const empty = (status: Plan["status"], message: string): Plan => ({
    status,
    message,
    orders: [],
    total: 0,
    allocations: [],
    surplus: [],
  });

  const offers = availableOffers(menu, req);
  const K = req.allowSplit ? Math.max(1, req.maxOrders ?? 3) : 1;
  const chRule = menu.channels[req.channel];
  const closure = req.exactItems
    ? new Map(menu.items.map((i) => [i.id, new Set([i.id])]))
    : substitutionClosure(menu);
  const itemName = new Map(menu.items.map((i) => [i.id, i.name]));

  const demands: DemandRef[] = [];
  req.people.forEach((p, personIdx) => {
    for (const w of p.wants) {
      if (w.qty <= 0) continue;
      const acceptable = new Set<string>();
      for (const [itemId, canReplace] of closure) {
        if (w.acceptable.some((a) => canReplace.has(a))) acceptable.add(itemId);
      }
      demands.push({ personIdx, qty: w.qty, acceptable });
    }
  });
  if (demands.length === 0) return empty("infeasible", "還沒有選任何餐點");

  const objective: [number, string][] = [];
  const constraints: string[] = [];
  const bounds: string[] = [];
  const generals: string[] = [];
  const binaries: string[] = [];
  let rowId = 0;
  let usesDummy = false;
  const addRow = (terms: [number, string][], op: string, rhs: number) => {
    if (terms.length === 0) {
      if ((op === ">=" && rhs > 0) || (op === "=" && rhs !== 0)) {
        usesDummy = true;
        constraints.push(`r${rowId++}: x_dummy ${op} ${rhs}`);
      }
      return;
    }
    constraints.push(`r${rowId++}: ${expr(terms)} ${op} ${rhs}`);
  };

  // 每個品項的供給量（以變數項表示）
  const supply = new Map<string, [number, string][]>();
  const addSupply = (itemId: string, coef: number, v: string) => {
    if (!supply.has(itemId)) supply.set(itemId, []);
    supply.get(itemId)!.push([coef, v]);
  };

  for (let k = 0; k < K; k++) {
    const u = `u_${k}`;
    binaries.push(u);
    // 同價時偏好較少張單
    objective.push([chRule.feePerOrder + EPS_ORDER, u]);
    if (k > 0) addRow([[1, `u_${k - 1}`], [-1, u]], ">=", 0); // 打破對稱

    const subtotal: [number, string][] = [];
    /** 每個 offer 自己貢獻的金額項（算消費門檻時要排除自己） */
    const ownSpend = new Map<number, Set<string>>();
    /** 不計入消費門檻的金額項 */
    const notCounted = new Set<string>();
    const groupTerms = new Map<string, [number, string][]>();

    offers.forEach((o, oi) => {
      const n = `n_${oi}_${k}`;
      const price = o.price[req.channel]!;
      generals.push(n);
      objective.push([price + EPS_LINE, n]);
      subtotal.push([price, n]);
      const mine = new Set<string>([n]);
      ownSpend.set(oi, mine);
      if (o.notCountedForMinSpend) notCounted.add(n);
      const bigM = o.maxPerOrder ?? 50;
      bounds.push(`0 <= ${n} <= ${bigM}`);
      addRow([[1, n], [-bigM, u]], "<=", 0);
      for (const g of groupsOf(o)) {
        if (!groupTerms.has(g)) groupTerms.set(g, []);
        groupTerms.get(g)!.push([1, n]);
      }
      for (const it of o.items) addSupply(it.itemId, it.qty, n);

      (o.slots ?? []).forEach((slot, ti) => {
        const choiceTerms: [number, string][] = [[1, n]];
        slot.options.forEach((opt, j) => {
          const s = `s_${oi}_${ti}_${j}_${k}`;
          generals.push(s);
          choiceTerms.push([-1, s]);
          if (opt.extra) {
            objective.push([opt.extra, s]);
            subtotal.push([opt.extra, s]);
            mine.add(s);
            if (o.notCountedForMinSpend) notCounted.add(s);
          }
          if (slot.maxPerOptionPerOrder !== undefined) bounds.push(`0 <= ${s} <= ${slot.maxPerOptionPerOrder}`);
          for (const it of opt.items) addSupply(it.itemId, it.qty, s);
        });
        addRow(choiceTerms, "=", 0);
      });
    });

    // 附屬優惠：加購份數 ≤ 上限 × 主商品份數（同一張單）
    for (const rule of menu.addonRules ?? []) {
      const terms: [number, string][] = [];
      offers.forEach((o, oi) => {
        if (o.tags?.includes(rule.addonTag)) terms.push([1, `n_${oi}_${k}`]);
        if (o.tags?.includes(rule.parentTag)) terms.push([-rule.maxPerParent, `n_${oi}_${k}`]);
      });
      if (terms.some(([c]) => c > 0)) addRow(terms, "<=", 0);
    }

    for (const g of menu.groups ?? []) {
      const terms = groupTerms.get(g.id);
      if (terms && g.maxPerOrder !== undefined) addRow(terms, "<=", g.maxPerOrder);
    }

    // 互斥群組：同一張單只能用其中一邊
    const groupUsed = (id: string) => {
      const terms = groupTerms.get(id);
      if (!terms) return null;
      const y = `y_${id}_${k}`;
      if (!binaries.includes(y)) {
        binaries.push(y);
        addRow([...terms, [-50, y]], "<=", 0);
      }
      return y;
    };
    for (const g of menu.groups ?? []) {
      for (const other of g.excludes ?? []) {
        const a = groupUsed(g.id);
        const b = groupUsed(other);
        if (a && b) addRow([[1, a], [1, b]], "<=", 1);
      }
    }

    // 消費門檻：同單其他品項金額 ≥ 門檻 × 使用份數
    offers.forEach((o, oi) => {
      if (!o.minSpend) return;
      const mine = ownSpend.get(oi)!;
      const counted = subtotal.filter(([, v]) => !mine.has(v) && !notCounted.has(v));
      addRow([...counted, [-o.minSpend, `n_${oi}_${k}`]], ">=", 0);
    });
    // 有開單就必須至少點一樣東西
    addRow([[1, u], ...offers.map((_, oi) => [-1, `n_${oi}_${k}`] as [number, string])], "<=", 0);
    if (chRule.minOrder > 0) addRow([...subtotal, [-chRule.minOrder, u]], ">=", 0);
  }

  // 持有張數 / 總量上限
  offers.forEach((o, oi) => {
    const cap = Math.min(
      o.maxTotal ?? Infinity,
      o.requiresOwnership ? (req.ownedOffers?.[o.id] ?? 0) : Infinity,
    );
    if (Number.isFinite(cap)) {
      addRow(
        Array.from({ length: K }, (_, k) => [1, `n_${oi}_${k}`] as [number, string]),
        "<=",
        cap,
      );
    }
  });

  // 群組總量上限（例如同一張 App 優惠券只有 1 張）
  for (const g of menu.groups ?? []) {
    if (g.maxTotal === undefined) continue;
    const terms: [number, string][] = [];
    offers.forEach((o, oi) => {
      if (groupsOf(o).includes(g.id)) for (let k = 0; k < K; k++) terms.push([1, `n_${oi}_${k}`]);
    });
    if (terms.length) addRow(terms, "<=", g.maxTotal);
  }

  // 分配：每個需求要被滿足，分出去的不能超過供給
  const allocVars = new Map<string, [number, string][]>();
  demands.forEach((d, di) => {
    const terms: [number, string][] = [];
    for (const itemId of d.acceptable) {
      if (!supply.has(itemId)) continue;
      const a = `a_${menu.items.findIndex((i) => i.id === itemId)}_${di}`;
      generals.push(a);
      terms.push([1, a]);
      if (!allocVars.has(itemId)) allocVars.set(itemId, []);
      allocVars.get(itemId)!.push([1, a]);
    }
    addRow(terms, ">=", d.qty);
  });
  for (const [itemId, sup] of supply) {
    const alloc = allocVars.get(itemId) ?? [];
    if (alloc.length) addRow([...alloc, ...sup.map(([c, v]) => [-c, v] as [number, string])], "<=", 0);
  }

  const lp = [
    "Minimize",
    ` obj: ${expr(objective)}`,
    "Subject To",
    ...constraints.map((c) => ` ${c}`),
    "Bounds",
    ...bounds.map((b) => ` ${b}`),
    ...(usesDummy ? [" x_dummy = 0"] : []),
    "General",
    ` ${generals.join(" ")}`,
    "Binary",
    ` ${binaries.join(" ")}`,
    "End",
  ].join("\n");

  const highs = await loadSolver();
  let sol;
  try {
    sol = highs.solve(lp, { time_limit: 10 });
  } catch (e) {
    return empty("error", `求解失敗：${(e as Error).message}`);
  }
  if (sol.Status !== "Optimal") {
    return empty("infeasible", "目前的菜單與限制下，無法滿足所有人的需求");
  }
  const val = (name: string) => Math.round(sol.Columns[name]?.Primal ?? 0);

  // 整理訂單
  const orders: PlannedOrder[] = [];
  for (let k = 0; k < K; k++) {
    if (!val(`u_${k}`)) continue;
    const lines: OrderLine[] = [];
    offers.forEach((o, oi) => {
      const qty = val(`n_${oi}_${k}`);
      if (!qty) return;
      const choices: OrderLine["choices"] = [];
      // 每個欄位展開成 qty 份，用來逐份組合
      const perSlot: { slot: string; label: string; extra: number }[][] = [];
      (o.slots ?? []).forEach((slot, ti) => {
        const expanded: { slot: string; label: string; extra: number }[] = [];
        slot.options.forEach((opt, j) => {
          const q = val(`s_${oi}_${ti}_${j}_${k}`);
          if (!q) return;
          const label =
            opt.items
              .map((it) => `${itemName.get(it.itemId) ?? it.itemId}${it.qty > 1 ? ` ×${it.qty}` : ""}`)
              .join(" + ") || "不需要";
          choices.push({ slot: slot.name, label, qty: q, extra: opt.extra });
          for (let r = 0; r < q; r++) expanded.push({ slot: slot.name, label, extra: opt.extra });
        });
        perSlot.push(expanded);
      });
      const units: OrderLine["units"] = [];
      for (let u = 0; u < qty; u++) {
        const unitChoices = perSlot.map((list) => list[u]).filter(Boolean);
        const key = JSON.stringify(unitChoices);
        const same = units.find((x) => JSON.stringify(x.choices) === key);
        if (same) same.qty++;
        else units.push({ qty: 1, choices: unitChoices });
      }
      lines.push({
        offerId: o.id,
        name: o.name,
        kind: o.kind ?? "single",
        qty,
        unitPrice: o.price[req.channel]!,
        choices,
        units,
      });
    });
    const subtotal = lines.reduce(
      (s, l) => s + l.qty * l.unitPrice + l.choices.reduce((c, ch) => c + ch.qty * ch.extra, 0),
      0,
    );
    orders.push({ lines, subtotal, fee: chRule.feePerOrder, total: subtotal + chRule.feePerOrder });
  }

  // 整理每人分配與剩餘
  const supplyQty = new Map<string, number>();
  for (const [itemId, terms] of supply) {
    supplyQty.set(itemId, terms.reduce((s, [c, v]) => s + c * val(v), 0));
  }
  const allocations: Allocation[] = req.people.map((p) => ({
    personId: p.id,
    personName: p.name,
    items: [],
  }));
  demands.forEach((d, di) => {
    for (const itemId of d.acceptable) {
      const q = val(`a_${menu.items.findIndex((i) => i.id === itemId)}_${di}`);
      if (!q) continue;
      const items = allocations[d.personIdx].items;
      const existing = items.find((x) => x.itemId === itemId);
      if (existing) existing.qty += q;
      else items.push({ itemId, qty: q });
      supplyQty.set(itemId, (supplyQty.get(itemId) ?? 0) - q);
    }
  });
  const surplus: ItemQty[] = [...supplyQty]
    .filter(([, q]) => q > 0)
    .map(([itemId, qty]) => ({ itemId, qty }));

  return {
    status: "optimal",
    orders,
    total: orders.reduce((s, o) => s + o.total, 0),
    allocations,
    surplus,
  };
}

/** 對照組：每個人各自點自己的（不共享、各自結帳），用來顯示「省了多少」 */
export async function solveIndividually(menu: Menu, req: OrderRequest): Promise<number | null> {
  let total = 0;
  for (const p of req.people) {
    const plan = await solveOrder(menu, { ...req, people: [p], allowSplit: false });
    if (plan.status !== "optimal") return null;
    total += plan.total;
  }
  return total;
}

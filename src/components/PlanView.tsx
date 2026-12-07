import type { Plan } from "@/engine/types";

export function PlanView({
  plan,
  individual,
  itemName,
}: {
  plan: Plan;
  individual: number | null;
  itemName: Map<string, string>;
}) {
  if (plan.status !== "optimal") {
    return <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{plan.message}</div>;
  }
  const saved = individual !== null ? individual - plan.total : 0;
  const label = (id: string, qty: number) => `${itemName.get(id) ?? id}${qty > 1 ? ` ×${qty}` : ""}`;

  return (
    <div className="space-y-3">
      <section className="rounded-2xl bg-zinc-900 p-5 text-white">
        <div className="text-sm text-zinc-300">最划算的點法</div>
        <div className="mt-1 text-4xl font-bold tabular-nums">NT$ {plan.total}</div>
        {individual !== null && (
          <div className="mt-2 text-sm">
            {saved > 0 ? (
              <span className="text-amber-300">
                比每個人各自點（NT$ {individual}）省 <b>NT$ {saved}</b>
              </span>
            ) : (
              <span className="text-zinc-300">各自點就是最划算的（NT$ {individual}）</span>
            )}
          </div>
        )}
      </section>

      {plan.orders.map((o, i) => (
        <section key={i} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
          <h3 className="mb-2 font-semibold">{plan.orders.length > 1 ? `第 ${i + 1} 張單` : "這樣點"}</h3>
          <ul className="space-y-2">
            {o.lines.map((l) => (
              <li key={l.offerId} className="text-sm">
                <div className="flex justify-between gap-3">
                  <span className="font-medium text-zinc-900">
                    {l.name} <span className="text-zinc-500">×{l.qty}</span>
                  </span>
                  <span className="tabular-nums text-zinc-700">{l.unitPrice * l.qty}</span>
                </div>
                {l.choices.length > 0 && (
                  <ul className="mt-0.5 space-y-0.5 pl-3 text-xs text-zinc-500">
                    {l.choices
                      .filter((c) => !(c.slot === "加價購" && c.label === "不需要"))
                      .map((c, j) => (
                        <li key={j} className="flex justify-between gap-3">
                          <span>
                            {c.slot}：{c.label}
                            {l.qty > 1 || c.qty > 1 ? ` ×${c.qty}` : ""}
                          </span>
                          {c.extra > 0 && <span className="tabular-nums">+{c.extra * c.qty}</span>}
                        </li>
                      ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-zinc-100 pt-2 text-sm font-semibold">
            <span>小計</span>
            <span className="tabular-nums">NT$ {o.total}</span>
          </div>
        </section>
      ))}

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
        <h3 className="mb-2 font-semibold">拿到餐後這樣分</h3>
        <ul className="space-y-1.5 text-sm">
          {plan.allocations.map((a) => (
            <li key={a.personId}>
              <span className="font-medium">{a.personName}</span>
              <span className="text-zinc-600">：{a.items.map((i) => label(i.itemId, i.qty)).join("、")}</span>
            </li>
          ))}
        </ul>
        {plan.surplus.length > 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
            多出來的（附在套餐或分享盒裡，大家分著吃）：
            {plan.surplus.map((i) => label(i.itemId, i.qty)).join("、")}
          </p>
        )}
      </section>
    </div>
  );
}

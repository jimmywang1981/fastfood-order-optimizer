"use client";

import { useState } from "react";
import { instoreMenu as menu, itemCategories } from "@/data/menu-instore";

const itemName = new Map(menu.items.map((i) => [i.id, i.name]));

export function ItemPicker({
  title,
  selected,
  onPick,
  onClose,
  available,
}: {
  /** 目前通路買得到的品項；未指定 = 全部 */
  available?: Set<string>;
  title: string;
  selected: Map<string, number>;
  onPick: (itemId: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim();

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-white sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-100 p-4">
          <h2 className="flex-1 text-base font-semibold">{title}</h2>
          <button className="rounded-full bg-amber-400 px-4 py-1.5 text-sm font-semibold" onClick={onClose}>
            完成
          </button>
        </div>
        <div className="px-4 pt-3">
          <input
            autoFocus
            placeholder="搜尋，例如：大麥克、可樂、雞塊"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="overflow-y-auto p-4 pt-2">
          {itemCategories.map((cat) => {
            const ids = cat.ids.filter((id) => (!available || available.has(id)) && (!q || (itemName.get(id) ?? "").includes(q)));
            if (!ids.length) return null;
            return (
              <div key={cat.name} className="mt-3">
                <h3 className="mb-1.5 text-xs font-medium text-zinc-500">{cat.name}</h3>
                <div className="flex flex-wrap gap-2">
                  {ids.map((id) => {
                    const qty = selected.get(id);
                    return (
                      <button
                        key={id}
                        onClick={() => onPick(id)}
                        className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                          qty ? "bg-amber-100 text-amber-900 ring-amber-300" : "bg-white text-zinc-700 ring-zinc-200 hover:ring-amber-300"
                        }`}
                      >
                        {itemName.get(id)}
                        {qty ? <span className="ml-1 font-semibold">×{qty}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <p className="mt-4 text-xs text-zinc-400">雞塊、雞腿、雞翅以「塊」計算，點一下加 6 塊雞塊或 2 塊雞腿，可在外面調整數量。</p>
        </div>
      </div>
    </div>
  );
}

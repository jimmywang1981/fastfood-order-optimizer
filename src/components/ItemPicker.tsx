"use client";

import { useRef, useState } from "react";
import { deliveryMenu } from "@/data/menu-delivery";
import { instoreMenu as menu, itemCategories } from "@/data/menu-instore";
import type { Channel, Menu } from "@/engine/types";

const itemName = new Map(menu.items.map((i) => [i.id, i.name]));

/** 剛選取時的預設數量：以「塊」計的品項用最常見的份量，其他都是 1 */
export function defaultQty(itemId: string): number {
  if (itemId === "nugget") return 6;
  if (itemId === "wing" || itemId.startsWith("crispy")) return 2;
  return 1;
}

/** 品項在挑選選單裡的順序（類別順序，類別內依單點價由貴到便宜），清單也照這個排 */
export function itemOrder(channel: Channel): Map<string, number> {
  const order = new Map<string, number>();
  for (const cat of itemCategories) for (const id of sortByPrice(cat.ids, channel)) order.set(id, order.size);
  return order;
}

/**
 * 每個品項的單點單價（只含這一種品項的單點；雞塊等以「塊」計的取每塊最低價）。
 * 選單依此由貴到便宜排序，沒有單點的排最後。
 */
function unitPrices(m: Menu, channel: Channel): Map<string, number> {
  const map = new Map<string, number>();
  for (const o of m.offers) {
    const p = o.price[channel];
    if ((o.kind ?? "single") !== "single" || o.unavailable || p === undefined) continue;
    if (o.items.length !== 1 || o.slots?.length) continue;
    const { itemId, qty } = o.items[0];
    const unit = p / qty;
    if (!map.has(itemId) || unit < map.get(itemId)!) map.set(itemId, unit);
  }
  return map;
}
const pricesByChannel: Record<Channel, Map<string, number>> = {
  instore: unitPrices(menu, "instore"),
  delivery: unitPrices(deliveryMenu, "delivery"),
};
function sortByPrice(ids: string[], channel: Channel): string[] {
  const price = (id: string) => pricesByChannel[channel].get(id) ?? -1;
  return [...ids].sort((a, b) => price(b) - price(a));
}

/**
 * 品項挑選視窗。
 * 有 onRemove 時是「選取模式」：點一下選、再點一下取消，不顯示數量（數量在外面調）。
 * 沒有 onRemove 時每點一下就加一份，並顯示目前數量。
 */
export function ItemPicker({
  title,
  selected,
  onPick,
  onRemove,
  onClose,
  available,
  channel = "instore",
}: {
  /** 依哪個通路的單點價排序 */
  channel?: Channel;
  /** 目前通路買得到的品項；未指定 = 全部 */
  available?: Set<string>;
  title: string;
  selected: Map<string, number>;
  onPick: (itemId: string) => void;
  onRemove?: (itemId: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const q = query.trim();
  const toggle = !!onRemove;

  const pick = (id: string) => {
    if (toggle && selected.has(id)) {
      onRemove(id);
      return;
    }
    onPick(id);
    // 搜尋選到後清空，方便接著找下一個
    if (toggle && q) {
      setQuery("");
      inputRef.current?.focus();
    }
  };

  const order = itemOrder(channel);
  const picked = [...selected.keys()].sort((a, b) => (order.get(a) ?? 1e9) - (order.get(b) ?? 1e9));

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-white sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-zinc-100 p-4">
          <h2 className="flex-1 text-base font-semibold">{title}</h2>
          {toggle && <span className="text-sm text-zinc-500">已選 {selected.size} 項</span>}
          <button className="rounded-full bg-amber-400 px-4 py-1.5 text-sm font-semibold" onClick={onClose}>
            完成
          </button>
        </div>
        {toggle && picked.length > 0 && (
          <div className="flex max-h-24 shrink-0 flex-wrap gap-1.5 overflow-y-auto border-b border-zinc-100 px-4 py-2">
            {picked.map((id) => (
              <button
                key={id}
                aria-label={`取消 ${itemName.get(id)}`}
                onClick={() => onRemove(id)}
                className="flex items-center gap-1 rounded-full bg-amber-100 py-0.5 pl-2.5 pr-2 text-xs text-amber-900 hover:bg-amber-200"
              >
                {itemName.get(id)}
                <span aria-hidden className="text-amber-700">
                  ✕
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="shrink-0 px-4 pt-3">
          <input
            ref={inputRef}
            autoFocus
            placeholder="搜尋，例如：大麥克、可樂、雞塊"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="overflow-y-auto p-4 pt-2">
          {itemCategories.map((cat) => {
            const ids = sortByPrice(
              cat.ids.filter((id) => (!available || available.has(id)) && (!q || (itemName.get(id) ?? "").includes(q))),
              channel,
            );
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
                        aria-pressed={toggle ? !!qty : undefined}
                        onClick={() => pick(id)}
                        className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm ring-1 ${
                          qty ? "bg-amber-100 text-amber-900 ring-amber-300" : "bg-white text-zinc-700 ring-zinc-200 hover:ring-amber-300"
                        }`}
                      >
                        {itemName.get(id)}
                        {!toggle && qty ? <span className="font-semibold">×{qty}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <p className="mt-4 text-xs text-zinc-400">
            {toggle
              ? "先選要哪些，數量在清單裡調整。雞塊預設 6 塊，雞腿、雞翅預設 2 塊。"
              : "雞塊、雞腿、雞翅以「塊」計算，點一下加 6 塊雞塊或 2 塊雞腿。"}
          </p>
        </div>
      </div>
    </div>
  );
}

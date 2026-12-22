import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { ReactNode } from "react";
import { deliveryMenu } from "@/data/menu-delivery";
import { instoreMenu } from "@/data/menu-instore";
import type { Channel, Menu } from "@/engine/types";

export const metadata: Metadata = {
  title: "自己點餐的省錢規則｜速算堡",
  description: "依目前價格整理的速食點餐省錢規則：套餐、1+1、分享盒、甜心卡、外送怎麼點最划算（非官方整理）",
  openGraph: {
    title: "自己點餐的省錢規則｜速算堡",
    description: "套餐、1+1、分享盒、甜心卡、外送怎麼點最划算？依目前價格整理的省錢規則（非官方整理）",
    siteName: "速算堡",
    locale: "zh_TW",
    type: "article",
    url: "/tips",
    // 頁面自己設了 openGraph，不會再繼承根目錄的 opengraph-image.png，要明確指定
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "速算堡：麥當勞點餐省錢計算" }],
  },
};

// 頁面上的金額都由菜單資料計算，價格更新後會跟著變
const priceOf = (menu: Menu, channel: Channel) => (id: string) => {
  const p = menu.offers.find((o) => o.id === id)?.price[channel];
  if (p === undefined) throw new Error(`找不到價格：${id}`);
  return p;
};
const ip = priceOf(instoreMenu, "instore");
const dp = priceOf(deliveryMenu, "delivery");
const extraOf = (menu: Menu, offerId: string, slotId: string, itemId: string, qty = 1) =>
  menu.offers
    .find((o) => o.id === offerId)!
    .slots!.find((s) => s.id === slotId)!
    .options.find((x) => x.items.length === 1 && x.items[0].itemId === itemId && x.items[0].qty === qty)!.extra;

// ── 店內 ──
const abcMarkup = ip("bigmac_abc") - ip("bigmac");
const abcSave = ip("fries_m") + ip("coke_m") - abcMarkup;
const crispySide = extraOf(instoreMenu, "bigmac_abc", "side", "crispy_orig");
const deMarkup = ip("bigmac_de") - ip("bigmac");
const deNuggetSave = ip("fries_s") + ip("nugget6") + ip("coke_m") - deMarkup;
const deFlurrySave = ip("fries_s") + ip("oreo_flurry") + ip("coke_m") - deMarkup;
const addonNugget6 = extraOf(instoreMenu, "bigmac_abc", "addon", "nugget", 6);
const deVsAbcAddon = abcMarkup + addonNugget6 - deMarkup;
const addonRows: [string, number, number][] = [
  ["6 塊雞塊", addonNugget6, ip("nugget6")],
  ["4 塊雞塊", extraOf(instoreMenu, "bigmac_abc", "addon", "nugget", 4), ip("nugget4")],
  ["2 塊雞翅", extraOf(instoreMenu, "bigmac_abc", "addon", "wing", 2), ip("wing2")],
  ["麥脆雞腿", extraOf(instoreMenu, "bigmac_abc", "addon", "crispy_orig"), ip("crispy1_orig")],
  ["蘋果派", extraOf(instoreMenu, "bigmac_abc", "addon", "pie_apple"), ip("pie_apple")],
];
const bestSmallDrink = ip("hot_tea");
const onePlusOneRows: [string, number, number][] = (
  [
    ["吉事漢堡", "1p1_cheeseburger", "cheeseburger"],
    ["麥香雞", "1p1_mcchicken", "mcchicken"],
    ["4 塊雞塊", "1p1_nugget4", "nugget4"],
    ["2 塊雞翅", "1p1_wing2", "wing2"],
    ["小薯", "1p1_fries_s", "fries_s"],
    ["蘋果派", "1p1_pie_apple", "pie_apple"],
    ["大蛋捲冰淇淋", "1p1_cone_l", "cone_l"],
    ["6 塊雞塊", "1p1_nugget6", "nugget6"],
    ["麥脆雞腿", "1p1_crispy_orig", "crispy1_orig"],
    ["麥克雙牛堡", "1p1_mcdouble", "mcdouble"],
    ["OREO冰炫風", "1p1_oreo_flurry", "oreo_flurry"],
    ["麥香魚", "1p1_filet", "filet"],
  ] as const
).map(([name, offer, single]) => [name, ip(offer), ip(single) + bestSmallDrink - ip(offer)]);
const mcchickenWays = { onePlusOne: ip("1p1_mcchicken") + ip("fries_m"), abc: ip("mcchicken_abc") };
const boxSave = 2 * ip("nugget10") + ip("fries_l") - ip("box_nugget20");
const bogoSave = ip("coke_m");
const sweetB: [string, number][] = (
  [
    ["經典美式咖啡", "classic_americano_hot"],
    ["奶茶（熱）", "milk_tea_hot"],
    ["小薯", "fries_s"],
    ["中杯可樂／雪碧", "coke_m"],
    ["蛋捲冰淇淋", "cone"],
  ] as const
).map(([name, id]) => [name, ip(id)]);
const cupSave = ip("bigmac_abc") + ip("color_cup") - ip("bigmac_cup");
const hmSave = (main: string) => ip(main) + ip("fries_s") + ip("coke_s") - ip("hm_hamburger");
const hmSaves = [hmSave("hamburger"), hmSave("nugget4")];

// ── 外送 ──
const fee = deliveryMenu.channels.delivery.feePerOrder;
const dAbcSave = dp("d_fries_m") + dp("d_coke_m") - (dp("d_bigmac_abc") - dp("d_bigmac"));
const defMarkup = dp("d_bigmac_def") - dp("d_bigmac_abc");
const friesUp = dp("d_fries_l") - dp("d_fries_m");
const dBoxSave = 2 * dp("d_nugget10") + dp("d_fries_l") + 2 * dp("d_coke_m") - dp("d_box_nugget20");
const dPieSave = 2 * dp("d_pie_blueberry") - dp("d_pie_blueberry_x2");
const dOreoSave = 2 * dp("d_oreo_flurry") - dp("d_oreo_flurry_x2");

const nt = (n: number) => `${n} 元`;
const save = (n: number) => (n > 0 ? `省 ${n} 元` : n === 0 ? "一樣價" : `貴 ${-n} 元`);

function Rule({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
      <h3 className="font-semibold text-zinc-900">
        <span className="mr-2 text-amber-600">{n}.</span>
        {title}
      </h3>
      <div className="mt-2 space-y-1.5 text-sm leading-relaxed text-zinc-700">{children}</div>
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="mt-1 w-full text-left text-sm">
      <thead>
        <tr className="border-b border-zinc-200 text-xs text-zinc-500">
          {head.map((h) => (
            <th key={h} className="py-1 pr-2 font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-zinc-100 last:border-0">
            {r.map((c, j) => (
              <td key={j} className="py-1 pr-2">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function TipsPage() {
  return (
    <main className="min-h-screen bg-zinc-50">
      <div className="mx-auto w-full max-w-xl px-4 pb-16 pt-6">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-sm text-amber-700 hover:underline">
            ← 回到計算
          </Link>
          <ThemeToggle />
        </div>
        <h1 className="mt-3 text-2xl font-bold text-zinc-900">自己點餐的省錢規則</h1>
        <p className="mt-1 text-sm text-zinc-500">
          依目前價格整理（資料更新：{instoreMenu.updatedAt}）。「省」都是跟分開單點相比。非官方整理，價格以官方 App 為準。
        </p>

        <div className="mt-4 palette-light rounded-2xl bg-zinc-900 p-4 text-sm leading-relaxed text-white">
          <div className="font-semibold text-amber-300">一句話版本</div>
          <p className="mt-1">
            <b>店內</b>：主餐＋薯條＋飲料點 ABC 餐；要雞塊點 DE 餐；一樣東西＋小杯飲料找 1+1；人多點分享盒加飲料買一送一。
          </p>
          <p className="mt-1">
            <b>外送</b>：合成一張單，套餐點 ABC 餐就好，人多點分享餐。
          </p>
        </div>

        <h2 className="mt-8 text-lg font-bold text-zinc-900">店內／手機點餐</h2>
        <div className="mt-3 space-y-3">
          <Rule n={1} title="漢堡＋中薯＋中杯飲料，點 ABC 餐">
            <p>
              ABC 餐＝單點 +{abcMarkup}，內含中薯（{ip("fries_m")}）＋中杯飲料（{ip("coke_m")}），固定{save(abcSave)}。
            </p>
            <p>只要「主餐＋飲料」或「主餐＋薯條」時，不要點套餐，分開買比較便宜。</p>
            <p>
              換飲料、換配餐的加價大多等於單點價差，照想要的選就好。例外：配餐換麥脆雞腿只要 +{crispySide}（單點{" "}
              {ip("crispy1_orig")}），很划算。
            </p>
          </Rule>

          <Rule n={2} title="想吃雞塊，DE 餐最划算">
            <p>
              DE 餐＝單點 +{deMarkup}，內含小薯＋6 塊雞塊＋飲料，{save(deNuggetSave)}；配餐選冰炫風也{save(deFlurrySave)}。
            </p>
            <p>
              比「ABC 餐＋加價購 6 塊雞塊」便宜 {deVsAbcAddon} 元，代價是薯條從中薯變小薯。
            </p>
          </Rule>

          <Rule n={3} title="套餐加價購只有雞塊、雞翅有折扣">
            <Table
              head={["加價購", "加價", "單點", ""]}
              rows={addonRows.map(([name, add, single]) => [name, `+${add}`, single, save(single - add)])}
            />
          </Rule>

          <Rule n={4} title="一樣東西＋小杯飲料，看 1+1 星級點">
            <p>
              小杯飲料選熱紅茶（{bestSmallDrink}）最值；下表的「省」以熱紅茶計算，選小杯可樂（{ip("coke_s")}）會少省{" "}
              {bestSmallDrink - ip("coke_s")} 元。
            </p>
            <Table
              head={["1+1", "價格", "比單點＋熱紅茶"]}
              rows={onePlusOneRows.map(([name, price, s]) => [name, price, save(s)])}
            />
            <p>
              麥香雞、麥香魚這類在 1+1 名單裡的主餐，「1+1＋單點中薯」可能比 ABC 餐便宜（例：麥香雞 {mcchickenWays.onePlusOne}{" "}
              vs ABC 餐 {mcchickenWays.abc}），代價是飲料變小杯。
            </p>
          </Rule>

          <Rule n={5} title="人多又要雞塊：分享盒＋飲料買一送一">
            <p>
              20 塊雞塊分享盒（含大薯）{nt(ip("box_nugget20"))}，分開買要{" "}
              {nt(2 * ip("nugget10") + ip("fries_l"))}，{save(boxSave)}。
            </p>
            <p>
              每個分享盒可加購最多 2 組飲料買一送一：每組 2 杯同樣的中杯飲料付一杯的錢，一組可樂再省 {bogoSave} 元。
            </p>
          </Rule>

          <Rule n={6} title="有甜心卡：買本來就要的 A，送最貴的 B">
            <p>A 區照單點價算，所以要單點，不要包在套餐裡。B 區的單點價值：</p>
            <Table head={["送", "單點價"]} rows={sweetB.map(([name, p]) => [name, p])} />
            <p>同一組 A＋B 每張單限用一次；不同組合可以同單多組，也可以和 App 優惠券同單（但金額不計入滿額券的門檻）。</p>
          </Rule>

          <Rule n={7} title="其他">
            <p>
              想要變色杯就點變色杯特餐，比 ABC 餐＋單買杯子（{ip("color_cup")}）{save(cupSave)}。
            </p>
            <p>
              Happy Meal（不含讀本 {ip("hm_hamburger")}）比分開買{save(hmSaves[0])}～{hmSaves[1]} 元。
            </p>
          </Rule>
        </div>

        <h2 className="mt-8 text-lg font-bold text-zinc-900">歡樂送外送</h2>
        <div className="mt-3 space-y-3">
          <Rule n={1} title="合成一張單">
            <p>每張單都要付外送服務費 {fee} 元（無最低消費，以結帳頁為準），拆單幾乎都不划算。</p>
          </Rule>
          <Rule n={2} title="ABC 餐照樣省">
            <p>外送單點比店內貴，但套餐一樣是單點 +70，{save(dAbcSave)}。</p>
          </Rule>
          <Rule n={3} title="DEF 餐沒有比較便宜">
            <p>
              DEF 餐＝ABC 餐 +{defMarkup}，剛好等於「中薯換大薯 +{friesUp}」加「單點 4 塊雞塊 {dp("d_nugget4")}」。6
              塊雞塊、麥脆雞腿的版本也等於分開買，點 DEF 只是方便。
            </p>
          </Rule>
          <Rule n={4} title="加價購沒有折扣">
            <p>外送加價購的價格等於外送單點價，加購或單點都一樣。</p>
          </Rule>
          <Rule n={5} title="分享餐最划算">
            <p>
              20 塊雞塊分享餐（含大薯和 2 杯飲料）{nt(dp("d_box_nugget20"))}，分開買約{" "}
              {nt(2 * dp("d_nugget10") + dp("d_fries_l") + 2 * dp("d_coke_m"))}，{save(dBoxSave)}。外送分享餐沒有飲料買一送一。
            </p>
          </Rule>
          <Rule n={6} title="外送獨家組合幾乎沒省">
            <p>
              藍莓派雙享組{save(dPieSave)}；OREO 冰炫風 2 入組{save(dOreoSave)}。
            </p>
          </Rule>
          <Rule n={7} title="沒有 1+1 和甜心卡">
            <p>App 優惠券也要看是否標明歡樂送可用。</p>
          </Rule>
        </div>

        <p className="mt-8 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          這些規則各自成立，但人多、品項多時，最省的組合常常不容易一眼看出來。
          <Link href="/" className="ml-1 font-medium underline">
            交給計算器算
          </Link>
          比較準。
        </p>
        <p className="mt-10 text-center text-xs text-zinc-400">本站使用不含 Cookie 的匿名統計（Umami），只記錄使用次數與功能，不收集個人資料、品項或金額。</p>
      </div>
    </main>
  );
}

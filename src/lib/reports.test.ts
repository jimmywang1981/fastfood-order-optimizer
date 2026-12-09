import { beforeEach, describe, expect, it } from "vitest";
import { CODE_RE, changelog } from "@/data/changelog";
import { addReport, fixedUnnotified, markNotified, newCode } from "./reports";

// node 環境沒有 localStorage，用記憶體版本代替
const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

describe("更新紀錄", () => {
  it("日期格式正確、新的在前", () => {
    for (const e of changelog) expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const dates = changelog.map((e) => e.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
  it("回報代碼格式正確", () => {
    for (const c of changelog.flatMap((e) => e.codes ?? [])) expect(c).toMatch(CODE_RE);
  });
});

describe("回報代碼", () => {
  beforeEach(() => store.clear());

  it("產生 4 碼、不含容易看錯的字", () => {
    for (let i = 0; i < 200; i++) expect(newCode()).toMatch(CODE_RE);
  });

  it("修好的回報只通知一次", () => {
    addReport("AB23", "價格或品項不對", "大麥克現在店內是 $80，不是 $78，請更新");
    addReport("CD45", "其他", "還沒修");
    const fixed = new Set(["AB23"]);
    const list = fixedUnnotified(fixed);
    expect(list.map((r) => r.code)).toEqual(["AB23"]);
    expect(list[0].snippet).toBe("大麥克現在店內是 $80，不是 $78，…");
    markNotified(["AB23"]);
    expect(fixedUnnotified(fixed)).toEqual([]);
  });
});

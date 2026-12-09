"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { sendFeedback } from "@/lib/feedback";

const TYPES = ["價格或品項不對", "算出來怪怪的", "少了優惠或套餐", "功能建議", "其他"];
const MAX = 1000;

/** 回報問題對話框；context 是目前的點餐內容（不含個人資料），使用者可以選擇不附上 */
export function FeedbackDialog({ context, onClose }: { context: string; onClose: () => void }) {
  const [type, setType] = useState(TYPES[0]);
  const [message, setMessage] = useState("");
  const [attach, setAttach] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || state === "sending") return;
    setState("sending");
    try {
      await sendFeedback(type, message.trim(), attach ? context : "");
      track("feedback_sent", { type });
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="回報問題"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-y-auto rounded-t-2xl bg-white sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-zinc-100 p-4">
          <h2 className="flex-1 text-base font-semibold">回報問題</h2>
          <button className="rounded-full px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100" onClick={onClose}>
            {state === "sent" ? "關閉" : "取消"}
          </button>
        </div>

        {state === "sent" ? (
          <div className="space-y-2 p-6 text-center">
            <div className="text-3xl" aria-hidden>
              🙏
            </div>
            <p className="font-semibold text-zinc-900">收到了，謝謝你！</p>
            <p className="text-sm text-zinc-500">會盡快查看修正。價格以官方 App 為準。</p>
          </div>
        ) : (
          <form className="space-y-4 p-4" onSubmit={submit}>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-zinc-700">哪一類？</legend>
              <div className="flex flex-wrap gap-2">
                {TYPES.map((t) => (
                  <button
                    type="button"
                    key={t}
                    aria-pressed={type === t}
                    onClick={() => setType(t)}
                    className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                      type === t
                        ? "bg-amber-100 text-amber-900 ring-amber-300"
                        : "bg-white text-zinc-700 ring-zinc-200 hover:ring-amber-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-zinc-700">說說看</span>
              <textarea
                required
                rows={4}
                maxLength={MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="例如：大麥克現在店內是 $80，不是 $78"
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-400 focus:outline-none"
              />
              <span className="mt-1 block text-xs text-zinc-400">請不要留下姓名、電話等個人資料。</span>
            </label>

            {context && (
              <div className="rounded-xl bg-zinc-50 p-3 text-sm">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-amber-500"
                    checked={attach}
                    onChange={(e) => setAttach(e.target.checked)}
                  />
                  <span className="text-zinc-700">附上目前的點餐內容，方便重現問題</span>
                </label>
                {attach && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-zinc-500">看看會附上什麼</summary>
                    <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-xs text-zinc-600">{context}</pre>
                  </details>
                )}
              </div>
            )}

            {state === "error" && (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">送出失敗，請檢查網路後再試一次。</p>
            )}

            <button
              type="submit"
              disabled={!message.trim() || state === "sending"}
              className="w-full rounded-xl bg-amber-400 py-3 text-base font-bold text-black disabled:opacity-40"
            >
              {state === "sending" ? "送出中…" : "送出"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * 回報問題：直接送到 Google 表單（不需要自己的後端）。
 *
 * - formId：Google 表單「傳送 → 連結」網址裡 /forms/d/e/ 後面那一串。
 * - entries：表單「取得預先填入的連結」產生的網址裡 entry.數字。
 * - formId 是空字串 = 不顯示「回報問題」。
 *
 * 表單三個問題都用「段落」，這樣送什麼文字都會被接受。
 */
export const FEEDBACK_FORM = {
  formId: "1FAIpQLScJTaPcv9yBPH18ZQztD7fSLVnGzl0IVFtx09GdtKQdcXs4Eg",
  entries: {
    type: "2855941",
    message: "821577847",
    context: "1642974976",
  },
};

export const feedbackEnabled = () => FEEDBACK_FORM.formId !== "";

/** 送出；Google 表單不允許跨網域讀回應（no-cors），只要沒有網路錯誤就當成功 */
export async function sendFeedback(type: string, message: string, context: string) {
  const { formId, entries } = FEEDBACK_FORM;
  const body = new URLSearchParams();
  body.set(`entry.${entries.type}`, type);
  body.set(`entry.${entries.message}`, message);
  if (context) body.set(`entry.${entries.context}`, context);
  await fetch(`https://docs.google.com/forms/d/e/${formId}/formResponse`, {
    method: "POST",
    mode: "no-cors",
    body,
  });
}

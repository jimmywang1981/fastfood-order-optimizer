/** 看過形象頁就記在 localStorage，之後直接進計算頁 */
export const INTRO_KEY = "order-optimizer:intro-seen";

/**
 * 放在 <head> 的 inline script：沒看過形象頁就在第一次繪製前設 <html data-intro>，
 * 由 CSS 決定要不要顯示形象頁，常用的人不會先閃一下形象頁。
 */
export const introInitScript = `(function(){try{if(!localStorage.getItem(${JSON.stringify(INTRO_KEY)}))document.documentElement.dataset.intro="1"}catch(e){}})()`;

/** 點標題「速算堡」重新播放形象頁 */
export const SHOW_INTRO_EVENT = "intro:show";

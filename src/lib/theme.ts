/** 深色／淺色主題設定存在 localStorage 的鍵 */
export const THEME_KEY = "order-optimizer:theme";

/**
 * 放在 <head> 的 inline script：第一次繪製前就設好 <html data-theme>，避免先閃一下淺色。
 * 使用者選過就用選過的，沒選過跟著系統設定。
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}})()`;

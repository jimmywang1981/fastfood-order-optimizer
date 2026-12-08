/**
 * iPhone / iPad：網站字級跟著系統「文字大小」（動態字體）。
 * 放在 <head> 的 inline script，第一次繪製前量出 -apple-system-body 的字級，按比例設定根字級；
 * 全站字級與間距都用 rem，會一起縮放。
 * - iOS 預設的 17px 對應原本的 16px，預設大小下外觀不變。
 * - 最多放大到 1.5 倍，避免輔助使用的超大字級把版面擠到無法使用（更大可再用兩指縮放）。
 * - -webkit-touch-callout 只有 iOS 支援，用來排除 Mac Safari。
 * 改了系統文字大小後，重新開啟網頁即套用。
 */
export const textSizeScript = `(function(){try{if(!CSS.supports("font","-apple-system-body")||!CSS.supports("-webkit-touch-callout","none"))return;var d=document.documentElement,e=document.createElement("div");e.style.cssText="font:-apple-system-body;position:absolute;visibility:hidden";d.appendChild(e);var s=parseFloat(getComputedStyle(e).fontSize);d.removeChild(e);if(s>0){var r=Math.min(Math.max(s/17,0.85),1.5);if(Math.abs(r-1)>0.01)d.style.fontSize=r*100+"%"}}catch(x){}})()`;

/**
 * 觸控裝置的輸入框字級至少 16px：iOS Safari 在字級小於 16px 的輸入框聚焦時會自動放大頁面，
 * 導致要左右滑動才看得到內容。直接放進 <head>（不經過 CSS 編譯器，它會把 max(16px, 1rem) 化簡成 16px），
 * 字級放大時跟著變大。
 */
export const textSizeCss = `@media (pointer: coarse){html input:not([type="checkbox"]):not([type="radio"]),html select,html textarea{font-size:max(16px,1rem)}}`;

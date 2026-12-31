// Right-click menus of the chart: drop the order-entry clutter (Buy / Sell rows, "Trade" heading, "order entry is unavailable").
// Orders are placed in the order panel; the menu keeps drawing / alert / view items. Separators are tidied afterwards.
const TRADE_ROW='[data-act^="order-"],[data-act^="trading"],[data-act*="buy"],[data-act*="sell"]';
const TRADE_HEADING=/^(trade|trading|거래|토스 주문|주문( 하기)?)$/i;
// stacking relative to the candles: rarely wanted, confusing next to "겹침 순서". Matched by the engine's item id, not its (translated) label.
const NOISE_ROW='[data-act="draw-above"],[data-act="draw-behind"],[data-act="pane-up"][aria-disabled="true"],[data-act="pane-down"][aria-disabled="true"]';
export function clean(menu){
 for(const row of menu.querySelectorAll(TRADE_ROW))row.remove();
 for(const row of menu.querySelectorAll(NOISE_ROW))row.remove();
 for(const e of menu.querySelectorAll(':scope > *:not(button):not(.oac-ctx__hr)')){if(TRADE_HEADING.test((e.textContent||'').trim()))e.remove();}
 // no leading / trailing / doubled separators
 let prevHr=true;
 for(const e of [...menu.children]){if(e.classList.contains('oac-ctx__hr')){if(prevHr)e.remove();prevHr=true;}else prevHr=false;}
 const last=menu.lastElementChild;if(last?.classList.contains('oac-ctx__hr'))last.remove();
}
export function initContextClean(){
 if(window.__ctxClean)return;window.__ctxClean=true;
 new MutationObserver(list=>{for(const m of list)for(const n of m.addedNodes){if(n.nodeType!==1)continue;const menu=n.matches?.('.oac-ctx')?n:n.querySelector?.('.oac-ctx');if(menu)clean(menu);}}).observe(document.body,{childList:true,subtree:true});
}

import {isCryptoSymbol} from './crypto-feed.mjs';
// The engine measures daily candles from midnight. A stock session closes earlier.
const applied=new WeakMap();
function apply(){
 if(!window.grid||window.grid.isDestroyed)return;
 for(const {widget:w} of window.grid.cells()){
  const stock=w.symbol()!=='SAMPLE'&&w.exchange()!=='MACRO'&&!isCryptoSymbol(w.symbol());
  const enabled=!stock||!/^\d*(?:[dDwWM]|[mM][oO])$/.test(w.interval());
  if(applied.get(w)!==enabled){w.chart.setAxisChromeOptions({barCountdown:enabled});applied.set(w,enabled);}
  // 3.3.14: the engine repaints the countdown only on a new tick or a redraw, so on a quiet symbol it jumped 10-15 s.
  // A light repaint each second (no rescale, no data work) keeps it counting down.
  if(!document.hidden&&!window.backgroundRendering?.sleeping&&!w.chart.isDestroyed&&w.chart.axisChromeOptions?.().barCountdown===true)
   w.chart.invalidate(mask=>mask.invalidateGlobal(2));
 }
}
setInterval(apply,1000);setTimeout(apply,300);

import {t as l10n} from './i18n.mjs';
// Visual geometry only. Raw OHLCV is never rewritten: studies, data tables,
// crosshair readings and orders keep the provider's original values.
let displayMode='soft';
export const WICK_MODES=['original','soft','hidden'];
export const getWickMode=()=>displayMode;
export function setWickMode(mode){if(!WICK_MODES.includes(mode))throw Error(l10n("menus.e30785730efc"));displayMode=mode;}
export function minuteDisplayBounds(bar){
 const top=Math.max(bar.open,bar.close),bottom=Math.min(bar.open,bar.close);
 // A display preference, not a claim that a trade was invalid. Keep the body
 // (including genuine gaps/moves) and ordinary tails; cap unusually long tails.
 const limit=Math.max(Math.abs(bar.close-bar.open)*4,Math.max(Math.abs(bar.open),Math.abs(bar.close))*0.005);
 return {high:Math.min(bar.high,top+limit),low:Math.max(bar.low,bottom-limit)};
}
export function displayBar(bar,mode=displayMode){
 if(!bar.tossWickBounds||mode==='original')return bar;
 const top=Math.max(bar.open,bar.close),bottom=Math.min(bar.open,bar.close);
 const high=mode==='hidden'?top:Math.max(top,bar.tossWickBounds.high);
 const low=mode==='hidden'?bottom:Math.min(bottom,bar.tossWickBounds.low);
 return high===bar.high&&low===bar.low?bar:{...bar,high,low};
}
export function viewportDisplayBar(bar,style={},mode=displayMode){
 if(mode==='hidden'&&(style.desktopPriceSeries||bar.tossWickBounds||Number(style.bodyViewSpan)>0)){
  return {...bar,high:Math.max(bar.open,bar.close),low:Math.min(bar.open,bar.close)};
 }
 const visual=displayBar(bar,mode),span=Number(style.bodyViewSpan);
 if(!(span>0)||mode==='original')return visual;
 const top=Math.max(visual.open,visual.close),bottom=Math.min(visual.open,visual.close);
 const tail=mode==='hidden'?0:span*.065;
 return {...visual,high:Math.min(visual.high,top+tail),low:Math.max(visual.low,bottom-tail)};
}
export function installWickRenderers({getChartType,registerChartType}){
 for(const type of ['candlestick','hollow-candle','volume-candle','bar','high-low','hlc-area']){
  const native=getChartType(type);
  registerChartType(type,{...native,
   draw(ctx,items,toY,spacing,dpr,style,rc){native.draw(ctx,items.map(item=>{const bar=viewportDisplayBar(item.bar,style);return bar===item.bar?item:{...item,bar};}),toY,spacing,dpr,style,rc);},
   extents(bar,style){return native.extents(viewportDisplayBar(bar,style),style);}
  });
 }
}

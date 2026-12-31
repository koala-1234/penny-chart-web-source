// 3.2.109: "unusual flow" (특이 수급동향). Shared by PC and Android (Android copies this file as is).
// Flow data arrives in shares; amounts are estimated with the price the chart shows (shares × price), so they are
// approximate. Unusual = foreign and institution on the same side (both net buying or both net selling) and their
// combined estimate is at least UNUSUAL_WON, each of the two at least a tenth of it. Only symbols the app already receives flow for are judged.
export const UNUSUAL_WON=100e8;   // 100억 원 (user, 3.2.109)
const num=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
export function flowAmounts(flow,price){
 const p=num(price);if(!(p>0))return null;const inv=flow?.investor||{},won=v=>{const n=num(v);return n===null?null:n*p;};
 return {foreign:won(inv.foreign),institution:won(inv.institution),individual:won(inv.individual),program:won(flow?.program?.total)};
}
export function unusualFlow(flow,price,threshold=UNUSUAL_WON){
 const inv=flow?.investor,p=num(price),f=num(inv?.foreign),i=num(inv?.institution);
 if(!inv||!(p>0)||f===null||i===null||!((f>0&&i>0)||(f<0&&i<0)))return null;
 const total=(f+i)*p;if(Math.abs(total)<threshold||Math.min(Math.abs(f),Math.abs(i))*p<threshold/10)return null;   // each side at least a tenth (10억): a real 쌍끌이
 return {kind:'pair',side:f>0?'buy':'sell',foreign:f*p,institution:i*p,total,price:p};
}
// 억 원 text: +315억, -1.2조. English: +31.5B KRW
export function wonText(won,lang='ko'){
 const n=num(won);if(n===null)return '—';const sign=n>0?'+':n<0?'-':'',a=Math.abs(n);
 if(lang==='en'){const b=a/1e9;return sign+(b>=100?Math.round(b).toLocaleString('en-US'):b>=10?b.toFixed(1):b.toFixed(2))+'B KRW';}
 if(a>=1e12){const j=a/1e12;return sign+(j>=10?j.toFixed(1):j.toFixed(2)).replace(/\.?0+$/,'')+'조';}
 const e=a/1e8;return sign+(e>=10?Math.round(e).toLocaleString('ko-KR'):e>=1?e.toFixed(1).replace(/\.0$/,''):e.toFixed(2).replace(/\.?0+$/,''))+'억';
}

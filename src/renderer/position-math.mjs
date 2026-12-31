// Numbers behind a chart "Long / Short Position" drawing (entry, target, stop) and the order values they suggest.
// Pure functions (no DOM) so they can be tested in Node. Nothing here sends anything: it only computes what the order form shows.
export const isPosition=d=>d&&(d.tool==='long-position'||d.tool==='short-position');
const isKr=symbol=>/^\d[0-9A-Z]{5}$/.test(symbol);
export function priceText(symbol,price){if(!Number.isFinite(price)||price<=0)return '';return isKr(symbol)?String(Math.round(price)):price>=1?price.toFixed(2):price.toFixed(4);}
// points[0] = entry, points[1] = target, points[2] = stop (the engine adds the 3rd point when the drawing is placed)
export function positionInfo(d,symbol=''){
 if(!isPosition(d)||!Array.isArray(d.points)||d.points.length<2)return null;
 const entry=d.points[0].price,target=d.points[1].price,stop=(d.points[2]??{price:entry-(target-entry)/2}).price;
 if(![entry,target,stop].every(Number.isFinite)||entry<=0)return null;
 const long=target>=entry?(d.tool==='long-position'||target>entry):d.tool==='long-position'&&target===entry;
 const direction=target>entry?'long':target<entry?'short':(d.tool==='long-position'?'long':'short');
 const risk=Math.abs(entry-stop),reward=Math.abs(target-entry),rr=risk>0?reward/risk:0;
 const account=Number(d.style?.accountSize)||0,riskPct=Number(d.style?.risk)||0,riskMoney=account>0?account*riskPct/100:0;
 const qty=risk>0&&riskMoney>0?Math.max(1,Math.floor(riskMoney/risk)):null;
 return {direction,side:direction==='long'?'BUY':'SELL',entry,target,stop,rr:+rr.toFixed(2),
  targetPct:+((target-entry)/entry*100).toFixed(2),stopPct:+((stop-entry)/entry*100).toFixed(2),
  riskPerShare:risk,rewardPerShare:reward,qty,riskMoney:riskMoney||null,
  maxLoss:qty?+(qty*risk).toFixed(2):null,maxGain:qty?+(qty*reward).toFixed(2):null,
  text:{entry:priceText(symbol,entry),target:priceText(symbol,target),stop:priceText(symbol,stop)}};
}
// the fields change only when the drawing's numbers change, so typing in the form is never overwritten between edits
export const signature=(d,symbol)=>{const i=positionInfo(d,symbol);return i?[symbol,d.id,i.direction,i.text.entry,i.text.target,i.text.stop,d.style?.accountSize,d.style?.risk].join('|'):'';};

import {regularSession} from './market-session.mjs';
// 3.3.31 시간외 구간 배경: with 비정규장 포함 on, a US stock's intraday chart mixes pre-market / after-hours bars with the regular
// session and nothing told them apart. Bars lying wholly outside the regular session now get a faint background tint behind the
// candles (drawn under the series, theme-aware). Daily and longer intervals, crypto / macro charts and 정규장-only mode: no tint.
const DAILY=/^(\d*[dDwWM]|1mo|\d+mo)$/;
export const isIntraday=interval=>Boolean(interval)&&!DAILY.test(String(interval));
// '1h' / '4H' / '15m' / '30s' / '5' (minutes) → seconds; unknown → 0 (then only the bar's start time is checked)
export function barSeconds(interval){const m=/^(\d+)\s*(s|S|m|h|H)?$/.exec(String(interval||''));if(!m)return 0;const n=Number(m[1]);return m[2]==='s'||m[2]==='S'?n:m[2]==='h'||m[2]==='H'?n*3600:n*60;}
// A bar is extended when [time, time+seconds) does not touch the regular session; a weekday 1h bar at 09:00 that holds the
// 09:30 open counts as regular.
export function isExtendedBar(time,symbol,seconds=0){
 const s=regularSession(time,symbol);if(!s)return true;
 return !(time<s.end&&time+Math.max(1,seconds)>s.start);
}
// [[fromIndex, toIndex], …] runs of consecutive extended bars between from and to (inclusive)
export function extendedRuns(timeAt,from,to,symbol,seconds){
 const runs=[];let a=null;
 for(let i=from;i<=to;i++){const t=timeAt(i);const ext=Number.isFinite(t)&&isExtendedBar(t,symbol,seconds);if(ext){if(a===null)a=i;}else if(a!==null){runs.push([a,i-1]);a=null;}}
 if(a!==null)runs.push([a,to]);return runs;
}
function luminance(color){
 const s=String(color||'').trim();let r,g,b;
 let m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
 if(m){const h=m[1].length===3?m[1].replace(/./g,c=>c+c):m[1];r=parseInt(h.slice(0,2),16);g=parseInt(h.slice(2,4),16);b=parseInt(h.slice(4,6),16);}
 else if((m=/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(s)))[r,g,b]=[m[1],m[2],m[3]].map(Number);
 else return null;
 return (0.2126*r+0.7152*g+0.0722*b)/255;
}
// dark background → a faint blue lift; light background → a faint blue-grey shade
export function shadeColor(background){const l=luminance(background);return l!==null&&l>0.5?'rgba(40,70,140,0.07)':'rgba(110,140,255,0.075)';}
const themeBackground=th=>th?.background??th?.backgroundColor??th?.layout?.background?.color??th?.bg??null;
export class SessionShade{
 constructor(){this.state=null;this.host=null;this.runs=[];}
 attached(h){this.host=h;}detached(){this.host=null;}zOrder(){return 'bottom';}autoscaleInfo(){return null;}
 set(s){const a=JSON.stringify(s),b=JSON.stringify(this.state);if(a===b)return;this.state=s;this.host?.requestUpdate?.();}
 // a failure here must never take the price pane down with it (bottom primitives paint before the candles)
 draw(ctx,t){try{this.paint(ctx,t);}catch(e){this.runs=[];if(!this.warned){this.warned=true;console.warn('session shade',e?.message);}}}
 paint(ctx,t){
  // runs: what the last pane with bars painted (for diagnostics / QA); a pane without bars leaves it alone
  const s=this.state,ts=t.timeScale,dl=t.dataLayer;if(!s){this.runs=[];return;}if(!ts||!dl)return;const n=dl.length;if(!(n>0))return;
  const r=ts.visibleRange(),sp=Math.abs(ts.indexToX(1)-ts.indexToX(0))||1,d=t.dpr||1,from=Math.max(0,Math.floor(r.from)-1),to=Math.min(n-1,Math.ceil(r.to)+1);this.runs=[];if(to<from)return;
  const runs=extendedRuns(i=>dl.indexToTime(i),from,to,s.symbol,s.seconds);if(!runs.length)return;
  ctx.save();ctx.fillStyle=s.color||shadeColor(themeBackground(t.theme));const H=Math.ceil(t.plotHeight*d);
  for(const [a,b] of runs){const x0=Math.max(0,ts.indexToX(a)-sp/2),x1=Math.min(t.plotWidth,ts.indexToX(b)+sp/2);if(!(x1>x0))continue;const p0=Math.round(x0*d),p1=Math.round(x1*d);ctx.fillRect(p0,0,p1-p0,H);this.runs.push({from:a,to:b,x0,x1});}
  ctx.restore();
 }
}

// 3.3.16 구간 AI 분석: pick a stretch of the chart and the AI analyses it technically right away.
// 4.0.11 (user): the one way in is the 구간 분석 button in the AI tab head. The picked range becomes the AI tab's analysis scope
// (shown above the input, × clears it): while it is set every question in the AI tab carries the range and the rule to analyse and
// draw only inside it. Nothing is sent on its own; the toolbar icon, Alt + drag and the "AI에게 물어보기" chip are gone.
// (user: kept to one question — the technical analysis of the stretch; no news search, no question card.)
// The question carries the symbol, interval, the two times (chart time zone) and a summary of the bars inside: change,
// high / low, the biggest up and down bar, volume against the stretch before it, the indicators on the chart and the bars
// themselves (thinned to 40 rows when longer). It goes to the floating AI (same conversation as the AI tab), titled with
// the symbol and the dates so the answer is never mistaken for another chart's.
// The words live here (not in the locale files) so this piece stays self-contained.
import {language,uiLocale} from './i18n.mjs';
import {lookupSymbol} from './universe.mjs';
import {makeLayer} from './layers-ui.mjs';

const en=language==='en';
const W=en?{rail:'AI range analysis',head:'Range',hint:'Drag across the range to analyse (or click its start, then its end) · Esc to cancel',tip:'Pick a stretch of the chart: while it is set, the AI analyses only that range',scope:'Range',scopeHint:'The AI analyses only this range',scopeClear:'Clear the range',scopeRule:'[Analysis range] The user picked this range on the chart. Base the chart analysis only on the bars inside it and ignore the rest; put every drawing and note inside it.',hintEnd:'Now click the end of the range · Esc to cancel',layer:'AI range',tooFew:'Pick at least 2 bars',noAi:'The AI window is not available',
 title:'Technical analysis',bars:n=>n+' bars',
 ask:'Do a technical analysis of this range and show it on the chart itself, mostly as drawings, with very little text.',
 rules:(pane,a,b)=>['[Drawing rules]',
  '- Draw on pane '+pane+'. The range is '+a+' to '+b+' (UTC seconds, the t of get_candles). Read exact bar times and prices with get_candles on that pane; use only real bar values.',
  '- Trend: 1 or 2 trend lines or a channel along the real swing highs/lows (add_drawing trend-line or parallel-channel, blue #5b7fd6).',
  '- Levels: 2 to 4 support/resistance lines (add_drawing horizontal-line; support green #26a69a, resistance red #ef5350).',
  '- Key points: 3 to 5 short notes (add_note, about 20 characters) on the bars that matter: top, breakdown/breakout, climax volume, bottom. The app numbers them.',
  '- Do not remove drawings the user made, including the date range of this question. Check with get_drawings afterwards.',
  '[Answer text: at most 5 lines]',
  '- One-line conclusion, then one line per note number, then one line with the price that confirms up / the price that confirms down. No tables, no long explanations. End with "Not investment advice". Never place orders.'].join('\n')}
:{rail:'AI 구간 분석',head:'구간 분석',hint:'분석할 구간을 드래그하세요(시작점·끝점 클릭도 됨) · Esc 취소',tip:'차트에서 구간을 지정하면, 그동안 AI는 그 구간만 분석합니다',scope:'분석 구간',scopeHint:'AI가 이 구간만 분석합니다',scopeClear:'구간 해제',scopeRule:'[분석 범위] 사용자가 차트에서 이 구간을 지정했습니다. 차트 분석은 이 구간 안의 봉만 근거로 하고 나머지 봉은 쓰지 마세요. 그림과 말풍선도 모두 이 구간 안에 그리세요.',hintEnd:'끝점을 클릭하세요 · Esc 취소',layer:'AI 구간',tooFew:'봉을 2개 이상 고르세요',noAi:'AI 창을 열 수 없습니다',
 title:'기술적 분석',bars:n=>'봉 '+n+'개',
 ask:'이 구간을 기술적으로 분석해서 차트에 직접 그려 줘. 글은 최소로, 그림 위주로.',
 rules:(pane,a,b)=>['[차트 그리기 규칙]',
  '- pane '+pane+'에 그리세요. 구간은 '+a+' ~ '+b+' (UTC 초, get_candles의 t). 정확한 봉 시간·가격은 그 pane의 get_candles로 읽고 실제 봉 값만 쓰세요.',
  '- 추세: 실제 스윙 고점·저점을 잇는 추세선 또는 채널 1~2개 (add_drawing trend-line 또는 parallel-channel, 파랑 #5b7fd6).',
  '- 레벨: 지지·저항 수평선 2~4개 (add_drawing horizontal-line, 지지 초록 #26a69a, 저항 빨강 #ef5350).',
  '- 핵심 지점: 말풍선(add_note) 3~5개, 20자 안팎. 고점, 이탈·돌파, 투매·급증 거래량, 바닥처럼 의미 있는 봉에만. 번호는 앱이 붙입니다.',
  '- 사용자가 그린 그림(이 질문의 날짜 범위 포함)은 지우지 마세요. 그린 뒤 get_drawings로 확인하세요.',
  '[답변 글: 5줄 이내]',
  '- 결론 한 줄 → 말풍선 번호별 한 줄 → 상승 확인 가격 / 약세 확인 가격 한 줄. 표·긴 설명 금지. 끝에 "투자 권유 아님" 한마디. 주문은 실행하지 마세요.'].join('\n')};
export const RAIL_LABEL=W.rail;

const cells=()=>window.grid?.cells?.()||[];
const widgetAt=el=>cells().find(c=>c.element.contains(el))?.widget||null;
const activeWidget=()=>window.grid?.active?.()?.widget||cells()[0]?.widget||null;
// the price pane: the first big child of the chart box
const paneOf=w=>[...(w?.root?.querySelector('.oac-chart')?.children||[])].find(e=>{const r=e.getBoundingClientRect();return r.width>100&&r.height>100;})||null;
const daily=iv=>/^\d*(?:[dDwWM]|[mM][oO])$/.test(String(iv||''));
// times are shown in the chart's own time zone (exchange time), the same clock as its time axis; summarize() sets it
let zone;
const fmt=(t,iv)=>{const d=new Date(t*1000),o={year:'numeric',month:'2-digit',day:'2-digit',...(zone?{timeZone:zone}:{})};try{return daily(iv)?d.toLocaleDateString(uiLocale(),o):d.toLocaleString(uiLocale(),{...o,hour:'2-digit',minute:'2-digit',hour12:false});}catch{zone=undefined;return fmt(t,iv);}};
const num=v=>!Number.isFinite(v)?'-':Math.abs(v)>=1000?Math.round(v).toLocaleString('en-US'):+v.toPrecision(6)+'';
const pct=v=>(v>=0?'+':'')+v.toFixed(2)+'%';
const nameOf=w=>{const s=w.symbol(),e=lookupSymbol(s);return e?.name&&e.name!==s?e.name+'('+s+')':s;};
const say=msg=>{const s=document.querySelector('#status');if(s)s.textContent=msg;};

// ---- the stretch: two times on one chart ----
function barsIn(w,t1,t2){const a=Math.min(t1,t2),b=Math.max(t1,t2);return w.series.getData().filter(x=>x.time>=a&&x.time<=b);}
export function summarize(w,t1,t2){
 zone=w.chart.timezone?.()||undefined;
 const all=w.series.getData(),bars=barsIn(w,t1,t2);if(bars.length<2)return null;
 const first=bars[0],last=bars[bars.length-1],iv=w.interval();
 let hi=bars[0],lo=bars[0],up=null,dn=null;
 for(let i=0;i<bars.length;i++){const b=bars[i];if(b.high>hi.high)hi=b;if(b.low<lo.low)lo=b;const prev=i?bars[i-1].close:b.open,ch=prev?(b.close/prev-1)*100:0;if(!up||ch>up.ch)up={t:b.time,ch};if(!dn||ch<dn.ch)dn={t:b.time,ch};}
 const hasVol=bars.some(b=>Number.isFinite(b.volume)&&b.volume>0),avg=a=>a.reduce((s,b)=>s+(b.volume||0),0)/(a.length||1);
 const start=all.indexOf(first),before=start>0?all.slice(Math.max(0,start-bars.length),start):[];
 const lines=[
  (en?'Symbol: ':'종목: ')+nameOf(w)+' · '+(en?'interval ':'봉 ')+iv,
  (en?'Range: ':'구간: ')+fmt(first.time,iv)+' ~ '+fmt(last.time,iv)+' ('+W.bars(bars.length)+(zone&&!daily(iv)?' · '+zone:'')+')',
  (en?'Open → close: ':'시작가 → 마지막 종가: ')+num(first.open)+' → '+num(last.close)+' ('+pct((last.close/first.open-1)*100)+')',
  (en?'High: ':'최고: ')+num(hi.high)+' ('+fmt(hi.time,iv)+') · '+(en?'Low: ':'최저: ')+num(lo.low)+' ('+fmt(lo.time,iv)+') · '+(en?'span ':'폭 ')+pct((hi.high/lo.low-1)*100).slice(1),
  (en?'Biggest up bar: ':'가장 큰 상승 봉: ')+pct(up.ch)+' ('+fmt(up.t,iv)+') · '+(en?'biggest down bar: ':'가장 큰 하락 봉: ')+pct(dn.ch)+' ('+fmt(dn.t,iv)+')'];
 if(hasVol)lines.push((en?'Average volume: ':'평균 거래량: ')+num(avg(bars))+(before.length>=2?' ('+(en?'vs the same length before: ':'직전 같은 길이 대비 ')+(avg(bars)/Math.max(1,avg(before))).toFixed(2)+'x)':''));
 const studies=(w.chart.indicators?.()||[]).map(i=>i.name).filter(Boolean);if(studies.length)lines.push((en?'Indicators on the chart: ':'차트의 지표: ')+[...new Set(studies)].slice(0,12).join(', '));
 // the bars themselves, thinned to at most 40 rows (each row = a group of bars: first open, high, low, last close, volume sum)
 const step=Math.ceil(bars.length/40),rows=[];
 for(let i=0;i<bars.length;i+=step){const g=bars.slice(i,i+step);rows.push([fmt(g[0].time,iv),num(g[0].open),num(Math.max(...g.map(b=>b.high))),num(Math.min(...g.map(b=>b.low))),num(g[g.length-1].close)].concat(hasVol?[num(g.reduce((s,b)=>s+(b.volume||0),0))]:[]).join(' '));}
 lines.push((en?'Bars (time open high low close'+(hasVol?' volume':'')+')':'봉 (시각 시가 고가 저가 종가'+(hasVol?' 거래량':'')+')')+(step>1?(en?', '+step+' bars per row:':', 한 줄에 '+step+'봉씩:'):':'),...rows);
 return {text:lines.join('\n'),from:first.time,to:last.time,count:bars.length,interval:iv};
}
export function askRange(w,t1,t2){
 const sum=summarize(w,t1,t2);if(!sum){say(W.tooFew);return false;}
 const title='📈 '+W.title+' · '+nameOf(w)+' '+sum.interval+' '+fmt(sum.from,sum.interval)+'~'+fmt(sum.to,sum.interval)+' ('+W.bars(sum.count)+')';
 const prompt=W.ask+'\n\n'+sum.text+'\n\n'+W.rules(cells().find(c=>c.widget===w)?.id??'',sum.from,sum.to);
 const ok=window.aiBar?.ask?window.aiBar.ask(prompt,{title}):!!window.aiPanel?.ask?.(prompt);
 if(!ok)say(W.noAi);return ok;
}

// ---- picking: a cover over the price pane and a band while dragging. On release the stretch becomes a Date Range drawing
// (its own layer, saved with the chart) and the AI tab's analysis scope.
let pick=null,scope=null;
const rangeOf=(w,id)=>{const d=w.draw?.get?.(id),a=d?.points?.[0]?.time,b=d?.points?.[1]?.time;return d?.tool==='date-range'&&Number.isFinite(a)&&Number.isFinite(b)?[Math.min(a,b),Math.max(a,b)]:null;};
// the scope holds while its chart is the active one, still shows the same symbol and interval and the range drawing is still there
function liveScope(){if(!scope)return null;const {w,id,sym,iv}=scope;if(w.isDestroyed||activeWidget()!==w||w.symbol()!==sym||w.interval()!==iv)return null;const r=rangeOf(w,id);return r?{w,id,from:r[0],to:r[1]}:null;}
function paintScope(){
 const box=document.querySelector('#aiTab .ai-compose-box');let el=document.querySelector('#aiRangeScope');const s=liveScope();
 if(!s){if(scope&&(scope.w.isDestroyed||!rangeOf(scope.w,scope.id)||scope.w.symbol()!==scope.sym||scope.w.interval()!==scope.iv))scope=null;el?.remove();return;}
 if(!box)return;if(!el){el=document.createElement('div');el.id='aiRangeScope';el.setAttribute('role','status');
  el.innerHTML='<b></b><span></span><button type="button">×</button>';Object.assign(el.style,{display:'flex',alignItems:'center',gap:'8px',margin:'0 0 6px',padding:'5px 6px 5px 10px',border:'1px solid #5b7fd6aa',borderRadius:'7px',background:'#5b7fd61a',fontSize:'12px'});
  Object.assign(el.querySelector('span').style,{flex:'1',minWidth:'0',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',opacity:'.8'});
  const x=el.querySelector('button');x.title=W.scopeClear;x.setAttribute('aria-label',W.scopeClear);Object.assign(x.style,{border:'0',background:'none',color:'inherit',cursor:'pointer',fontSize:'15px',lineHeight:'1',padding:'0 4px'});
  x.onclick=()=>{scope=null;paintScope();};box.before(el);}
 const iv=s.w.interval();zone=s.w.chart.timezone?.()||undefined;const n=barsIn(s.w,s.from,s.to).length;
 el.querySelector('b').textContent=W.scope;el.querySelector('span').textContent=fmt(s.from,iv)+' ~ '+fmt(s.to,iv)+' · '+W.bars(n)+' · '+W.scopeHint;el.title=W.scopeHint;
}
// what the AI tab adds to every question while a range is set (ai-panel.mjs buildPrompt)
export function scopeText(){const s=liveScope();if(!s)return '';const sum=summarize(s.w,s.from,s.to);if(!sum)return '';
 return W.scopeRule+'\n'+sum.text+'\n'+W.rules(cells().find(c=>c.widget===s.w)?.id??'',sum.from,sum.to);}
function layer(){let el=document.querySelector('#aiRangeLayer');if(!el){el=document.createElement('div');el.id='aiRangeLayer';document.body.append(el);}return el;}
function endPick(){const p=pick;pick=null;p?.cover?.remove();p?.off?.();document.querySelector('#aiRangeHint')?.remove();}
function picked(w,t1,t2){
 endPick();const a=Math.min(t1,t2),b=Math.max(t1,t2),bars=barsIn(w,a,b);if(bars.length<2){say(W.tooFew);return;}
 const hi=Math.max(...bars.map(x=>x.high)),lo=Math.min(...bars.map(x=>x.low));
 const made=w.draw.add({tool:'date-range',points:[{time:bars[0].time,price:hi},{time:bars[bars.length-1].time,price:lo}]}),id=typeof made==='string'?made:made?.id;
 if(!id){say(W.tooFew);return;}
 // 3.3.17 (user): the range is its own layer, so the chart shows two layers after the AI answers (the range + the AI's drawings)
 // instead of the range sitting in the loose "그림" row.
 try{zone=w.chart.timezone?.()||undefined;const iv=w.interval();makeLayer(w,[id],W.layer+' · '+fmt(bars[0].time,iv)+'~'+fmt(bars[bars.length-1].time,iv));}catch{}
 try{w.draw.select([id]);}catch{}window.desktopUI?.save?.();scope={w,id,sym:w.symbol(),iv:w.interval()};paintScope();document.querySelector('#aiInput')?.focus();
}
function timeAt(w,clientX){
 const pane=paneOf(w),data=w.series.getData();if(!pane||!data.length)return null;const r=pane.getBoundingClientRect();
 let t=w.chart.coordinateToTime(Math.max(0,Math.min(r.width,clientX-r.left)));
 if(!Number.isFinite(t)){const x0=w.chart.timeToCoordinate(data[0].time);t=Number.isFinite(x0)&&clientX-r.left<x0?data[0].time:data[data.length-1].time;}
 return t;
}
// 3.3.17 (user): a plain click works too — press without dragging fixes the start point (a thin line marks it), the band then
// follows the mouse, and the next click fixes the end. Dragging works as before. Right click or Esc cancels.
function beginDrag(w,clientX,pointerId,target){
 const pane=paneOf(w);if(!pane)return;const r=pane.getBoundingClientRect();
 const band=document.createElement('div');band.className='air-band picking';layer().append(band);
 const x0=Math.max(r.left,Math.min(r.right,clientX));let clickMode=false,armed=false;
 const move=e=>{const x=Math.max(r.left,Math.min(r.right,e.clientX));band.style.left=Math.min(x0,x)+'px';band.style.width=Math.max(2,Math.abs(x-x0))+'px';band.style.top=r.top+'px';band.style.height=r.height+'px';};
 const off=()=>{removeEventListener('pointermove',move,true);removeEventListener('pointerup',up,true);removeEventListener('pointerdown',down,true);band.remove();};
 const finish=x=>{endPick();if(Math.abs(x-x0)<6){say(W.tooFew);return;}const t1=timeAt(w,x0),t2=timeAt(w,x);if(t1==null||t2==null)return;picked(w,t1,t2);};
 // the second click ends on its release (not its press): the cover is still there then, so the release cannot reach the chart
 // and deselect the new range
 const up=e=>{if(clickMode){if(armed){e.preventDefault();e.stopPropagation();finish(e.clientX);}return;}try{target?.releasePointerCapture?.(pointerId);}catch{}
  if(Math.abs(e.clientX-x0)<6){clickMode=true;const h=document.querySelector('#aiRangeHint');if(h)h.textContent=W.hintEnd;return;}
  finish(e.clientX);};
 const down=e=>{if(!clickMode)return;e.preventDefault();e.stopPropagation();if(e.button!==0){endPick();return;}armed=true;};
 // pick.off lets endPick (Esc, right click, a new pick) take the band and the listeners away in either mode
 if(pick)pick.off=off;else pick={w,cover:null,off};
 addEventListener('pointermove',move,true);addEventListener('pointerup',up,true);addEventListener('pointerdown',down,true);move({clientX});
}
// the toolbar icon: cover the price pane of the active chart until one drag is done
export function start(w=activeWidget()){
 endPick();if(!w||w.isDestroyed)return;const pane=paneOf(w);if(!pane)return;const r=pane.getBoundingClientRect();
 const cover=document.createElement('div');cover.className='air-cover';Object.assign(cover.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 cover.addEventListener('pointerdown',e=>{if(e.button!==0){endPick();return;}e.preventDefault();cover.setPointerCapture(e.pointerId);beginDrag(w,e.clientX,e.pointerId,cover);});
 cover.addEventListener('contextmenu',e=>{e.preventDefault();endPick();});
 const hint=document.createElement('div');hint.id='aiRangeHint';hint.textContent=W.hint;Object.assign(hint.style,{left:r.left+r.width/2+'px',top:r.top+12+'px'});
 layer().append(cover,hint);pick={w,cover};
}
// 3.3.26: the button lives in the AI tab head (next to the title), not as its own toolbar icon
const HEAD_ICON='M4 4v16M20 4v16M8 12h8M14 9l3 3-3 3M17.5 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z';
function headButton(){
 const head=document.querySelector('#aiTab>.ai-head');if(!head||head.querySelector('#aiRangeStart'))return;
 const b=document.createElement('button');b.type='button';b.id='aiRangeStart';b.title=W.rail+' · '+W.tip;b.setAttribute('aria-label',W.rail);
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+HEAD_ICON+'"/></svg><span></span>';b.querySelector('span').textContent=W.head;
 b.addEventListener('click',()=>start());const h3=head.querySelector('h3');if(h3)h3.after(b);else head.prepend(b);
}
export function initAiRange(){
 if(window.aiRange)return window.aiRange;
 // capture phase: the app's shortcut handlers would otherwise take Esc first
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pick){endPick();e.stopPropagation();}},true);
 headButton();
 setInterval(()=>{if(!document.hidden)paintScope();},500);
 window.aiRange={start,clear:endPick,ask:askRange,summarize,scopeText,clearScope:()=>{scope=null;paintScope();},get scope(){return liveScope();}};return window.aiRange;
}

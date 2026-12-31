// 3.2.87: one compact board for background downloads. Rows are market x bar size; each row says which source fills it
// and how far it is. The old per-source cards stay in the DOM (ids other code uses) but are hidden by data-page.css.
import {uiLocale,t as l10n} from './i18n.mjs';
const KR_BROKERS={kis:l10n('dlb.br.kis'),kiwoom:l10n('dlb.br.kiwoom'),ls:'LS',meritz:l10n('dlb.br.meritz'),daishin:l10n('dlb.br.daishin'),kb:'KB'};
// 3.2.101 (user): one set of words on every row — 받는 중 · 순서 대기 · 재시도 HH:MM · 최신 갱신 중 N 남음 · 완료 · 일시정지 · 오류
const STATE={running:l10n('dlb.st.running'),waiting:l10n('dlb.w.queued'),stopping:l10n('dlb.st.stopping'),paused:l10n('dlb.w.paused'),interrupted:l10n('dlb.w.queued'),complete:l10n('dlb.w.done'),partial:l10n('dlb.w.done'),error:l10n('dlb.w.error'),idle:l10n('dlb.w.queued'),watching:l10n('dlb.w.done'),ready:l10n('dlb.w.queued')};
const hhmm=t=>new Date(t).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'});
const n=v=>Number(v||0).toLocaleString(uiLocale());
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export function createBoard(){
 const box=el('div','dlb');box.id='dataBoard';
 const head=el('div','dlb-head');head.append(el('strong','',l10n('dlb.title')),el('span','dlb-total'));
 const body=el('div','dlb-body'),foot=el('div','dlb-foot');box.append(head,body,foot);return box;
}
// lane: {label, sources:[{name,key,on,title}], pct|null, count, state, live, note, derived}
function row(lane,onSource){
 const r=el('div','dlb-row'+(lane.live?' live':'')+(lane.derived?' derived':''));
 r.append(el('span','dlb-int',lane.label));
 const src=el('span','dlb-src');
 for(const s of lane.sources){const b=el(s.key?'button':'span','dlb-chip'+(s.on===false?' off':''),s.name);if(s.title)b.title=s.title;if(s.key){b.type='button';b.onclick=()=>onSource(s.key,s.on);}src.append(b);}
 r.append(src);
 if(lane.pct===null){r.append(el('span','dlb-note',lane.note||''));}
 else{const bar=el('div','dlb-bar');const fill=el('i');fill.style.width=Math.max(0,Math.min(100,lane.pct))+'%';bar.append(fill);r.append(bar,el('span','dlb-num',lane.count||''),Object.assign(el('span','dlb-state',lane.state||''),{title:lane.state||''}));}
 if(lane.title)r.title=lane.title;
 return r;
}
// 3.2.92: Toss answers "IP address not allowed" when this PC's public IP (a cafe Wi-Fi, a new router) is not in the key's list.
// Toss has no API for that list, so the board shows the IP to add and opens the Toss website; the user registers it there.
let ipInfo=null,ipAsking=null;
function ipNote(){
 const box=el('div','dlb-ipnote'),msg=el('div','dlb-ipmsg',l10n('dlb.ipMsg'));
 const line=el('div','dlb-ipline'),ip=el('code','dlb-ip',ipInfo?.ip||l10n('dlb.checking')),copy=el('button','dlb-chip',l10n('dlb.copyIp')),open=el('button','dlb-chip',l10n('dlb.openToss'));
 copy.type=open.type='button';copy.disabled=!ipInfo?.ip;
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(ipInfo.ip);copy.textContent=l10n('dlb.copied');setTimeout(()=>copy.textContent=l10n('dlb.copyIp'),1500);}catch{copy.textContent=l10n('dlb.copyFail');}};
 open.onclick=()=>window.tossDesk?.openLink?.({id:'tossWts'});
 line.append(el('span','dlb-iplabel',l10n('dlb.nowIp')),ip,copy,open);box.append(msg,line);
 if(!ipInfo&&!ipAsking)ipAsking=Promise.resolve(window.tossDesk?.publicIp?.({})).then(r=>{if(r?.ok&&r.data?.ip)ipInfo=r.data;else ip.textContent=l10n('dlb.unknown');}).catch(()=>{ip.textContent=l10n('dlb.unknown');}).finally(()=>{ipAsking=null;if(ipInfo){for(const e of document.querySelectorAll('.dlb-ip'))e.textContent=ipInfo.ip;for(const b of document.querySelectorAll('.dlb-ipline .dlb-chip'))b.disabled=false;}});
 return box;
}
export function paintBoard(box,{s,alp,macro,mode},onSource){
 if(!box)return;
 const lanes=s?.lanes||{},tossActive=['running','waiting','stopping'].includes(s?.status),tossKey=s?.tossConfigured!==false;
 const broker=KR_BROKERS[mode];
 const cur=s?.interval&&s?.symbol?s.interval+(/^[0-9]/.test(s.symbol)||/^KOS(PI|DAQ)$/.test(s.symbol)?'|KR':'|US'):'';
 const tossTitle=tossActive?l10n('dlb.tossPause'):l10n('dlb.tossResume');
 const tossLane=(key,label)=>{const l=lanes[key];
  const chips=[{name:l10n('dlb.toss'),key:'toss',on:tossActive,title:tossTitle}];
  if(broker)chips.push({name:broker,title:l10n('dlb.brokerAlso',{b:broker})});
  if(!tossKey||!l?.total){
   if(broker)return {label,sources:[{name:broker,title:l10n('dlb.brokerSave',{b:broker})}],pct:null,note:tossKey?l10n('dlb.noSelection'):l10n('dlb.openedOnly')};
   return {label,sources:[{name:l10n('dlb.toss'),on:false}],pct:null,note:tossKey?l10n('dlb.noSelection'):l10n('dlb.connectKey')};}
  const done=l.done+l.skipped,full=done>=l.total,live=tossActive&&cur===key;
  // 1m: symbols finish late because pages rotate across all of them, so the bar follows how far back they reached.
  const reach=Number.isFinite(l.progress)?Math.max(0,Math.min(1,l.progress))*100:null;
  const pct=reach===null?done/l.total*100:full?100:reach,pctText=pct>0&&pct<1?'<1%':Math.floor(pct)+'%';
  const ipBlocked=!!s.tossIpBlocked||s.status==='error'&&/IP address not allowed/i.test(s.errors?.at(-1)?.message||'');
  // 3.2.92: history on disk counts as received; the newest-days top-up is shown on its own
  const retry=live&&s.status==='waiting'&&s.retryAt?l10n('dlb.retryAt',{t:hhmm(s.retryAt)}):'';
  const state=ipBlocked?l10n('dlb.ipNeeded'):retry?retry+(l.topUp?' · '+l10n('dlb.left',{n:n(l.topUp)}):''):l.topUp?(live?l10n('dlb.w.latest'):l10n('dlb.w.queued'))+' · '+l10n('dlb.left',{n:n(l.topUp)}):full?l10n('dlb.w.done'):live?l10n('dlb.st.running'):tossActive?l10n('dlb.w.queued'):(STATE[s.status]||s.status||'');
  const now=live&&s.symbol?l10n('dlb.now',{s:s.symbol})+(s.oldest?l10n('dlb.until',{d:new Date(s.oldest).toLocaleDateString(uiLocale())}):''):'';
  const detail=reach===null?'':l10n('dlb.detail',{a:n(l.started),b:n(done),p:pctText});
  return {label,sources:chips,pct,count:`${n(done)} / ${n(l.total)}`,live,state:reach===null||full?state:`${state} ${pctText}`,
   title:[now,detail,l.topUp?l10n('dlb.topUpTitle',{a:n(done),b:n(l.total),c:n(l.topUp)}):'',ipBlocked?l10n('dlb.ipTitle'):''].filter(Boolean).join('\n')};};
 const derived=(base)=>({label:l10n('dlb.bar15m1h'),sources:[],pct:null,note:base?l10n('dlb.fromOneMin'):l10n('dlb.fromOneMinOpen'),derived:true});
 // Both automatic Alpaca history phases download 15-minute bars.
 const us1m=lanes['1m|US']?.total&&!alp?.configured?tossLane('1m|US',l10n('dlb.bar1m')):
  {label:l10n('dlb.bar1m'),sources:[],pct:null,note:alp?.configured?l10n('dlb.onOpen')+(tossKey?l10n('dlb.liveToss'):''):l10n('dlb.onOpen'),derived:true};
 let us15=derived(us1m.pct!==null);
 if(alp?.configured){
  const live=alp.status==='running',on=['running','waiting','stopping','watching'].includes(alp.status);
  const done=(alp.completed||0)+(alp.skipped||0),total=alp.total||0;
  const sources=[{name:l10n('dlb.alpaca'),key:'alpaca',on,title:on?l10n('dlb.alpacaPause'):l10n('dlb.alpacaResume')}];
  const detail=l10n('dlb.alpDetail',{y:alp.depthYears});
  us15={label:l10n('dlb.bar15m'),sources,pct:total?alp.percent??done/total*100:null,
   count:total?n(done)+' / '+n(total):'',live,state:live?l10n('dlb.st.running'):alp.status==='waiting'&&alp.retryAt?l10n('dlb.retryAt',{t:hhmm(alp.retryAt)}):STATE[alp.status]||alp.status||'',
   note:l10n('dlb.waitPick'),
   title:[live&&alp.symbol?l10n('dlb.now',{s:alp.symbol}):'',n(alp.rows)+l10n('dlb.barsUnit'),detail,alp.status==='error'?alp.errors?.at(-1)?.message:''].filter(Boolean).join(' · ')};
 }
 const alpDaily=s?.usDailySource==='alpaca';
 const y=alpDaily?s.alpacaDaily:s?.usDailySource==='toss'?null:s?.yahoo;
 const dailyName=alpDaily?l10n('dlb.alpaca'):l10n('dlb.yahoo');let us1d;
 if(y&&y.enabled!==false){const total=y.total||0,checked=Math.min(y.checked||0,total),finished=!['running','waiting'].includes(y.status)&&y.lastComplete,live=['running','waiting'].includes(y.status);
  // 3.2.92: after one full pass the history is on disk; a later pass only checks for the newest days, so it is shown as a check, not as missing data
  const had=!!y.lastComplete;
  us1d={label:l10n('dlb.barDaily'),sources:[{name:dailyName,key:alpDaily?'alpaca':'yahoo',on:alpDaily?!y.userPaused:true,title:l10n('dlb.dailyJob',{n:dailyName})}],pct:finished||had?100:total?checked/total*100:0,count:total?`${n(finished||had?total:checked)} / ${n(total)}`:'',live,
   state:y.userPaused?l10n('dlb.w.paused'):live&&had?l10n('dlb.w.latest')+' · '+n(checked)+'/'+n(total):live?l10n('dlb.st.running'):finished?l10n('dlb.doneAt',{t:new Date(y.lastComplete).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})}):(STATE[y.status]||y.status||''),title:(y.symbol&&live?l10n('dlb.now',{s:y.symbol})+' · ':'')+l10n('dlb.yahooTitle',{a:n(y.rows),b:n(y.updated),c:n(y.failed)})};}
 else if(lanes['1d|US']?.total)us1d=tossLane('1d|US',l10n('dlb.barDaily'));
 else if(s?.usDailySource==='toss')us1d={label:l10n('dlb.barDaily'),sources:[{name:l10n('dlb.toss')}],pct:null,note:l10n('dlb.fromToss')};
 else us1d={label:l10n('dlb.barDaily'),sources:[{name:l10n('dlb.yahoo'),key:'yahoo',on:false,title:l10n('dlb.yahooOn')}],pct:null,note:l10n('dlb.off')};
 const body=box.querySelector('.dlb-body');body.replaceChildren();
 if((s?.tossIpBlocked||s?.status==='error'&&/IP address not allowed/i.test(s.errors?.at(-1)?.message||'')))body.append(ipNote());
 const group=(title,rows)=>{const g=el('div','dlb-group');g.append(el('div','dlb-market',title),...rows.map(l=>row(l,onSource)));body.append(g);};
 // 3.3.7 (user): no Toss key and no Korean broker: Korean daily bars come from Yahoo (main: krYahooDaily); minute bars only when a chart opens
 const ky=s?.krYahoo,krYahoo=!tossKey&&!broker&&ky?.active;
 let kr1m=tossLane('1m|KR',l10n('dlb.bar1m')),kr1d=tossLane('1d|KR',l10n('dlb.barDaily'));
 // 3.3.7 (user): 국내 1분봉은 최근 2개월만 받는다(minute-gap). 2개월이 끊김 없이 차고 최근까지 받은 종목 수.
 const km=s?.krMinute;if(tossKey&&km?.total){const full=km.done>=km.total,pct=km.done/km.total*100,pctText=pct>0&&pct<1?'<1%':Math.floor(pct)+'%',live=!!km.running&&!!km.current;
  kr1m={label:l10n('dlb.bar1m2m',{d:km.windowDays||61}),sources:[{name:l10n('dlb.toss')}],pct,count:`${n(km.done)} / ${n(km.total)}`,live,
   state:full?l10n('dlb.w.done'):live?`${l10n('dlb.st.running')} ${pctText}`:km.auto===false?l10n('dlb.w.paused'):`${l10n('dlb.w.queued')} ${pctText}`,
   title:[live?l10n('dlb.now',{s:km.current}):'',km.waiting?l10n('dlb.krMinuteWaiting',{n:n(km.waiting)}):'',l10n('dlb.krMinuteTitle'),km.error||''].filter(Boolean).join('\n')};}
 if(krYahoo){kr1m={label:l10n('dlb.bar1m'),sources:[],pct:null,note:l10n('dlb.krYahooMinute'),derived:true};
  const total=ky.total||0,checked=Math.min(ky.checked||0,total),live=['running','waiting'].includes(ky.status),had=!!ky.lastComplete,finished=!live&&had;
  kr1d={label:l10n('dlb.barDaily'),sources:[{name:l10n('dlb.yahoo'),key:'yahoo',on:ky.enabled!==false,title:l10n('dlb.dailyJob',{n:l10n('dlb.yahoo')})}],pct:ky.enabled===false?null:finished||had?100:total?checked/total*100:0,note:ky.enabled===false?l10n('dlb.off'):'',count:total?`${n(finished||had?total:checked)} / ${n(total)}`:'',live,
   state:ky.enabled===false?l10n('dlb.w.paused'):live&&had?l10n('dlb.w.latest')+' · '+n(checked)+'/'+n(total):live?l10n('dlb.st.running'):finished?l10n('dlb.doneAt',{t:new Date(ky.lastComplete).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})}):(STATE[ky.status]||ky.status||''),
   title:(ky.symbol&&live?l10n('dlb.now',{s:ky.symbol})+' · ':'')+l10n('dlb.yahooTitle',{a:n(ky.rows),b:n(ky.updated),c:n(ky.failed)})+'\n'+l10n('dlb.krYahooTitle')};}
 group(l10n('dlb.kr'),[kr1m,derived(kr1m.pct!==null||kr1m.sources.length),kr1d]);
 group(l10n('dlb.us'),[us1m,us15,us1d]);
 if(macro){const m=macro.status;group(l10n('dlb.indicators'),[{label:l10n('dlb.macro'),sources:[{name:'FRED'}],pct:null,note:m?.running?l10n('dlb.st.running'):m?.series?l10n('dlb.macroNote',{n:m.series.length,t:new Date(m.at).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})})+(m.failed?.length?l10n('dlb.failedN',{n:m.failed.length}):''):'—'}]);}
 // 3.2.92: shares outstanding for the symbol search's market cap (trading value comes from the stored daily bars above)
 const f=s?.symbolFacts;if(f){const run=f.status==='running',total=f.total||0;
  group(l10n('dlb.facts'),[{label:l10n('dlb.capVolume'),sources:[{name:l10n('dlb.toss'),key:'facts',on:run,title:l10n('dlb.factsRefetch')}],
   pct:total?(run?f.checked/total*100:100):null,note:tossKey?l10n('dlb.waitPickFacts'):l10n('dlb.connectKey'),count:total?`${n(f.known)} / ${n(total)}`:'',live:run,
   state:run?l10n('dlb.st.running'):f.status==='error'?l10n('dlb.w.error'):f.at?l10n('dlb.doneAt',{t:new Date(f.at).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})}):l10n('dlb.w.queued'),
   title:l10n(f.known===1?'en103.ui.factsOne':'dlb.factsTitle',{n:n(f.known)})+(f.failed?l10n('dlb.failedN',{n:n(f.failed)}):'')+l10n('dlb.every6h')}]);}
 const live=[...body.querySelectorAll('.dlb-row.live')].length;
 box.querySelector('.dlb-total').textContent=live?l10n(live===1?'en103.ui.liveOne':'dlb.liveN',{n:live}):'';
}

// Shared PC / Android flow history. Values remain shares, with investor and program venues kept separate.
// 3.2.109 (user): per-stock flow no longer pops up; it is listed in the flow tab, one card per stock and data day (the newest
// numbers, with how many updates arrived). Only 특이 수급동향 (row.unusual, see flow-signal.mjs) shows a popup card.
// Styles live in flow-history.css (so the light style is generated from them).
import {t as l10n,uiLocale,language} from './i18n.mjs';
import {flowAmounts,wonText} from './flow-signal.mjs';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lang=()=>language==='en'?'en':'ko';
const num=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?null:Number(v);
const number=v=>{const n=num(v);return n===null?'—':(n>0?'+':'')+n.toLocaleString(uiLocale());};
const sideClass=v=>{const n=num(v);return n===null||n===0?'':n>0?'fh-buy':'fh-sell';};
const when=v=>{const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString(uiLocale(),{hour12:false}):'';};
const clock=v=>{const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit',hour12:false}):'';};
export function recordFromAlarm(body,event={}){
 if(body.interval!=='flow')return null;
 return {id:String(body.historyId||'relay-'+event.id),provider:body.provider||'toss',symbol:String(body.symbol||''),...(body.name?{name:String(body.name)}:{}),title:String(body.title||l10n('fh.title')),message:String(body.text||body.message||''),date:String(body.time||''),receivedAt:Number(event.ts)||Date.now(),flow:body.flow||null,...(body.unusual?{unusual:body.unusual}:{})};
}
export function mergeFlowRecords(current,incoming,limit=1000){
 const rows=new Map();for(const r of [...current,...incoming])if(r&&r.id&&r.symbol)rows.set(String(r.id),r);
 return [...rows.values()].sort((a,b)=>(Number(b.receivedAt)||0)-(Number(a.receivedAt)||0)).slice(0,limit);
}
let nameLookup=null;
export function setFlowNameLookup(fn){nameLookup=typeof fn==='function'?fn:null;}
const nameOf=row=>{if(row?.name)return row.name;try{const n=nameLookup?.(row?.symbol);return n&&n!==row?.symbol?n:'';}catch{return '';}};
const source=row=>row?.unusual?'':String(row?.title||'').replace(/^.*?·\s*/,'').trim();   // the unusual title is the alert, not a source   // '수급 자료 도착 · 토스증권 · 국내' -> '토스증권 · 국내'
const priceOf=row=>num(row?.flow?.price)??num(row?.unusual?.price);
const dataDate=row=>row?.flow?.investor?.date||row?.flow?.program?.date||row?.date||'';
const provisional=row=>!!(row?.flow?.investor?.provisional||row?.flow?.program?.provisional);
const sideTitle=u=>l10n(u?.side==='sell'?'fs.pairSell':'fs.pairBuy');
// one group per stock and data day: the newest record, every record (oldest last), and whether any was unusual
function groupRows(rows){
 const groups=new Map();
 for(const r of rows){const k=r.symbol+'|'+dataDate(r),g=groups.get(k);if(!g)groups.set(k,{key:k,row:r,rows:[r],unusual:r.unusual?r:null});else{g.rows.push(r);if((Number(r.receivedAt)||0)>(Number(g.row.receivedAt)||0))g.row=r;if(r.unusual&&!g.unusual)g.unusual=r;}}
 return [...groups.values()].sort((a,b)=>(Number(b.row.receivedAt)||0)-(Number(a.row.receivedAt)||0));
}
const stat=(label,shares,won)=>'<div class="fh-stat"><span>'+esc(label)+'</span><b class="'+sideClass(shares)+'">'+esc(number(shares))+'<small>'+esc(l10n('fh.shares'))+'</small></b>'+(won===null||won===undefined?'':'<em class="'+sideClass(won)+'">≈ '+esc(wonText(won,lang()))+'</em>')+'</div>';
function card(g){
 const r=g.row,f=r.flow||{},inv=f.investor||{},won=flowAmounts(f,priceOf(r))||{},name=nameOf(r);
 const b=document.createElement('button');b.type='button';b.className='fh-card'+(g.unusual?' fh-hot':'');
 b.innerHTML='<div class="fh-top"><strong>'+esc(name||r.symbol)+'</strong>'+(name?'<span class="fh-code">'+esc(r.symbol)+'</span>':'')+
  (g.unusual?'<em class="fh-tag '+(g.unusual.unusual.side==='sell'?'fh-sell':'fh-buy')+'">'+esc(sideTitle(g.unusual.unusual))+'</em>':'')+
  '<time>'+esc(clock(r.receivedAt))+(g.rows.length>1?' · '+esc(l10n('fs.updates',{n:g.rows.length})):'')+'</time></div>'+
  '<div class="fh-stats">'+stat(l10n('fh.foreign'),inv.foreign,won.foreign)+stat(l10n('fh.institution'),inv.institution,won.institution)+stat(l10n('fh.individual'),inv.individual,won.individual)+stat(l10n('fs.program'),f.program?.total,won.program)+'</div>'+
  '<div class="fh-foot">'+esc(dataDate(r))+' · '+esc(provisional(r)?l10n('fh.prov'):l10n('fh.final'))+(source(r)?' · '+esc(source(r)):'')+'</div>';
 b.onclick=()=>openFlowDetails(r,g.rows);return b;
}
export function renderFlowHistory(host,rows,limit=30){
 if(!host)return;host.replaceChildren();
 const groups=groupRows(rows);
 if(!groups.length){const p=document.createElement('p');p.className='fh-meta';p.textContent=l10n('fs.empty');host.append(p);return;}
 let lastDay='';
 for(const g of groups.slice(0,limit)){
  const d=new Date(Number(g.row.receivedAt)||0),day=Number.isFinite(d.getTime())?d.toLocaleDateString(uiLocale(),{month:'long',day:'numeric',weekday:'short'}):'';
  if(day&&day!==lastDay){lastDay=day;const h=document.createElement('div');h.className='fh-day';h.textContent=day;host.append(h);}
  host.append(card(g));
 }
 if(groups.length>limit){const more=document.createElement('button');more.type='button';more.className='fh-more';more.textContent=l10n('fh.more',{n:groups.length});more.onclick=()=>renderFlowHistory(host,rows,limit+30);host.append(more);}
}
function details(row,same=[]){
 const f=row.flow||{},inv=f.investor,pro=f.program,won=flowAmounts(f,priceOf(row))||{},name=nameOf(row),hasWon=priceOf(row)!==null;
 const tr=(label,shares,amount)=>'<tr><th>'+esc(label)+'</th><td class="'+sideClass(shares)+'">'+esc(number(shares))+'</td>'+(hasWon?'<td class="'+sideClass(amount)+'">'+esc(amount===null||amount===undefined?'—':wonText(amount,lang()))+'</td>':'')+'</tr>';
 const head=l=>'<tr><th>'+esc(l)+'</th><th>'+esc(l10n('fs.sharesHead'))+'</th>'+(hasWon?'<th>'+esc(l10n('fs.wonHead'))+'</th>':'')+'</tr>';
 const u=row.unusual||same.find(r=>r.unusual)?.unusual;
 let html='<div class="fh-name"><strong>'+esc(name||row.symbol)+'</strong>'+(name?'<span class="fh-code">'+esc(row.symbol)+'</span>':'')+'</div>'+
  '<p class="fh-meta">'+esc(dataDate(row))+' · '+esc(provisional(row)?l10n('fh.prov'):l10n('fh.final'))+(source(row)?' · '+esc(source(row)):'')+' · '+esc(l10n('fh.received'))+' '+esc(when(row.receivedAt))+'</p>'+
  (u?'<p class="fh-banner '+(u.side==='sell'?'fh-sell':'fh-buy')+'">'+esc(l10n('fs.badge'))+' · '+esc(sideTitle(u))+' · '+esc(l10n('fh.total'))+' '+esc(wonText(u.total,lang()))+'</p>':'');
 if(inv)html+='<h4>'+esc(l10n('fh.investorNet'))+' <small>'+esc(f.venue?.investor||'KRX+NXT')+'</small></h4><table class="fh-table">'+head('')+tr(l10n('fh.foreign'),inv.foreign,won.foreign)+tr(l10n('fh.institution'),inv.institution,won.institution)+tr(l10n('fh.individual'),inv.individual,won.individual)+'</table>';
 if(pro)html+='<h4>'+esc(l10n('fh.programNet'))+' <small>'+esc(f.venue?.program||'KRX')+'</small></h4><table class="fh-table">'+head('')+tr(l10n('fh.arbitrage'),pro.arbitrage,null)+tr(l10n('fh.nonArbitrage'),pro.nonArbitrage,null)+tr(l10n('fh.total'),pro.total,won.program)+'</table>';
 if(!inv&&!pro&&row.message)html+='<p>'+esc(row.message)+'</p>';
 const steps=same.filter(r=>r.flow).sort((a,b)=>(Number(a.receivedAt)||0)-(Number(b.receivedAt)||0));
 if(steps.length>1){html+='<h4>'+esc(l10n('fs.timeline'))+' <small>'+esc(l10n('fh.shares'))+'</small></h4><div class="fh-scroll"><table class="fh-table fh-steps"><tr><th>'+esc(l10n('fs.time'))+'</th><th>'+esc(l10n('fh.foreign'))+'</th><th>'+esc(l10n('fh.institution'))+'</th><th>'+esc(l10n('fs.program'))+'</th></tr>'+
  steps.slice(-40).reverse().map(r=>'<tr'+(r.unusual?' class="fh-hotrow"':'')+'><th>'+esc(clock(r.receivedAt))+'</th><td class="'+sideClass(r.flow.investor?.foreign)+'">'+esc(number(r.flow.investor?.foreign))+'</td><td class="'+sideClass(r.flow.investor?.institution)+'">'+esc(number(r.flow.investor?.institution))+'</td><td class="'+sideClass(r.flow.program?.total)+'">'+esc(number(r.flow.program?.total))+'</td></tr>').join('')+'</table></div>';}
 return html+'<p class="fh-meta">'+esc(l10n('fh.snapshot'))+(hasWon?' '+esc(l10n('fs.estimate')):'')+'</p>';
}
export function openFlowDetails(row,same=[]){
 const d=document.createElement('dialog');d.className='fh-dialog';
 const name=nameOf(row);
 d.innerHTML='<div class="fh-heading hd-head"><h3>'+esc(l10n('fs.detailTitle',{name:name||row.symbol}))+'</h3><button type="button" aria-label="'+esc(l10n('ui.94b7dba15907'))+'">×</button></div>'+details(row,same);
 d.querySelector('button').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
// 특이 수급동향 card (bottom right). Stays until closed; at most three at once (the oldest goes).
export function showUnusualFlowPopup(row){
 const u=row?.unusual;if(!u)return;
 let host=document.querySelector('#flowPopups');if(!host){host=document.createElement('div');host.id='flowPopups';host.setAttribute('aria-live','polite');document.body.append(host);}
 const name=nameOf(row),inv=row.flow?.investor||{},change=num(u.change),side=u.side==='sell'?'fu-sell':'fu-buy';
 const card=document.createElement('section');card.className='fu-card '+side;card.dataset.symbol=row.symbol;
 card.innerHTML='<div class="fu-head"><span class="fu-badge">'+esc(l10n('fs.badge'))+'</span><strong>'+esc(sideTitle(u))+'</strong><time>'+esc(u.at||clock(row.receivedAt))+(inv.provisional?' · '+esc(l10n('fh.prov')):'')+'</time><button class="fu-close" type="button" aria-label="'+esc(l10n('fh.popClose'))+'">×</button></div>'+
  '<div class="fu-name"><strong>'+esc(name||row.symbol)+'</strong>'+(name?'<span class="fh-code">'+esc(row.symbol)+'</span>':'')+(change===null?'':'<em class="'+(change>0?'fh-buy':change<0?'fh-sell':'')+'">'+esc((change>0?'+':'')+change.toFixed(2)+'%')+'</em>')+'</div>'+
  '<div class="fu-rows"><span>'+esc(l10n('fh.foreign'))+'</span><b class="'+sideClass(u.foreign)+'">'+esc(wonText(u.foreign,lang()))+'</b><span>'+esc(l10n('fh.institution'))+'</span><b class="'+sideClass(u.institution)+'">'+esc(wonText(u.institution,lang()))+'</b><span>'+esc(l10n('fh.total'))+'</span><b class="fu-total '+sideClass(u.total)+'">'+esc(wonText(u.total,lang()))+'</b></div>'+
  '<p class="fu-note">'+esc(l10n('fs.note'))+'</p><button class="fu-detail" type="button">'+esc(l10n('fh.popDetail'))+'</button>';
 const remove=()=>card.remove();card.querySelector('.fu-close').onclick=remove;card.querySelector('.fu-detail').onclick=()=>{openFlowDetails(row,[row]);remove();};
 host.append(card);while(host.children.length>3)host.firstElementChild.remove();
}

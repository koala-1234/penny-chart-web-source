import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
import {KOREA_SYMBOLS} from './korea-symbols.mjs';
import {call} from './toss-feed.mjs';
export function initKorea({openSymbol}){
 const $=id=>document.querySelector(id);let calendarGeneration=0;
 for(const symbol of ['KOSPI','KOSDAQ']){const button=document.createElement('button');button.textContent=symbol==='KOSPI'?l10n("menus.7d7ac2fbbb2c"):l10n("menus.1502db92b02b");button.onclick=async()=>{try{if(!['toss','sample'].includes($('#mode').value))throw Error(l10n("menus.d713c0314e71"));await openSymbol({symbol,exchange:'KRX'});$('#koreaDialog').close();}catch(e){$('#koreaStatus').textContent=e.message;}};$('#koreaPopular').append(button);}
 const render=()=>{
  const q=$('#koreaSearch').value.trim().toUpperCase(),market=$('#koreaMarket').value;
  const rows=KOREA_SYMBOLS.filter(s=>(market==='all'||s.exchange===market)&&(!q||s.symbol.includes(q)||s.name.toUpperCase().includes(q)));
  $('#koreaCount').textContent=rows.length+l10n("menus.383acb2ecdaa");$('#koreaRows').replaceChildren();
  for(const s of rows.slice(0,80)){const button=document.createElement('button');button.className='korea-stock';button.textContent=s.name+' · '+s.symbol;const exchange=document.createElement('small');exchange.textContent=s.exchange+' · KRW';button.append(exchange);button.onclick=async()=>{try{await openSymbol(s);$('#koreaDialog').close();}catch(e){$('#koreaStatus').textContent=e.message;}};$('#koreaRows').append(button);}
 };
 async function showCalendar(){const gen=++calendarGeneration;$('#koreaStatus').textContent=l10n("ui.ac0ac5f4222e");try{const now=new Date(Date.now()+9*3600000).toISOString().slice(0,10),data=await call('getSessionCalendar',{market:'KR',date:now});if(gen!==calendarGeneration)return;const day=data.today;const r=day?.integrated?.regularMarket;const time=s=>new Intl.DateTimeFormat(uiLocale(),{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(s));$('#koreaStatus').textContent=day?.date+' · '+(r?l10n("menus.8c0c34607d38")+time(r.startTime)+'–'+time(r.endTime):l10n("ui.e7f7bad54bc8"))+(day?.integrated?.afterMarket?l10n("menus.bc9635aec740")+time(day.integrated.afterMarket.endTime)+l10n("menus.305f73c65eb4"):'');}catch{}}
 if($('#openKorea'))$('#openKorea').onclick=()=>{$('#optionsDialog').close();render();$('#koreaDialog').showModal();$('#koreaSearch').focus();void showCalendar();};$('#closeKorea').onclick=()=>$('#koreaDialog').close();$('#koreaSearch').oninput=render;$('#koreaMarket').onchange=render;
 for(const s of ['005930','000660','005380','035420','068270','069500']){const stock=KOREA_SYMBOLS.find(r=>r.symbol===s);if(!stock)continue;const button=document.createElement('button');button.textContent=stock.name;button.onclick=async()=>{try{await openSymbol(stock);$('#koreaDialog').close();}catch(e){$('#koreaStatus').textContent=e.message;}};$('#koreaPopular').append(button);}
}

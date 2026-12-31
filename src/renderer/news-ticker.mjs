import {t as l10n} from "./i18n.mjs";
// Breaking-news cell: a siren icon, then headlines (FinancialJuice + CNBC + Hankyung) crawling slowly to the left, one after another.
// Smooth on purpose: the compositor animates one element (Web Animations, no per-frame JavaScript); it pauses on hover, when the window is hidden or sleeping.
// With "reduce motion" on, the headlines are shown one at a time instead of crawling.
import {mergeNews} from './news-merge.mjs';
import {iconHtml} from './icons.mjs';
const REFRESH_MS=300000,SPEED=38,SHOW_MS=7000; // px per second
const cache={global:null,korea:null,fj:null,at:0,promise:null};
window.__pennyNewsCache=cache; // exposed for the verification suite
async function load(force=false){
 if(!force&&cache.at&&Date.now()-cache.at<REFRESH_MS)return cache;
 if(cache.promise)return cache.promise;
 cache.promise=(async()=>{
  const get=async market=>{try{const r=await window.tossDesk.stockNews({market,force});return r.ok?r.data.items:null;}catch{return null;}};
  const [g,k,f]=await Promise.all([get('US'),get('KR'),get('FJ')]);
  if(g)cache.global=g;if(k)cache.korea=k;if(f)cache.fj=f;cache.at=Date.now();cache.promise=null;return cache;
 })();
 return cache.promise;
}
export const loadNews=load;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export function startNewsLine(el,cell){
 el.classList.add('news-line-cell');el.textContent='';
 const siren=document.createElement('span');siren.className='news-siren';siren.innerHTML=iconHtml('siren');siren.title=l10n("ui.93e31d35feb8");siren.setAttribute('aria-hidden','true');
 const view=document.createElement('div');view.className='news-view';const track=document.createElement('div');track.className='news-track';view.append(track);
 el.append(siren,view);
 const scope=cell?.scope||'mixed';
 let items=[],half=0,hover=false,alive=true,idx=0,showTimer=0,anim=null;
 const item=n=>{const s=document.createElement('span');s.className='news-item'+(n.urgent?' urgent':'');s.dataset.url=n.url||'';s.title=(n.region==='korea'?l10n("menus.900e95b6971a"):l10n("ui.98a07411ea35"))+' · '+n.source+l10n("menus.e940048eab22");
  const b=document.createElement('b');b.className='news-tag'+(n.urgent?' urgent':'');b.textContent=n.urgent?l10n("ui.1838bf1eb03c"):n.region==='korea'?l10n("menus.900e95b6971a"):l10n("ui.98a07411ea35");s.append(b,document.createTextNode(n.title));return s;};
 const dot=()=>{const d=document.createElement('i');d.className='news-dot';d.textContent='◆';return d;};
 const message=text=>{anim?.cancel();anim=null;track.replaceChildren();track.style.transform='none';const s=document.createElement('span');s.className='news-item';s.textContent=text;track.append(s);half=0;};
 function build(){
  if(!items.length){message(cache.at?l10n("menus.ebb752ca8db9"):l10n("menus.b075ab0c6058"));return;}
  if(reduced()){anim?.cancel();anim=null;idx=0;showOne();return;}
  clearTimeout(showTimer);
  const set=()=>items.flatMap(n=>[item(n),dot()]);
  track.replaceChildren(...set(),...set());half=track.scrollWidth/2||1;
  anim?.cancel();track.style.transform='';
  // one lap = the width of one copy of the list; the second copy makes the loop seamless
  anim=track.animate([{transform:'translateX(0)'},{transform:'translateX('+(-half)+'px)'}],{duration:Math.max(4000,half/SPEED*1000),iterations:Infinity,easing:'linear'});gate();
 }
 function showOne(){ // reduced-motion fallback
  clearTimeout(showTimer);if(!alive||!el.isConnected)return;
  if(hover||document.hidden||window.backgroundRendering?.sleeping){showTimer=setTimeout(showOne,1000);return;}
  const n=items[idx++%items.length];track.replaceChildren(item(n));track.style.transform='none';showTimer=setTimeout(showOne,SHOW_MS);
 }
 // siren blinks about twice a second; the crawl timer only runs while there are headlines to move
 const sirenTimer=setInterval(()=>{if(!alive||!el.isConnected){stop();return;}if(!document.hidden)siren.classList.toggle('on');},640);
 // pause while hovered / hidden / sleeping; the animation itself costs no JavaScript per frame
 const gate=()=>{if(!anim)return;const should=!(hover||document.hidden||window.backgroundRendering?.sleeping);if(should&&anim.playState!=='running')anim.play();else if(!should&&anim.playState==='running')anim.pause();};
 const gateTimer=setInterval(()=>{if(!alive||!el.isConnected){stop();return;}gate();},500);
 function stop(){alive=false;clearInterval(sirenTimer);clearInterval(gateTimer);anim?.cancel();clearInterval(again);clearTimeout(showTimer);}
 const again=setInterval(()=>{if(alive&&el.isConnected)void refresh();},REFRESH_MS);
 async function refresh(){const c=await load();items=mergeNews({global:c.global,korea:c.korea,fj:c.fj},scope);build();}
 view.addEventListener('pointerenter',()=>{hover=true;gate();});view.addEventListener('pointerleave',()=>{hover=false;gate();});
 view.addEventListener('click',e=>{const s=e.target.closest('.news-item');if(s?.dataset.url)void window.tossDesk.stockNewsOpen(s.dataset.url);});
 void refresh();
 return {stop};
}

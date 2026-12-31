import {t as l10n} from "./i18n.mjs";
// Small status badge at the top right of the chart area:  "A · 82 | 눌림 진입".  Click: details (components, reasons, levels, 매물대, 미너비니 7항목).
// Right-click: hide. Shown again by the "자리 판정 표시" toolbar icon / shortcut. Computed from the active chart's bars every few seconds.
import {evaluate,PRESETS} from './setup-engine.mjs';
import {load as loadConfig,save as saveConfig,engineOptions} from './setup-config.mjs';
const KEY='desk.setupBadge';
const read=(k,d)=>{try{return localStorage.getItem(k)??d;}catch{return d;}},write=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const NAMES={trend:l10n("ui.15a7742a7a6a"),mtf:l10n("ui.16f737fdd27b"),momentum:l10n("ui.e88570470e7b"),volume:l10n("ui.bb90bb9c9ccd"),structure:l10n("ui.090a643c3c09"),volatility:l10n("ui.dd3bbdd8cfc0")};
const TONE={breakout:'up',pullback:'up',trend:'up',setup:'up',base:'up',overheated:'warn',weakening:'warn',breakdown:'down',downtrend:'down',range:'flat',insufficient:'flat'};
export function initSetupBadge(){
 if(window.setupBadge)return window.setupBadge;
 const badge=el('button','setup-badge');badge.type='button';badge.id='setupBadge';badge.hidden=true;badge.setAttribute('aria-haspopup','dialog');
 let shown=read(KEY,'on')!=='off',panel=null,last=null;
 const host=()=>document.querySelector('#terminal')||document.body;
 function compute(){
  if(window.backgroundRendering?.sleeping||document.hidden)return;
  const w=window.grid?.active?.()?.widget;if(!w||w.isDestroyed){badge.hidden=true;return;}
  /* no score for macro charts (VIX, bonds, rates); coins are scored like the 기술판정 bubble */
  {const sym=w.symbol?.()||'';if(w.exchange?.()==='MACRO'&&!/USDT$|^KRW-|-USD$/.test(sym)){last=null;badge.hidden=true;closePanel();return;}}
  let r;try{r=evaluate(w.series.getData(),engineOptions(loadConfig()));}catch{r={ok:false};}
  r.interval=w.interval?.()||'';
  last=r;paint();if(panel)paintPanel();
 }
 function paint(){
  badge.hidden=!shown||!last||!!window.pennyAssistant;if(!last)return;
  if(!last.ok){badge.textContent=l10n("ui.1656635b44d8");badge.dataset.tone='flat';badge.title=last.reason||'';return;}
  const daily=/^(1d|1D|D)$/.test(last.interval||'1d');badge.classList.toggle('daily-only',!daily);
  badge.textContent=(daily?'':l10n("ui.8e8e2942533f"))+(last.grade?last.grade+' · '+last.score+l10n("ui.d3ce2d28427e"):'')+'  |  '+last.state;badge.dataset.tone=TONE[last.stateCode]||'flat';badge.title=(daily?'':l10n("ui.08f6ab97f164")+last.interval+l10n("ui.00e598525fdc"))+l10n("ui.ae91988a9220");
 }
 function closePanel(){panel?.remove();panel=null;}
 function paintPanel(){
  if(!panel||!last)return;panel.replaceChildren();
  const head=el('div','sb-head');head.append(el('strong',null,l10n("ui.e62a8e642e4a")));
  const sel=el('select','sb-preset');for(const [k,v]of Object.entries(PRESETS))sel.add(new Option(v.name,k));sel.value=loadConfig().preset;sel.setAttribute('aria-label',l10n("ui.a4310cb7932a"));sel.onchange=()=>{const c=loadConfig();c.preset=sel.value;saveConfig(c);};
  const x=el('button','sb-x','×');x.type='button';x.setAttribute('aria-label',l10n("ui.94b7dba15907"));x.onclick=closePanel;head.append(sel,x);panel.append(head);
  if(!last.ok){panel.append(el('p','sb-note',last.reason));return;}
  panel.append(el('div','sb-big',(last.grade||'-')+' · '+last.score+l10n("ui.553c333d1e9b")+last.state),el('p','sb-note',last.stateReasons.join(' · ')));
  const bars=el('div','sb-bars');for(const [k,c]of Object.entries(last.components)){const row=el('div','sb-row');row.append(el('span',null,(c.name||NAMES[k])+' ('+c.weight+')'));const bar=el('i');bar.style.setProperty('--v',c.score==null?0:c.score);const val=el('b',null,c.score==null?'—':String(c.score));row.append(bar,val);bars.append(row);}panel.append(bars);
  const L=last.levels;if(L)panel.append(el('p','sb-note',l10n("ui.d441b913b573")+L.resistance+l10n("ui.7af55fcb8965")+L.support+l10n("ui.34d7dfc4f320")+L.ema20+l10n("ui.de1fdefa0bda")+L.ema50+l10n("ui.21d5135ed95d")+L.invalidation));
  const vp=last.volumeProfile;if(vp)panel.append(el('p','sb-note',l10n("ui.708510f0c22f")+vp.poc+l10n("ui.a261f3a08a76")+vp.valueAreaLow+' ~ '+vp.valueAreaHigh+(vp.nearestAbove?l10n("ui.14198cefde8e")+vp.nearestAbove.price:'')+(vp.nearestBelow?l10n("ui.acfe14450625")+vp.nearestBelow.price:'')));
  const t=last.trendTemplate;panel.append(el('p','sb-note',t.available?l10n("ui.e3a1bd1d9f48")+t.passed+'/'+t.total+(t.shortHistory?l10n("ui.56b940e5d34b"):'')+l10n("ui.ff147e7fbc6f"):l10n("ui.07e88ec5f00e")+t.reason));
  if(last.missingComponents.length)panel.append(el('p','sb-note',l10n("ui.a634ea8efd79")+last.missingComponents.map(k=>last.components[k]?.name||NAMES[k]).join(', ')+l10n("ui.84bd1f7afd4a")));
  panel.append(el('p','sb-foot',l10n("ui.8f0d4ffcf26e")));
 }
 badge.onclick=e=>{e.stopPropagation();if(panel){closePanel();return;}panel=el('div','setup-panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-label',l10n("ui.ccd58a6039ad"));host().append(panel);paintPanel();};
 badge.oncontextmenu=e=>{e.preventDefault();set(false);};
 document.addEventListener('pointerdown',e=>{if(panel&&!panel.contains(e.target)&&e.target!==badge)closePanel();},true);
 function set(on){shown=on;write(KEY,on?'on':'off');window.dispatchEvent(new CustomEvent('setup:visibility',{detail:on}));if(!on)closePanel();paint();if(on)compute();}
 document.addEventListener('setup:config',compute);
 host().append(badge);setInterval(compute,4000);setTimeout(compute,1500);
 window.setupBadge={toggle:()=>set(!shown),set,get shown(){return shown;},refresh:compute,get last(){return last;}};
 return window.setupBadge;
}

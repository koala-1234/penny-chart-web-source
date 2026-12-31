import {t as l10n} from './i18n.mjs';
// Ways into the big backtest window (backtest-lab) from the main window. Everything lives here so the main code only needs
// `import './backtest-lab-entry.mjs'` and window.tossDesk.openBacktestLab (preload, ipc 'backtest-lab:open').
//   · toolbar / menu: window.backtestLabEntry.fromActiveChart() — the active chart's indicator with buy / sell alerts is pre-picked
//   · an indicator's settings dialog: "여러 종목 백테스트" next to 기본값 / 취소 / 확인 (saved Pine scripts with alertcondition)
//   · the bookmark list header: sends the symbols shown right now (a bookmark group, a tag filter or 전체)
//   · the small backtest sub-tab: "여러 종목으로" opens the big window with the same chart's indicator
//   · the screener window (imported by screener.mjs): "결과 백테스트" sends the picked rows, or all results
const SCRIPTS_KEY='desktop.scripts.v1';
const say=t=>{const s=document.querySelector('#status');if(s)s.textContent=t;};

export async function openBacktestLab(preset){
 const open=window.tossDesk?.openBacktestLab;if(typeof open!=='function'){say(l10n('backtestLab.188'));return false;}
 try{const r=await open(preset||undefined);if(r&&r.ok===false)throw Error(r.error?.message||l10n('backtestLab.189'));return true;}catch(e){say(e.message);return false;}
}
// chart indicator id -> the lab's id, only for indicators that can give buy / sell signals
export function labIndicatorId(indicatorId){
 const m=/^script-(.+)$/.exec(String(indicatorId||''));if(!m)return null;
 let saved=[];try{saved=JSON.parse(localStorage.getItem(SCRIPTS_KEY)||'[]');}catch{}
 const s=saved.find(x=>x&&String(x.id)===m[1]);return s&&s.lang==='pine'&&/alertcondition\s*\(/.test(s.code||'')?'script:'+s.id:null;
}
const indicatorsOf=widget=>{try{return widget?.chart?.indicators?.()||[];}catch{return [];}};
const activeWidget=()=>{try{return window.grid?.active?.()?.widget||null;}catch{return null;}};
function pickFrom(widget){for(const ind of indicatorsOf(widget)){const id=labIndicatorId(ind.indicatorId);if(id)return id;}return null;}
export function fromActiveChart(){const indicator=pickFrom(activeWidget());return openBacktestLab(indicator?{indicator}:null);}

// settings dialog of an indicator: match its title ("<name> 설정") with the indicators on the charts
function decorateSettings(dialog){
 if(dialog.querySelector('.bt-lab-open'))return;
 const title=(dialog.querySelector('.oac-dialog__title')?.textContent||'').replace(/\s*설정\s*$/,'').trim(),foot=dialog.querySelector('.oac-dialog__foot');if(!title||!foot)return;
 const cells=[activeWidget(),...(window.grid?.cells?.()||[]).map(c=>c.widget)];let id=null;
 for(const w of cells){const ind=indicatorsOf(w).find(i=>i.name===title);if(ind){id=labIndicatorId(ind.indicatorId);break;}}
 if(!id)return;
 const b=document.createElement('button');b.type='button';b.className='oac-btn bt-lab-open';b.textContent=l10n('backtestLab.190');b.title=l10n('backtestLab.191');
 b.style.marginRight='auto';
 b.onclick=()=>{[...foot.querySelectorAll('.oac-btn')].find(x=>x.textContent.trim()===l10n('backtestLab.192'))?.click();void openBacktestLab({indicator:id});};
 foot.prepend(b);
}
// bookmark rows (right-click menu): the chosen symbols, or every row on screen
function backtestSymbols(symbols,label){
 if(!symbols.length){say(l10n('backtestLab.195'));return;}
 const indicator=pickFrom(activeWidget());void openBacktestLab({symbols,label:(l10n('backtestLab.15')+(label||l10n('backtestLab.196'))).slice(0,40),...(indicator?{indicator}:{})});
}
// the small backtest sub-tab stays the simple one; offer the step up
function decorateSubTab(){
 const tab=document.querySelector('#backtestTab');if(!tab||tab.querySelector('.bt-lab-more'))return;
 const b=document.createElement('button');b.type='button';b.className='bt-lab-more';b.textContent=l10n('backtestLab.197');
 b.title=l10n('backtestLab.198');
 b.onclick=()=>void fromActiveChart();
 tab.prepend(b);
}
// screener window (same preload): the picked rows, or every result when nothing is picked
function decorateScreener(){
 const csv=document.querySelector('nav.tabs #exportCsv');if(!csv||csv.parentElement.querySelector('.bt-lab-screener'))return;
 const b=document.createElement('button');b.type='button';b.className='ghost bt-lab-screener';b.textContent=l10n('backtestLab.199');b.title=l10n('backtestLab.200');
 b.onclick=()=>{const rows=[...document.querySelectorAll('#results [data-symbol]')],picked=rows.filter(r=>r.classList.contains('picked')),use=picked.length?picked:rows;
  const symbols=[...new Set(use.map(r=>r.dataset.symbol))];if(!symbols.length){say(l10n('backtestLab.201'));return;}
  void openBacktestLab({symbols,label:picked.length?l10n('backtestLab.202'):l10n('backtestLab.203')});};
 csv.before(b);
}
// the engine attaches the dialog first and fills its title / buttons right after, so look once the frame settles
function scan(root){
 const found=root.classList?.contains('oac-indset')?[root]:[...(root.querySelectorAll?.('.oac-indset')||[])];
 for(const d of found)for(const ms of [0,120])setTimeout(()=>{if(d.isConnected)decorateSettings(d);},ms);
}
function install(){
 const style=document.createElement('style');style.textContent=`
.bt-lab-more{display:block;width:calc(100% - 24px);margin:10px 12px 0;height:30px;border:1px solid #4a4a4a;border-radius:6px;background:#242424;color:#e6e6e6;font-size:12.5px;cursor:pointer}
.bt-lab-more:hover{background:#2e2e2e}`;
 document.head.append(style);
 decorateSubTab();decorateScreener();scan(document.body);
 // dialogs and the sub-tab are created later; only element nodes are looked at
 new MutationObserver(list=>{for(const m of list)for(const n of m.addedNodes)if(n.nodeType===1){scan(n);if(n.id==='backtestTab'||n.querySelector?.('#backtestTab'))decorateSubTab();}})
  .observe(document.body,{childList:true,subtree:true});
}
window.backtestLabEntry={open:openBacktestLab,fromActiveChart,symbols:backtestSymbols};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();

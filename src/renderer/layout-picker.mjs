import {t as l10n} from "./i18n.mjs";
// Chart split picker (TradingView-style): hover a 4×4 grid to choose rows × columns, click to apply; the sync switches
// on the right link symbol / interval / crosshair / time axis / chart type across the split charts.
import {changeChartLinks,openLinkDrawer} from './link-settings.mjs';
const SYNC=[['symbol',l10n("ui.dfa8d7c91e2b")],['interval',l10n("ui.c2cf7996cbae")],['crosshair',l10n("ui.8ff0ae92b45d")],['time',l10n("ui.05c4f43748cf")],['chartType',l10n("ui.985f5de4c331")]];
let pop=null,owner=null;
function close(){pop?.remove();pop=null;owner?.setAttribute('aria-expanded','false');owner=null;}
export function openLayoutPicker(anchor){
 if(pop&&owner===anchor){close();return;}close();
 const grid=window.grid;if(!grid)return;
 const cur=grid.layout(),rows=cur.rows||1,cols=cur.columns||1;
 pop=document.createElement('div');pop.className='layout-picker';pop.setAttribute('role','dialog');pop.setAttribute('aria-label',l10n("ui.3c0be85e6bfb"));owner=anchor;anchor.setAttribute('aria-expanded','true');
 const left=document.createElement('div');left.className='lp-left';left.innerHTML=`<div class="lp-title">${l10n("ui.380a547835c5")} <span class="lp-size"></span></div>`;
 const cells=document.createElement('div');cells.className='lp-cells';const size=left.querySelector('.lp-size');
 const paint=(r,c)=>{for(const b of cells.children){const on=+b.dataset.r<r&&+b.dataset.c<c;b.classList.toggle('on',on);}size.textContent=r+' × '+c+(r*c>1?l10n("ui.9cc26ab834d9")+r*c+l10n("ui.11600c9ada77"):'');};
 for(let r=0;r<4;r++)for(let c=0;c<4;c++){const b=document.createElement('button');b.type='button';b.dataset.r=r;b.dataset.c=c;b.setAttribute('aria-label',(r+1)+l10n("ui.22ad3158cb0a")+(c+1)+l10n("ui.cfc1e124a640"));
  b.onmouseenter=b.onfocus=()=>paint(r+1,c+1);b.onclick=()=>{grid.setPreset((r+1)+'x'+(c+1));window.desktopUI?.save?.();close();};cells.append(b);}
 cells.onmouseleave=()=>paint(rows,cols);left.append(cells);paint(rows,cols);
 const right=document.createElement('div');right.className='lp-right';right.innerHTML=`<div class="lp-title">${l10n("ui.e7665a58ae16")}</div>`;
 const links=grid.linkOptions();
 for(const [key,label] of SYNC){if(typeof links[key]!=='boolean')continue;const row=document.createElement('label');row.className='lp-sync';const input=document.createElement('input');input.type='checkbox';input.setAttribute('role','switch');input.checked=links[key];
  input.onchange=()=>{changeChartLinks(grid,{[key]:input.checked});for(const el of right.querySelectorAll('input'))el.checked=grid.linkOptions()[el.dataset.linkKey];};input.dataset.linkKey=key;row.append(document.createTextNode(label),input);right.append(row);}
 const settings=document.createElement('button');settings.type='button';settings.className='lp-link-settings';settings.textContent=l10n("ui.bc68ec3d9026");settings.onclick=()=>openLinkDrawer(pop);right.append(settings);
 pop.append(left,right);document.body.append(pop);
 const a=anchor.getBoundingClientRect();pop.style.left=Math.max(6,Math.min(innerWidth-pop.offsetWidth-6,a.left))+'px';pop.style.top=(a.bottom+6)+'px';
}
document.addEventListener('pointerdown',e=>{if(pop&&!pop.contains(e.target)&&!owner?.contains(e.target))close();},true);
addEventListener('keydown',e=>{if(e.key==='Escape'&&pop)close();});
addEventListener('resize',close);
window.layoutPicker={open:openLayoutPicker,close};

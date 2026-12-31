import {t as l10n} from "./i18n.mjs";
import {initWindowHeader} from './window-header.mjs';
import {initChartCapture} from './chart-capture.mjs';
const key=new URLSearchParams(location.search).get('panel'),names={data:l10n("ui.0c6de345da4b"),objects:l10n("ui.adc1c0c7c0cb"),alerts:l10n("ui.df2fd8c0c4e1"),layers:l10n("ui.0628fd7c0e7e")};document.querySelector('#title').textContent=names[key];document.querySelector('#attach').onclick=()=>window.tossDesk.panelAttach();
let signature='';const action=async(action,id='')=>{const r=await window.tossDesk.panelAction({action,id});if(!r.ok)document.querySelector('#panelStatus').textContent=r.error.message;signature='';void refresh();};
function button(text,actionName,id){const b=document.createElement('button');b.textContent=text;b.onclick=()=>action(actionName,id);return b;}
async function refresh(){const r=await window.tossDesk.panelSnapshot();if(!r.ok){document.querySelector('#panelStatus').textContent=r.error.message;return;}const d=r.data,next=JSON.stringify(d);if(signature===next)return;signature=next;document.querySelector('#panelStatus').textContent=d.symbol+' · '+d.interval+l10n("ui.deadd9946f7b");const body=document.querySelector('#content');body.replaceChildren();body.append(button(l10n("ui.171d02def836"),'detail',''));
 if(key==='data'){for(const [name,value]of Object.entries(d.bar||{})){const row=document.createElement('div');row.className='dock-data-row';row.textContent=name+'   '+value;body.append(row);}return;}
 for(const item of d.items||[]){const row=document.createElement('div');row.className='dock-object-row';row.append(button(item.name||item.label||item.title||item.type||item.id,key==='layers'&&item.type!=='backtest-layer'?'tool':'select',String(item.id)));if(key!=='layers'||item.type==='backtest-layer')row.append(button(key==='alerts'?(item.enabled===false?l10n("ui.a57a2d9af9cc"):l10n("ui.991911ab6d7f")):(item.hidden?l10n("ui.a61d568e9d1d"):l10n("ui.093ff1032f68")),'toggle',String(item.id)));if(item.type==='backtest-layer')row.append(button(l10n("ui.fc81e222b97c"),'remove',String(item.id)));body.append(row);}if(!d.items?.length){const p=document.createElement('p');p.textContent=l10n("ui.0d49f2f4e7dd");body.append(p);}}
window.ready=refresh();setInterval(()=>void refresh(),900);

for(const side of ['left','right']){const b=document.createElement('button');b.textContent=side==='left'?l10n("ui.ff33dbfef633"):l10n("ui.36e143b1c843");b.dataset.attachSide=side;b.onclick=()=>window.tossDesk.panelAttach(side);document.querySelector('#attach').before(b);}

initChartCapture();initWindowHeader();

import {t as l10n} from "./i18n.mjs";
import ko from './locales/ko.mjs';
import en from './locales/en.mjs';
// "내 그리기 프리셋": your own ready-made drawings (a coloured dashed line, a speech bubble with your sentence ...).
// Managed ONLY in the sub tab "그리기 도구" (not in Options): add, edit, switch off, delete. Stored in localStorage.
// Using one: the tool is selected on the chart; the drawing you then make gets the preset's colour / width / line style / text.
const KEY='desk.drawPresets.v1',MAX=20;
export const TOOLS=[['trend-line',l10n("ui.0b5eb6d611de"),false],['horizontal-line',l10n("ui.93b10c13bbcd"),false],['horizontal-ray',l10n("menus.77a3ddb47c76"),false],['rectangle',l10n("ui.34a99efc88c1"),false],['circle',l10n("ui.21ba070b23b6"),false],['arrow',l10n("ui.1255527f8950"),false],['balloon',l10n("menus.e286fe917bc4"),true],['callout',l10n("menus.7715fe8d2e44"),true]];
export const LINE_STYLES=[['solid',l10n("ui.38b4975efbbd")],['dashed',l10n("ui.563243ca4b1b")],['dotted',l10n("ui.d3ce2d28427e")]];
export const toolLabel=id=>TOOLS.find(t=>t[0]===id)?.[1]||id;
export const hasText=id=>!!TOOLS.find(t=>t[0]===id)?.[2];
const STARTERS=[
 {name:l10n("ui.5fa16c4fa8d6"),tool:'balloon',color:'#ffbe55',lineWidth:2,lineStyle:'solid',text:l10n("ui.6064c1d4a87f"),fontSize:13,on:true},
 {name:l10n("ui.86cce26183ec"),tool:'callout',color:'#e5484d',lineWidth:2,lineStyle:'solid',text:l10n("ui.ae9758fe3d4b"),fontSize:13,on:true},
 {name:l10n("ui.ddf2dc421c1f"),tool:'horizontal-line',color:'#ff6b6b',lineWidth:1.5,lineStyle:'dashed',text:'',fontSize:12,on:true},
 {name:l10n("ui.3c62604b2500"),tool:'trend-line',color:'#3ccf9a',lineWidth:2,lineStyle:'solid',text:'',fontSize:12,on:true}
];
// Only unchanged factory presets receive translated display text. Personal names and text remain intact.
const FACTORY_KEYS=[['ui.5fa16c4fa8d6','ui.6064c1d4a87f'],['ui.86cce26183ec','ui.ae9758fe3d4b'],['ui.ddf2dc421c1f',null],['ui.3c62604b2500',null]];
export function presetDisplay(p){
 const index=FACTORY_KEYS.findIndex(([name,text],i)=>[ko[name],en[name]].includes(p.name)&&(text?[ko[text],en[text]].includes(p.text):p.text==='')&&['tool','color','lineWidth','lineStyle','fontSize'].every(field=>p[field]===STARTERS[i][field]));
 if(index<0)return {name:p.name,text:p.text};const [name,text]=FACTORY_KEYS[index];return {name:l10n(name),text:text?l10n(text):''};
}
const num=(v,lo,hi,d)=>{const n=Number(v);return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):d;};
export function sanitizePreset(p){
 if(!p||typeof p!=='object')return null;
 const tool=TOOLS.some(t=>t[0]===p.tool)?p.tool:null;if(!tool)return null;
 const name=String(p.name||'').trim().slice(0,16);if(!name)return null;
 return {id:typeof p.id==='string'&&/^[a-z0-9]{4,16}$/.test(p.id)?p.id:Math.random().toString(36).slice(2,10),name,tool,
  color:/^#[0-9a-f]{6}$/i.test(String(p.color))?p.color.toLowerCase():'#ffbe55',
  lineWidth:Math.round(num(p.lineWidth,1,8,2)*2)/2,lineStyle:LINE_STYLES.some(s=>s[0]===p.lineStyle)?p.lineStyle:'solid',
  text:hasText(tool)?String(p.text||'').replace(/[\u0000-\u001f]/g,' ').slice(0,60):'',fontSize:Math.round(num(p.fontSize,10,28,13)),on:p.on!==false};
}
export function loadPresets(){
 try{const raw=localStorage.getItem(KEY);if(raw===null)return savePresets(STARTERS.map(sanitizePreset));const list=JSON.parse(raw);return (Array.isArray(list)?list:[]).map(sanitizePreset).filter(Boolean).slice(0,MAX);}catch{return STARTERS.map(sanitizePreset);}
}
export function savePresets(list){const clean=(list||[]).map(sanitizePreset).filter(Boolean).slice(0,MAX);try{localStorage.setItem(KEY,JSON.stringify(clean));}catch{}document.dispatchEvent(new CustomEvent('drawpresets:change'));return clean;}
// text colour that stays readable on the bubble colour
export function readableText(hex){const n=parseInt(hex.slice(1),16),l=(0.2126*(n>>16&255)+0.7152*(n>>8&255)+0.0722*(n&255))/255;return l>0.62?'#111111':'#ffffff';}
// a small example picture of what a preset draws (shown in the preset list instead of a written description)
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function presetSvg(p,w=84,h=34){
 const c=p.color||'#ffbe55',lw=Math.min(4,Math.max(1,p.lineWidth||2)),dash=p.lineStyle==='dashed'?' stroke-dasharray="6 4"':p.lineStyle==='dotted'?' stroke-dasharray="1.5 3.5" stroke-linecap="round"':'';
 const st=`stroke="${c}" stroke-width="${lw}" fill="none"${dash}`,txt=esc(String(p.text||'').slice(0,9)),tc=readableText(c),dot=(x,y)=>`<circle cx="${x}" cy="${y}" r="2.6" fill="#151515" stroke="${c}" stroke-width="1.4"/>`;
 let body='';
 switch(p.tool){
  case 'trend-line':body=`<path d="M8 ${h-8}L${w-8} 8" ${st}/>${dot(8,h-8)}${dot(w-8,8)}`;break;
  case 'horizontal-line':body=`<path d="M2 ${h/2}H${w-2}" ${st}/>`;break;
  case 'horizontal-ray':body=`<path d="M12 ${h/2}H${w-2}" ${st}/>${dot(12,h/2)}`;break;
  case 'rectangle':body=`<rect x="10" y="6" width="${w-20}" height="${h-12}" rx="1.5" ${st} fill-opacity=".18" fill="${c}"/>`;break;
  case 'circle':body=`<ellipse cx="${w/2}" cy="${h/2}" rx="${w/2-12}" ry="${h/2-5}" ${st} fill-opacity=".18" fill="${c}"/>`;break;
  case 'arrow':body=`<path d="M8 ${h-8}L${w-12} 10" ${st}/><path d="M${w-21} 9.5L${w-10} 9L${w-14} 19" fill="none" stroke="${c}" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round"/>`;break;
  case 'balloon':body=`<path d="M6 4h${w-12}a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H24l-8 7v-7H6a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z" fill="${c}" stroke="${c}" stroke-width="1"/><text x="${w/2}" y="18" fill="${tc}" font-size="11" font-weight="700" text-anchor="middle" dominant-baseline="middle">${txt}</text>`;break;
  case 'callout':body=`<rect x="22" y="3" width="${w-25}" height="20" rx="4" fill="#1b1b1b" stroke="${c}" stroke-width="${lw}"/><path d="M28 23L10 ${h-4}" stroke="${c}" stroke-width="1.4"/>${dot(10,h-4)}<text x="${(w+19)/2}" y="13.5" fill="${c}" font-size="10.5" font-weight="700" text-anchor="middle" dominant-baseline="middle">${txt}</text>`;break;
  default:body=`<path d="M8 ${h/2}H${w-8}" ${st}/>`;
 }
 return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" font-family="system-ui,'Segoe UI',sans-serif">${body}</svg>`;
}
// the drawing patch a preset produces (pure: used right after the drawing exists)
export function patchFor(preset,drawing){
 const style={...(drawing.style||{}),color:preset.color,lineWidth:preset.lineWidth,lineStyle:preset.lineStyle};
 const patch={style,props:{...(drawing.props||{}),preset:preset.id}};
 if(hasText(preset.tool)){patch.text={...(drawing.text||{}),value:preset.text||drawing.text?.value||'',color:readableText(preset.color),fontSize:preset.fontSize,bold:true};}
 return patch;
}
// Arm a preset: select its tool on the active chart, then watch for the drawing the user makes and restyle it. Disarms after one drawing, on Esc, or after 5 minutes.
let armed=null;
export function armPreset(preset){
 disarm();const w=window.grid?.active?.()?.widget;if(!w||w.isDestroyed)throw Error(l10n("ui.1329df85c7a9"));
 const before=new Set(w.draw.drawings().map(d=>d.id));w.draw.setTool(preset.tool);
 const state={preset,w,timer:0,start:Date.now(),stop:Date.now()+300000};
 state.timer=setInterval(()=>{
  if(w.isDestroyed||Date.now()>state.stop){disarm();return;}
  const made=w.draw.drawings().find(d=>!before.has(d.id)&&d.tool===preset.tool);
  if(made){try{w.draw.update(made.id,patchFor(preset,made));window.desktopUI?.save?.();}catch{}disarm(true);return;}
  if(Date.now()-state.start>1200&&!w.draw.activeTool?.())disarm(); // tool cancelled (Esc / another tool) without drawing
 },200);
 armed=state;document.dispatchEvent(new CustomEvent('drawpresets:armed',{detail:preset.id}));return state;
}
export function disarm(done=false){if(!armed)return;clearInterval(armed.timer);armed=null;document.dispatchEvent(new CustomEvent('drawpresets:armed',{detail:done?'done':null}));}
export const armedId=()=>armed?.preset.id||null;

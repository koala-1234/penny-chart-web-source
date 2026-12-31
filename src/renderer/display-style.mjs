// 3.2.85: one app-wide place for how signal bubbles (chart labels) and their explanation cards (tooltips) look.
// Stored where it always was: penny.tagLookAll (bubble look, now always applied: it wins over a study's own __tag* settings
// ) and penny.tipMode / tipStyle / tipTheme / tipSize (the card).
// The same panel opens from the main window's top bar (차트 표시 옵션) and the options window's 차트 표시 tab.
// Every change is announced in this window (penny:display-style) and reaches the other windows by the storage event.
import {t as l10n} from './i18n.mjs';
import {priceScaleLabel} from './price-scale-cycle.mjs';
import {chartEventsSettings,saveChartEvents} from './chart-events.mjs';
import {chartMotionSettings,saveChartMotion,MOTION_KINDS,chartSpeedSettings,saveChartSpeed,SPEED_STEPS} from './chart-motion.mjs';
import {tradeMarksOn,saveTradeMarks,tradeMarkStyle,setTradeMarkStyle,paperMarksOn,savePaperMarks} from './trade-mark-settings.mjs';
import {futureAxisOn,saveFutureAxis} from './future-axis.mjs';
export const LOOK_KEY='penny.tagLookAll';
const EVENT='penny:display-style';
export const LOOK_DEFAULTS={preset:'bubble',layout:0,auto:0,border:0,font:100,fill:45};
export const TAG_PRESET_NAMES=[['clean',l10n('disp.preset.clean')],['code',l10n('disp.preset.code')],['bubble',l10n('disp.preset.bubble')],['detail',l10n('disp.preset.detail')]];
export const TIP_MODES=[['hover',l10n('disp.mode.hover')],['signal',l10n('disp.mode.signal')],['bottom',l10n('disp.mode.bottom')],['corner',l10n('disp.mode.corner')],['off',l10n('disp.mode.off')]];
// 3.2.92: 카드 and 요약 drew the same card for one-paragraph tips, so they are one choice now (a stored 'brief' falls back to 'card' in getTip)
export const TIP_STYLES=[['card',l10n('disp.style.card')],['learn',l10n('disp.style.learn')]];
export const TIP_THEMES={dark:{n:l10n('disp.theme.dark'),bg:'rgba(23,23,23,.94)',fg:'#d4d4d4',head:'#f2f2f2',sub:'#bdbdbd',line:'rgba(255,255,255,.09)',bd:'rgba(255,255,255,.14)'},
 light:{n:l10n('disp.theme.light'),bg:'rgba(250,250,250,.97)',fg:'#333333',head:'#111111',sub:'#555555',line:'rgba(0,0,0,.12)',bd:'rgba(0,0,0,.2)'},
 blue:{n:l10n('disp.theme.blue'),bg:'rgba(16,28,52,.95)',fg:'#cfe0ff',head:'#ffffff',sub:'#a9c1ee',line:'rgba(160,190,255,.2)',bd:'rgba(120,160,255,.45)'},
 amber:{n:l10n('disp.theme.amber'),bg:'rgba(46,34,14,.95)',fg:'#f3e2bf',head:'#fff3d6',sub:'#d9c394',line:'rgba(255,220,150,.2)',bd:'rgba(230,180,80,.5)'}};
export const TIP_SIZES={s:{n:l10n('disp.small'),px:11},m:{n:l10n('disp.normal'),px:12},l:{n:l10n('disp.large'),px:14}};
// the choices of each bubble setting (auto: 0 = what each indicator does by itself, 1 = side from the candle + 21EMA for all, 2 = fixed side for all)
const LOOK_CHOICES={preset:TAG_PRESET_NAMES,layout:[[0,l10n('disp.layout.default')],[1,l10n('disp.layout.noOverlap')]],auto:[[0,l10n('disp.auto.indicator')],[1,l10n('disp.auto.auto')],[2,l10n('disp.auto.fixed')]],border:[[0,l10n('disp.border.none')]],font:[[100,l10n('disp.normal')]],fill:[[0,l10n('disp.opaque')],[45,l10n('disp.normal')],[70,l10n('disp.faint')]]};
// 3.3.16: the panel was trimmed. Border and text size are fixed (none / normal) and transparency has three steps; values saved
// before stay in storage but are not used (getLook reads them as the fixed value, and an old 25 % becomes the nearest step).
const FILL_STEPS=[0,45,70],snapFill=v=>FILL_STEPS.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a);
const TIP_CHOICES={Mode:TIP_MODES,Style:TIP_STYLES,Theme:Object.entries(TIP_THEMES).map(([k,v])=>[k,v.n]),Size:Object.entries(TIP_SIZES).map(([k,v])=>[k,v.n])};
export const TIP_DEFAULTS={Mode:'hover',Style:'card',Theme:'dark',Size:'m'};
export const DASH_KEY='penny.dashStyle';
export const DASH_POSS=[['top_right','우상단'],['top_left','좌상단'],['bottom_right','우하단'],['bottom_left','좌하단']];
export const DASH_SIZES=[['tiny','아주 작게'],['small','작게'],['normal','보통'],['large','크게']];
export const DASH_DEFAULTS={on:true,pos:'top_right',size:'small',bg:'#131722',alpha:90};
const DASH_CHOICES={on:[[true,'보이기'],[false,'숨기기']],pos:DASH_POSS,size:DASH_SIZES};
const okDashBg=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
const okDashAlpha=v=>{const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=100;};
export const PART_BORDER_COLOR_KEY='penny.slPartBorderColor';
export const PART_BORDER_COLOR_DEFAULT='#f5c542';
const ls={get(k){try{return localStorage.getItem(k);}catch{return null;}},set(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch{}}};
export function getPartBorderColor(){try{const v=ls.get(PART_BORDER_COLOR_KEY);if(v&&/^#[0-9a-fA-F]{6}$/.test(v))return v;}catch{}return PART_BORDER_COLOR_DEFAULT;}
export function setPartBorderColor(v){const c=(/^#[0-9a-fA-F]{6}$/.test(String(v||''))?String(v):PART_BORDER_COLOR_DEFAULT);try{ls.set(PART_BORDER_COLOR_KEY,c);document.documentElement.style.setProperty('--sl-part-border',c);}catch{}emit();return c;}
const okLook=(k,v)=>k==='font'?Number.isFinite(v)&&v>=60&&v<=200:k==='fill'?Number.isFinite(v)&&v>=0&&v<=100:LOOK_CHOICES[k].some(x=>x[0]===v);
// the full bubble look, every key filled (stored values that make no sense fall back to the default)
export function getLook(){let a=null;try{a=JSON.parse(ls.get(LOOK_KEY)||'null');}catch{}const out={...LOOK_DEFAULTS};
 if(a&&typeof a==='object')for(const k of Object.keys(LOOK_DEFAULTS)){const v=k==='preset'?a[k]:Number(a[k]);if(a[k]!=null&&okLook(k,v))out[k]=v;}
 out.border=LOOK_DEFAULTS.border;out.font=LOOK_DEFAULTS.font;out.fill=snapFill(out.fill);return out;}
export function setLook(patch){const next={...getLook(),...patch};ls.set(LOOK_KEY,JSON.stringify(next));emit();return next;}
// 3.3.16: the card colour follows the app style (dark / light) and its text size is fixed; old penny.tipTheme / tipSize are not read
const STYLE_KEY='penny.ui.style.v1';
export const appTipTheme=()=>ls.get(STYLE_KEY)==='light'?'light':'dark';
export function getTip(k){if(k==='Theme')return appTipTheme();if(k==='Size')return TIP_DEFAULTS.Size;const v=ls.get('penny.tip'+k);return TIP_CHOICES[k]?.some(x=>x[0]===v)?v:TIP_DEFAULTS[k];}
export function setTip(k,v){if(!TIP_CHOICES[k]?.some(x=>x[0]===v))return;ls.set('penny.tip'+k,v);emit();}
export function getDash(){let a=null;try{a=JSON.parse(ls.get(DASH_KEY)||'null');}catch{}const o={...DASH_DEFAULTS};
 if(a&&typeof a==='object'){for(const k of ['on','pos','size'])if(DASH_CHOICES[k].some(x=>x[0]===a[k]))o[k]=a[k];
  if(okDashBg(a.bg))o.bg=a.bg;if(okDashAlpha(a.alpha))o.alpha=Math.round(Number(a.alpha));}return o;}
export function setDash(patch){const n={...getDash(),...patch};ls.set(DASH_KEY,JSON.stringify(n));emit();return n;}
export const tipLook=()=>{const t=getTip('Theme'),z=getTip('Size');return {th:TIP_THEMES[t],sz:TIP_SIZES[z],key:t+z};};
function emit(){try{window.dispatchEvent(new CustomEvent(EVENT));}catch{}}
// fn runs after any change here or in another window
export function onChange(fn){if(typeof window==='undefined')return ()=>{};
 const st=e=>{if(e.key==null||e.key===LOOK_KEY||e.key===DASH_KEY||e.key===PART_BORDER_COLOR_KEY||e.key===STYLE_KEY||String(e.key).startsWith('penny.tip'))fn();};
 window.addEventListener('storage',st);window.addEventListener(EVENT,fn);return ()=>{window.removeEventListener('storage',st);window.removeEventListener(EVENT,fn);};}

// ---------- pictures ----------
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const BARS=[[48,60,70,54],[52,66,78,60],[60,70,84,66],[74,88,96,80],[82,98,106,90],[92,100,112,96],[104,92,110,88],[96,104,114,92],[110,108,120,102],[116,100,122,98],[104,96,108,88],[92,84,100,80]];
const G=['#cfe8d5','#1f4d2b'],B=['#cdd9f7','#1f3a7a'],R=['#f6c6c6','#7a1f1f'];
function chart(W,H,bars,pad){
 const hi=Math.max(...bars.map(b=>b[2])),lo=Math.min(...bars.map(b=>b[3])),n=bars.length,step=(W-pad[3]-pad[1])/n;
 const X=i=>pad[3]+step*(i+.5),Y=v=>pad[0]+(hi-v)/(hi-lo)*(H-pad[0]-pad[2]),bw=Math.max(2,step*.5);
 let s='<rect width="'+W+'" height="'+H+'" rx="4" fill="#101010"/>';
 bars.forEach(([o,c,h,l],i)=>{const col=c>=o?'#35b6a0':'#e5534b';s+='<line x1="'+X(i)+'" x2="'+X(i)+'" y1="'+Y(h)+'" y2="'+Y(l)+'" stroke="'+col+'"/><rect x="'+(X(i)-bw/2)+'" y="'+Y(Math.max(o,c))+'" width="'+bw+'" height="'+Math.max(1.5,Math.abs(Y(o)-Y(c)))+'" fill="'+col+'"/>';});
 return {s,X,Y};
}
// one signal label at (px, py) drawn the way the chart draws it with look L (fs: text size at 100 %)
function bubble(px,py,below,text,[bg,fg],L,o={}){
 const fz=(L.font??100)/100,fs=Math.max(5,Math.round((o.fs||11)*fz)),fa=(1-(L.fill??45)/100).toFixed(2),bd=L.border??0,s=below?1:-1,lv=o.lv||0;
 if(L.preset==='clean'){const r=Math.max(2,(o.fs||11)*.32*fz);return '<circle cx="'+px+'" cy="'+(py+s*(r+3))+'" r="'+r.toFixed(1)+'" fill="'+bg+'" stroke="#000" stroke-opacity=".7"/>';}
 if(L.preset==='code'){const f=Math.round(fs*.92);return '<text x="'+px+'" y="'+(py+s*(f/2+4+lv*(f+3)))+'" font-size="'+f+'" font-weight="600" fill="'+bg+'" stroke="#000" stroke-opacity=".85" stroke-width="3" paint-order="stroke" text-anchor="middle" dominant-baseline="central">'+esc(text)+'</text>';}
 const two=L.preset==='detail'&&o.why,w=Math.round(Math.max(text.length*fs*.64,two?o.why.length*fs*.92:0)+fs),h=two?fs*2+8:fs+7;let bx,by,tail;
 if(L.layout===1){const gap=(o.gap??fs)+lv*(h+5),base=o.base??py;bx=px+(o.dx||0)-w/2;by=below?base+gap:base-gap-h;tail='<path d="M'+(px+(o.dx||0)*.4)+' '+(below?by:by+h)+' L'+px+' '+py+'" stroke="'+bg+'" stroke-opacity=".8" fill="none"/>';}
 else{bx=px-w/2;by=below?py+6+lv*(h+3):py-6-h-lv*(h+3);const ty=below?by:by+h;tail='<path d="M'+(px-3)+' '+ty+' L'+(px+3)+' '+ty+' L'+px+' '+py+'z" fill="'+bg+'" fill-opacity="'+fa+'"/>';}
 return tail+'<rect x="'+bx+'" y="'+by+'" width="'+w+'" height="'+h+'" rx="3" fill="'+bg+'" fill-opacity="'+fa+'"'+(bd?' stroke="'+fg+'" stroke-opacity=".85" stroke-width="'+(bd===2?2:1)+'"':'')+'/>'
  +'<text x="'+(bx+w/2)+'" y="'+(by+h/2)+'" font-size="'+fs+'" fill="'+fg+'" text-anchor="middle" dominant-baseline="central">'+(two?'<tspan x="'+(bx+w/2)+'" dy="'+(-fs/2-1)+'">'+esc(text)+'</tspan><tspan x="'+(bx+w/2)+'" dy="'+(fs+2)+'" font-size="'+Math.round(fs*.9)+'">'+esc(o.why)+'</tspan>':esc(text))+'</text>';
}
// the explanation card at (x, y), w wide; full = the whole card (title, reason, what to watch), else the brief one
function card(x,y,w,tip,full){const th=TIP_THEMES[tip.Theme]||TIP_THEMES.dark,px=(TIP_SIZES[tip.Size]||TIP_SIZES.m).px*(w/190),lh=px*1.35,brief=tip.Style==='brief';
 const lines=brief?[['🚀 R.BO · '+l10n('disp.s.breakout'),th.head,1],[l10n('disp.s.volume'),th.fg]]:[['🚀 R.BO · '+l10n('disp.s.breakout'),th.head,1],[l10n('disp.s.volume'),th.sub,0,1],[l10n('disp.s.next'),th.fg,0,1]];
 const used=full?lines:lines.slice(0,brief?2:2),h=Math.round(used.length*lh+px*.9+used.filter(l=>l[3]).length*px*.5);let s='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="3" fill="'+th.bg+'" stroke="'+th.bd+'"/>';let cy=y+px*.45;
 for(const [t,col,bold,div] of used){if(div){cy+=px*.25;s+='<line x1="'+(x+4)+'" x2="'+(x+w-4)+'" y1="'+cy+'" y2="'+cy+'" stroke="'+th.line+'"/>';cy+=px*.25;}s+='<text x="'+(x+px*.6)+'" y="'+(cy+lh/2)+'" font-size="'+(bold?px*1.06:px).toFixed(1)+'"'+(bold?' font-weight="600"':'')+' fill="'+col+'" dominant-baseline="central">'+esc(t)+'</text>';cy+=lh;}
 return {s,h};}
const cardH=(w,tip)=>card(0,0,w,tip,true).h;
const svg=(W,H,body,cls='')=>'<svg viewBox="0 0 '+W+' '+H+'" class="'+cls+'" font-family="system-ui,sans-serif" aria-hidden="true">'+body+'</svg>';
const cursor=(x,y,k=1)=>'<path d="M'+x+' '+y+' l0 '+(13*k)+' l'+(3.5*k)+' '+(-3*k)+' l'+(2.5*k)+' '+(5*k)+' l'+(2*k)+' '+(-1*k)+' l'+(-2.5*k)+' '+(-5*k)+' l'+(4.5*k)+' 0z" fill="#fff" stroke="#000" stroke-width="'+(k*.8)+'"/>';
// where the card goes for each mode (the chart's own rules, at preview scale)
function placeCard(mode,W,H,box,cw,ch,cur){
 if(mode==='corner')return [W-cw-6,6];
 if(mode==='bottom')return [(W-cw)/2,H-ch-6];
 if(mode==='signal'){const right=box[2]+6+cw<=W-4;return [right?box[2]+6:box[0]-6-cw,Math.max(4,Math.min((box[1]+box[3])/2-ch/2,H-ch-4))];}
 return [Math.min(cur[0]+10,W-cw-4),Math.min(cur[1]+12,H-ch-4)];}
// the big picture on top of the panel: the bubbles with every current choice, and the card where it shows up
function bigPreview(L,tip,D=getDash()){
 const fs=12*L.font/100,bh=(L.preset==='detail'?fs*2+8:fs+7)+(L.layout===1?fs+6:8)+6,W=460,H=Math.round(150+bh*2),{s,X,Y}=chart(W,H,BARS,[bh,bh,8,8]);let out='<clipPath id="pdsClip"><rect width="'+W+'" height="'+H+'" rx="4"/></clipPath><g clip-path="url(#pdsClip)">'+s;
 const labels=[[2,true,'R.BO',G,l10n('disp.s.breakout')],[4,true,'E21',B,l10n('disp.s.ema')],[8,false,'TP1',G,l10n('disp.s.tp1')],[9,false,'SL',R,l10n('disp.s.sl')]];
 const baseB=Math.max(...labels.filter(x=>x[1]).map(x=>Y(BARS[x[0]][3]))),baseA=Math.min(...labels.filter(x=>!x[1]).map(x=>Y(BARS[x[0]][2])));
 let hit=null;
 for(const [i,below0,t,col,why] of labels){const b=BARS[i],up=b[1]>=b[0],below=L.auto===1?!up:L.auto===2?true:below0,px=X(i),py=below?Y(b[3]):Y(b[2]);
  out+=bubble(px,py,below,t,col,L,{fs:12,why,base:below?baseB:baseA});if(t==='R.BO'){const f=12*L.font/100;hit=[px-f*2,below?py+4:py-f*2.5,px+f*2,below?py+f*2.5:py-4];}}
 if(tip.Mode!=='off'){const cw=190,ch=cardH(cw,tip),cur=[hit[2]+2,(hit[1]+hit[3])/2];const [cx,cy]=placeCard(tip.Mode,W,H,hit,cw,ch,cur);out+=card(cx,cy,cw,tip,true).s;if(tip.Mode==='hover')out+=cursor(cur[0],cur[1]);}
 else out+='<text x="'+(W-8)+'" y="16" font-size="11" fill="#8c8c8c" text-anchor="end">'+esc(l10n('disp.tipOff'))+'</text>';
 return svg(W,H,out+'</g>','pds-big');}
// small pictures inside the choice buttons
const T_W=96,T_H=64;
function modeThumb(mode,tip){const bars=BARS.slice(2,8),{s,X,Y}=chart(T_W,T_H,bars,[8,4,14,4]);const i=1,px=X(i),py=Y(bars[i][3]);
 let out=s+bubble(px,py,true,'BO',G,{...LOOK_DEFAULTS},{fs:7});const box=[px-7,py+4,px+7,py+13],cw=34,ch=15;
 if(mode==='off')return svg(T_W,T_H,out+'<line x1="'+(T_W-30)+'" y1="8" x2="'+(T_W-8)+'" y2="26" stroke="#e5534b" stroke-width="2"/><rect x="'+(T_W-30)+'" y="8" width="22" height="18" rx="2" fill="none" stroke="#8c8c8c" stroke-dasharray="2 2"/>');
 const cur=[px+18,py-14];const [cx,cy]=placeCard(mode,T_W,T_H,box,cw,ch,cur);const th=TIP_THEMES[tip.Theme]||TIP_THEMES.dark;
 out+='<rect x="'+cx+'" y="'+cy+'" width="'+cw+'" height="'+ch+'" rx="2" fill="'+th.bg+'" stroke="#ffd166" stroke-width="1.2"/><line x1="'+(cx+4)+'" x2="'+(cx+cw-8)+'" y1="'+(cy+5)+'" y2="'+(cy+5)+'" stroke="'+th.head+'" stroke-width="1.6"/><line x1="'+(cx+4)+'" x2="'+(cx+cw-12)+'" y1="'+(cy+10)+'" y2="'+(cy+10)+'" stroke="'+th.sub+'"/>';
 if(mode==='hover')out+=cursor(cur[0],cur[1],.75);
 if(mode==='signal')out+='<line x1="'+box[2]+'" y1="'+((box[1]+box[3])/2)+'" x2="'+cx+'" y2="'+(cy+ch/2)+'" stroke="#ffd166" stroke-dasharray="2 1.5"/>';
 return svg(T_W,T_H,out);}
function lookThumb(key,v,L){const l={...L,font:100,[key]:v};   // thumbnails compare one setting at a time, at the normal text size
 if(key==='preset'){const bars=BARS.slice(1,5),{s,X,Y}=chart(T_W,T_H,bars,[4,8,34,8]);return svg(T_W,T_H,s+bubble(X(1),Y(bars[1][3]),true,'BO',G,l,{fs:9,why:l10n('disp.s.bo')}));}
 if(key==='layout'){const bars=BARS.slice(1,5),{s,X,Y}=chart(T_W,T_H,bars,[4,8,34,8]),base=Math.max(Y(bars[1][3]),Y(bars[2][3])),one=v===1;
  return svg(T_W,T_H,s+bubble(X(1),Y(bars[1][3]),true,'BO',G,l,{fs:9,base,dx:one?-14:0,gap:one?10:4})+bubble(X(2),Y(bars[2][3]),true,'PB',B,l,{fs:9,base,dx:one?14:0,gap:one?10:4}));}
 if(key==='auto'){const bars=[[60,72,76,56],[72,64,76,60],[64,76,80,62],[76,70,82,66]],{s,X,Y}=chart(T_W,T_H,bars,[16,4,16,6]);let out=s;
  bars.forEach((b,i)=>{const up=b[1]>=b[0],below=v===1?!up:v===2?true:i%2===0;out+=bubble(X(i),below?Y(b[3]):Y(b[2]),below,up?'▲':'▼',up?G:R,{...l,preset:'code'},{fs:8});});
  if(v===1){let e=null;out+='<path d="'+bars.map((b,i)=>{e=e==null?b[1]:e+(b[1]-e)*.5;return (i?'L':'M')+X(i)+' '+Y(e);}).join(' ')+'" stroke="#e0b341" fill="none" stroke-width="1"/>';}
  return svg(T_W,T_H,out);}
 // border / font / fill: one bubble laid over a candle, so the transparency shows
 const bars=BARS.slice(3,7),{s,X,Y}=chart(T_W,T_H,bars,[4,4,4,4]);const pb=l.preset==='bubble'||l.preset==='detail'?l:{...l,preset:'bubble'};
 return svg(T_W,T_H,s+bubble(X(1)+4,Y(bars[1][2])+6,true,'R.BO',G,pb,{fs:11}));}
function tipThumb(key,v,tip){const t={...tip,[key]:v};const w=T_W-8,c=card(4,0,w,t,true);const H=Math.max(T_H,c.h+8);const c2=card(4,(H-c.h)/2,w,t,true);return svg(T_W,H,c2.s);}

// ---------- the panel ----------
const cssDone=new WeakSet();
function ensureCss(doc=document){if(cssDone.has(doc))return;cssDone.add(doc);const l=doc.createElement('link');l.rel='stylesheet';l.href=new URL('./display-style.css',import.meta.url).href;doc.head.append(l);
 // Keep the shared stylesheet for the header button; panel styling lives here for both hosts.
 const style=doc.createElement('style');style.textContent=`
/* 3.3.16: one quiet look for both hosts (top-bar popup and the options window's chart display tab): small section titles,
   the setting name above an even segmented control, two plain buttons at the bottom. */
.pds{color:#dcdcdc;font:12px/1.45 system-ui,sans-serif}
:is(#optionsDialog,html) .pds .pds-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:start}
:is(#optionsDialog,html) .pds .pds-cols>section{display:block;min-width:0;margin:0;padding:0;border:0}
:is(#optionsDialog,html) .pds .pds-cols>section>h4{display:flex;align-items:center;gap:8px;margin:0 0 6px;padding:0;border:0;background:none;color:#8f8f8f;font-size:11px;font-weight:600;letter-spacing:.03em}
:is(#optionsDialog,html) .pds .pds-cols>section>h4:after{content:'';flex:1;height:1px;background:#2a2a2a}
:is(#optionsDialog,html) .pds .pds-row{display:grid;grid-template-columns:58px minmax(0,1fr);align-items:center;column-gap:8px;margin:0 0 5px;min-height:0}
:is(#optionsDialog,html) .pds .pds-row:last-child{margin-bottom:0}
:is(#optionsDialog,html) .pds .pds-name{margin:0;color:#9a9a9a;font-size:11.5px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:is(#optionsDialog,html) .pds .pds-tiles{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:2px;width:100%;padding:2px;border:1px solid #2a2a2a;border-radius:7px;background:#1c1c1c}
/* 4.0.11: five choices sit in an even three-column grid (the second row no longer stretches two wide cells) */
:is(#optionsDialog,html) .pds .pds-tiles:has(>:nth-child(5)){grid-auto-flow:row;grid-template-columns:repeat(3,minmax(0,1fr))}
:is(#optionsDialog,html) .pds .pds-tile{display:flex;width:auto;min-width:0;overflow:hidden;min-height:24px;margin:0;padding:2px 4px;align-items:center;justify-content:center;border:0;border-radius:5px;box-shadow:none;background:transparent;color:#a6a6a6;font:11.5px/1.3 system-ui,sans-serif;cursor:pointer;transition:background .12s,color .12s}
:is(#optionsDialog,html) .pds .pds-tile span{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;text-align:center}
/* 4.0.10: several-at-once rows (이벤트, 움직임): two columns, a check before the name when on */
:is(#optionsDialog,html) .pds .pds-tiles.pds-multi{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}
:is(#optionsDialog,html) .pds .pds-tiles.pds-multi.pds-three{grid-template-columns:repeat(3,minmax(0,1fr))}
:is(#optionsDialog,html) .pds .pds-multi>.pds-tile{flex-direction:row;justify-content:flex-start;gap:6px;padding-left:8px}
:is(#optionsDialog,html) .pds .pds-multi>.pds-tile:before{content:'';flex:0 0 auto;width:10px;height:10px;border:1px solid #4a4a4a;border-radius:3px;background:transparent}
:is(#optionsDialog,html) .pds .pds-multi>.pds-tile[aria-pressed=true]:before{border-color:#5b8cff;background:#2962ff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M2 5.2l2 2 4-4.4' fill='none' stroke='white' stroke-width='1.6'/%3E%3C/svg%3E") center/10px no-repeat}
:is(#optionsDialog,html) .pds .pds-multi>.pds-tile[aria-pressed=true]{background:rgba(41,98,255,.12);font-weight:500}
:is(#optionsDialog,html) .pds .pds-tile:hover{border:0;background:rgba(255,255,255,.06);color:#e6e6e6}
:is(#optionsDialog,html) .pds .pds-tile[aria-pressed=true]{border:0;box-shadow:none;background:rgba(41,98,255,.26);color:#e3eaff;font-weight:600}
:is(#optionsDialog,html) .pds .pds-dash-toggle{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0;min-height:0}
:is(#optionsDialog,html) .pds .pds-dash-toggle>.pds-name{color:#9a9a9a}
:is(#optionsDialog,html) .pds .pds-switch{display:inline-flex;align-items:center;gap:8px;min-height:24px;padding:0;border:0;background:transparent;color:#a6a6a6;font:11.5px/1.3 system-ui,sans-serif;cursor:pointer}
:is(#optionsDialog,html) .pds .pds-switch>span:last-child{min-width:28px;text-align:left}
:is(#optionsDialog,html) .pds .pds-switch-track{width:32px;height:18px;border:1px solid #3a3a3a;border-radius:18px;background:#262626}
:is(#optionsDialog,html) .pds .pds-switch-track:after{left:2px;top:2px;width:12px;height:12px;background:#9a9a9a}
:is(#optionsDialog,html) .pds .pds-switch[aria-checked=true]{color:#e3eaff}
:is(#optionsDialog,html) .pds .pds-switch[aria-checked=true] .pds-switch-track{border-color:#2962ff;background:#2962ff}
:is(#optionsDialog,html) .pds .pds-switch[aria-checked=true] .pds-switch-track:after{transform:translateX(14px);background:#fff}
:is(#optionsDialog,html) .pds .pds-foot{display:flex;flex-direction:column;align-items:stretch;gap:8px;margin:12px 0 0;padding-top:10px;border-top:1px solid #2a2a2a;color:#808080;font-size:10.5px;line-height:1.4}
:is(#optionsDialog,html) .pds .pds-foot>span{text-align:center}
:is(#optionsDialog,html) .pds .pds-foot-btns{display:flex;gap:6px}
:is(#optionsDialog,html) .pds .pds-reset{flex:1 1 0;min-width:0;margin:0;padding:5px 8px;border:1px solid #2e2e2e;border-radius:6px;background:#1e1e1e;color:#d0d0d0;font:11.5px/1.4 system-ui,sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:is(#optionsDialog,html) .pds .pds-reset:hover{background:#262626;border-color:#3a3a3a;color:#fff}
.pds button:focus-visible{outline:2px solid #2962ff;outline-offset:1px}
@container (min-width:620px){:is(#optionsDialog,html) .pds .pds-cols{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:28px}:is(#optionsDialog,html) .pds .pds-foot{flex-direction:row;align-items:center;justify-content:space-between}:is(#optionsDialog,html) .pds .pds-foot-btns{flex:0 0 320px}}
/* the top-bar popup: a narrow panel right-aligned under its button */
#pdsPop.pds-pop{width:330px;max-width:calc(100vw - 16px);display:flex;flex-direction:column;overflow:hidden;background:#161616;border:1px solid #2a2a2a;border-radius:10px;box-shadow:0 14px 36px rgba(0,0,0,.55);font:12px system-ui,sans-serif}
#pdsPop.pds-pop>header{display:flex;align-items:center;gap:8px;padding:9px 8px 9px 14px;border-bottom:1px solid #242424;font-size:13px}
#pdsPop.pds-pop>header strong{font-weight:600;color:#ececec}
#pdsPop.pds-pop .pds-sub{padding:1px 7px;border:0;border-radius:999px;background:#232323;color:#8f8f8f;font-size:10.5px}
#pdsPop.pds-pop>header .pds-x{margin-left:auto;width:24px;height:24px;border-radius:6px;font-size:16px;line-height:1}
#pdsPop.pds-pop .pds-body{min-height:0;padding:12px 14px;overflow:auto;overscroll-behavior:contain;container-type:normal}
`;doc.head.append(style);}
// 3.2.87: the toolbar popup also sets what the chart's bottom-right buttons set (price scale, bar basis).
const SCALES=['linear','logarithmic','percentage','indexed-to-100'];
const SCALE_BTN='.price-scale-cycle:not(.price-invert)';
// 4.0.11: the panel shows the active chart's own state (the same the axis button and the badge under the chart show)
const activeChart=()=>window.grid?.active?.()?.widget;
const chartScale=()=>{try{return activeChart()?.series.priceScale().options.mode||'linear';}catch{return document.querySelector(SCALE_BTN)?.dataset.mode||'linear';}};
const chartView=()=>{const g=document.getElementById('priceView')?.value||'body';if(g!=='body')return g;return activeChart()?.pennyBodyView?.userView?'native':'body';};
// 4.0.11: every chart's axis button carries its setMode (body-view.mjs); clicking it would only open its menu
function setChartScale(v){for(const b of document.querySelectorAll(SCALE_BTN))b.pennySetMode?.(v);}
// 4.0.11: 몸통 중심 / 기본 자동 for every chart, the same switch as the badge's menu (it used to change only the saved default, so a
// chart whose badge said 기본 가격축 stayed that way while the panel said 몸통 중심)
function setChartView(v){const s=document.getElementById('priceView');if(v==='body'&&s&&s.value!=='body'){s.value='body';s.dispatchEvent(new Event('change',{bubbles:true}));}
 for(const c of window.grid?.cells?.()||[])c.widget?.pennyBodyView?.setUserView(v==='native');}
function html(opts={}){const L=getLook(),tip=Object.fromEntries(Object.keys(TIP_DEFAULTS).map(k=>[k,getTip(k)])),D=getDash();
 const tiles=(group,key,list,cur)=>'<div class="pds-tiles" role="group" aria-label="'+esc(key)+'">'+list.map(([v,l])=>'<button type="button" class="pds-tile" data-pds="'+group+'" data-k="'+key+'" data-v="'+esc(v)+'" aria-pressed="'+(cur===v)+'" title="'+esc(l)+'">'+'<span>'+esc(l)+'</span></button>').join('')+'</div>';
 const row=(name,body)=>'<div class="pds-row"><div class="pds-name">'+esc(name)+'</div>'+body+'</div>';
// 4.0.9: 차트 이벤트: on / off and the kinds (D 배당 · S 분할 · E 실적) as toggles; the letters are what the chart draws
const motionRow=()=>{const v=chartMotionSettings(),b=k=>'<button type="button" class="pds-tile" data-pds="motion" data-k="'+k+'" aria-pressed="'+v[k]+'" title="'+esc(l10n('chartMotion.'+k+'Hint'))+'"><span>'+esc(l10n('chartMotion.'+k))+'</span></button>';
 return row(l10n('disp.motion'),'<div class="pds-tiles pds-multi" role="group" aria-label="'+esc(l10n('chartMotion.menu'))+'">'+MOTION_KINDS.map(b).join('')+'</div>');};
// 4.0.10: 민감도 - drag and wheel speed (x0.6 / x1 / x1.5 / x2.2)
const speedRow=k=>{const cur=chartSpeedSettings()[k],names=['disp.speed.slow','disp.speed.normal','disp.speed.fast','disp.speed.faster'];
 return row(l10n('disp.'+k),'<div class="pds-tiles" role="group" aria-label="'+esc(l10n('disp.'+k))+'">'+SPEED_STEPS.map((v,i)=>'<button type="button" class="pds-tile" data-pds="speed" data-k="'+k+'" data-v="'+v+'" aria-pressed="'+(cur===v)+'" title="'+esc(l10n('disp.'+k+'Hint')+' · ×'+v)+'"><span>'+esc(l10n(names[i]))+'</span></button>').join('')+'</div>');};
// 4.0.10: the kinds are the switch (none ticked = off); short names, the full name on hover
const eventsRow=()=>{const v=chartEventsSettings(),b=(k,label,title)=>'<button type="button" class="pds-tile" data-pds="events" data-k="'+k+'" aria-pressed="'+(v.on&&v[k])+'" title="'+esc(title)+'"><span>'+esc(label)+'</span></button>';
 return row(l10n('disp.events'),'<div class="pds-tiles pds-multi pds-three" role="group" aria-label="'+esc(l10n('chartEvents.menu'))+'">'+b('div',l10n('disp.ev.div'),l10n('chartEvents.kindDiv'))+b('split',l10n('disp.ev.split'),l10n('chartEvents.kindSplit'))+b('earn',l10n('disp.ev.earn'),l10n('chartEvents.kindEarn'))+'</div>');};
// 4.0.10: 매수·매도 표시 (the toolbar icon is kept in code but hidden): off or one of the four looks
// 4.0.14 (user): 모의투자 체결 표시 on/off (violet buy, pink sell; real fills stay blue / orange)
// 4.0.14 (user): 미래 날짜 - dates under the empty right margin
const futureRow=()=>{const on=futureAxisOn(),b=(v,k,t)=>'<button type="button" class="pds-tile" data-pds="future" data-v="'+v+'" aria-pressed="'+(on===(v==='on'))+'" title="'+esc(l10n(t))+'"><span>'+esc(l10n(k))+'</span></button>';
 return row(l10n('disp.future'),'<div class="pds-tiles" role="group" aria-label="'+esc(l10n('disp.future'))+'" title="'+esc(l10n('disp.futureHint'))+'">'+b('off','disp.trade.off','disp.futureOffHint')+b('on','disp.future.on','disp.futureHint')+'</div>');};
const paperRow=()=>{const on=paperMarksOn(),b=(v,k,t)=>'<button type="button" class="pds-tile" data-pds="paper" data-v="'+v+'" aria-pressed="'+(on===(v==='on'))+'" title="'+esc(l10n(t))+'"><span>'+esc(l10n(k))+'</span></button>';
 return row(l10n('disp.paper'),'<div class="pds-tiles" role="group" aria-label="'+esc(l10n('disp.paper'))+'" title="'+esc(l10n('disp.paperHint'))+'">'+b('off','disp.trade.off','disp.paperOffHint')+b('on','disp.paper.on','disp.paperHint')+'</div>');};
const tradeRow=()=>{const cur=tradeMarksOn()?tradeMarkStyle():'off',list=[['off','disp.trade.off','tradeMarks.hide'],['letters','disp.trade.letters','tradeMarks.styleLetters'],['small','disp.trade.small','tradeMarks.styleSmall'],['line','disp.trade.line','tradeMarks.styleLine'],['arrows','disp.trade.arrows','tradeMarks.styleArrows']];
 return row(l10n('disp.trade'),'<div class="pds-tiles" role="group" aria-label="'+esc(l10n('tradeMarks.optLabel'))+'">'+list.map(([v,k,t])=>'<button type="button" class="pds-tile" data-pds="trade" data-v="'+v+'" aria-pressed="'+(cur===v)+'" title="'+esc(l10n(t))+'"><span>'+esc(l10n(k))+'</span></button>').join('')+'</div>');};
 const lk=(name,key)=>row(name,tiles('look',key,LOOK_CHOICES[key],L[key]));
 const tp=(name,key)=>row(name,tiles('tip',key,TIP_CHOICES[key],tip[key]));
 const sec=(title,body,cls='')=>'<section'+(cls?' class="'+cls+'"':'')+'><h4>'+esc(title)+'</h4>'+body+'</section>';
 return '<div class="pds-cols">'
  +(opts.chart?sec(l10n('disp.chart'),row(l10n('disp.scale'),tiles('chart','scale',SCALES.map(v=>[v,priceScaleLabel(v)]),chartScale()))+row(l10n('disp.barBasis'),tiles('chart','view',[['body',l10n('disp.bodyCentered')],['native',l10n('disp.nativeAuto')]],chartView()))+tradeRow()+paperRow()+futureRow()+eventsRow()+motionRow()+speedRow('dragSpeed')+speedRow('wheelSpeed')):'')
  +sec(l10n('disp.bubble'),lk(l10n('disp.shape'),'preset')+lk(l10n('disp.layout'),'layout')+lk(l10n('disp.aboveBelow'),'auto')+lk(l10n('disp.opacity'),'fill'))
  +sec(l10n('disp.tipCard'),tp(l10n('disp.position'),'Mode')+tp(l10n('disp.shape'),'Style'))
  +'</div>'
  +'<div class="pds-foot">'+(opts.chart?'':'<span>'+esc(l10n('disp.foot'))+'</span>')+'<div class="pds-foot-btns"><button type="button" class="pds-reset" data-pds="reset">'+esc(l10n('disp.reset'))+'</button></div></div>';}
// draws the panel into host and keeps it current; returns a function that stops it
export function renderPanel(host,opts={}){ensureCss(host.ownerDocument);host.classList.add('pds');
 let editing=false;
 const paint=()=>{if(editing){const preview=host.querySelector('[data-pds-preview]');if(preview)preview.innerHTML=bigPreview(getLook(),Object.fromEntries(Object.keys(TIP_DEFAULTS).map(k=>[k,getTip(k)])),getDash());return;}
  const y=host.scrollTop,active=host.ownerDocument.activeElement;
  const identity=active&&host.contains(active)?{p:active.dataset.pds,k:active.dataset.k,v:active.dataset.v}:null;
  host.innerHTML=html(opts);host.scrollTop=y;
  if(identity)Array.from(host.querySelectorAll('[data-pds]')).find(b=>b.dataset.pds===identity.p&&b.dataset.k===identity.k&&b.dataset.v===identity.v)?.focus({preventScroll:true});
 };paint();
 const click=e=>{const b=e.target.closest('button[data-pds]');if(!b||!host.contains(b))return;
  // 4.0.11: 기본값으로 also puts the 차트 rows back (scale, bar basis, trade marks, events, motion, sensitivity) when they are shown
  if(b.dataset.pds==='reset'&&host.querySelector('[data-pds=chart]')){setChartScale('linear');setChartView('body');setTradeMarkStyle('letters');(window.tradeMarks?.setVisible||saveTradeMarks)(true);savePaperMarks(true);saveChartEvents({on:true,div:true,split:true,earn:true});saveChartMotion({mouseInertia:true,priceTween:true,drawIn:false,autoFit:true});saveChartSpeed({dragSpeed:1,wheelSpeed:1});setTimeout(paint,60);}
  if(b.dataset.pds==='reset'){ls.set(LOOK_KEY,JSON.stringify(LOOK_DEFAULTS));for(const k of ['Mode','Style'])ls.set('penny.tip'+k,TIP_DEFAULTS[k]);ls.set(DASH_KEY,JSON.stringify(DASH_DEFAULTS));emit();return;}
  if(b.dataset.pds==='speed'){saveChartSpeed({[b.dataset.k]:Number(b.dataset.v)});setTimeout(paint,30);return;}
  if(b.dataset.pds==='motion'){const k=b.dataset.k;saveChartMotion({[k]:!chartMotionSettings()[k]});setTimeout(paint,30);return;}
  if(b.dataset.pds==='events'){const v=chartEventsSettings(),k=b.dataset.k,kinds=['div','split','earn'];
   const next=v.on?{...Object.fromEntries(kinds.map(x=>[x,v[x]])),[k]:!v[k]}:{...Object.fromEntries(kinds.map(x=>[x,x===k])),};saveChartEvents({...next,on:kinds.some(x=>next[x])});setTimeout(paint,30);return;}
  if(b.dataset.pds==='paper'){savePaperMarks(b.dataset.v==='on');setTimeout(paint,30);return;}
  if(b.dataset.pds==='future'){saveFutureAxis(b.dataset.v==='on');setTimeout(paint,30);return;}
  if(b.dataset.pds==='trade'){const v=b.dataset.v,set=on=>window.tradeMarks?.setVisible?window.tradeMarks.setVisible(on):saveTradeMarks(on);if(v==='off')set(false);else{if(tradeMarkStyle()!==v)setTradeMarkStyle(v);if(!tradeMarksOn())set(true);}setTimeout(paint,30);return;}
  if(b.dataset.pds==='chart'){if(b.dataset.k==='scale')setChartScale(b.dataset.v);else setChartView(b.dataset.v);setTimeout(paint,60);return;}
  if(b.dataset.pds==='look'){const k=b.dataset.k;setLook({[k]:k==='preset'?b.dataset.v:Number(b.dataset.v)});}
  else if(b.dataset.pds==='dash'){const k=b.dataset.k;setDash({[k]:k==='on'?b.dataset.v==='true':b.dataset.v});}
  else if(b.dataset.pds==='tip')setTip(b.dataset.k,b.dataset.v);
 };
 const input=e=>{const t=e.target;if(!host.contains(t)||!t.dataset.pds)return;
  editing=true;
  try{if(t.dataset.pds==='dash-bg')setDash({bg:t.value});
   else if(t.dataset.pds==='part-border')setPartBorderColor(t.value);
   else if(t.dataset.pds==='dash-alpha'){const sm=t.closest('label')?.querySelector('small');if(sm)sm.textContent=t.value+'%';setDash({alpha:Number(t.value)});}
  }finally{editing=false;}
 };
 host.addEventListener('click',click);host.addEventListener('input',input);host.addEventListener('change',input);
 const tm=()=>setTimeout(paint,0);addEventListener('penny:tradeMarks',tm);addEventListener('penny:tradeMarksStyle',tm);addEventListener('penny:paperMarks',tm);addEventListener('penny:bodyView',tm);
 const off=onChange(paint);return ()=>{off();removeEventListener('penny:tradeMarks',tm);removeEventListener('penny:tradeMarksStyle',tm);removeEventListener('penny:paperMarks',tm);removeEventListener('penny:bodyView',tm);host.removeEventListener('click',click);host.removeEventListener('input',input);host.removeEventListener('change',input);};
}
let pop=null;
export function closePopup(){if(!pop)return;pop.stop();pop.el.remove();pop.back?.remove();document.removeEventListener('keydown',pop.key,true);pop.anchor?.setAttribute('aria-expanded','false');pop=null;}
// opens the panel as a popup under anchor (or in the middle of the window when there is none); a second call from the same anchor closes it
export function openPopup(anchor){if(pop){const same=pop.anchor===anchor;closePopup();if(same&&anchor)return;}ensureCss();
 const el=document.createElement('div');el.className='pds-pop';el.id='pdsPop';el.setAttribute('role','dialog');el.setAttribute('aria-label',l10n('displayStyle.title'));
 el.innerHTML='<header><strong>'+esc(l10n('displayStyle.button'))+'</strong><span class="pds-sub" title="'+esc(l10n('disp.foot'))+'">'+esc(l10n('disp.global'))+'</span><button type="button" class="pds-x" aria-label="'+esc(l10n('ui.94b7dba15907'))+'">×</button></header><div class="pds-body"></div>';
 const body=el.querySelector('.pds-body'),stop=renderPanel(body,{chart:true});el.querySelector('.pds-x').onclick=closePopup;
 const host=anchor?.closest('dialog')||document.body;   // inside a modal dialog the popup must live in it (the top layer)
 let back=null;if(!anchor){back=document.createElement('div');back.className='pds-back';host.append(back);el.classList.add('center');}
 host.append(el);
 if(anchor){const r=anchor.getBoundingClientRect();el.style.top=Math.round(Math.max(8,Math.min(r.bottom+6,innerHeight-el.offsetHeight-8)))+'px';el.style.left=Math.round(Math.max(8,innerWidth-el.offsetWidth-8))+'px';el.style.maxHeight=Math.max(240,innerHeight-parseFloat(el.style.top)-8)+'px';anchor.setAttribute('aria-expanded','true');}
 // 3.3.16: the popup stays open while the rest of the window is used; it closes only by its x, its own button again, or Esc pressed inside it
 const key=e=>{if(e.key==='Escape'&&el.contains(e.target)){e.stopPropagation();closePopup();}};
 document.addEventListener('keydown',key,true);
 pop={el,back,anchor,stop,key};return el;}
// the top-bar button of the main window, right after 화면 간소화
export function initHeaderButton(head,label=l10n('disp.headLabel'),title=l10n('disp.headTitle')){if(!head||document.getElementById('displayStyleToggle'))return null;ensureCss();
 const b=document.createElement('button');b.id='displayStyleToggle';b.type='button';b.className='simplify-toggle pds-head-btn';b.title=title;b.setAttribute('aria-label',label);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');
 b.innerHTML='<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 4h14v9H9l-4 3v-3H3z" stroke-linejoin="round"/><path d="M10 6.6v.1M10 8.6v2.6" stroke-linecap="round"/></svg><span></span>';b.querySelector('span').textContent=label;
 b.onclick=()=>openPopup(b);const ref=head.querySelector('#dockTabsToggle');if(ref)ref.after(b);else head.append(b);return b;}
if(typeof window!=='undefined')window.pennyDisplayStyle={open:openPopup,close:closePopup,getLook,getTip,getDash,setDash};

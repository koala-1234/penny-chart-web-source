// 4.0.14 (user): hold Alt and a ring of 8 round buttons opens at the cursor; flick the mouse toward one and let go of Alt
// to run it. The 8 slots take any toolbar / shortcut action (SHELF_ACTIONS) and are set in Options › Shortcuts.
// Alt chords stay as they were: another key or a mouse button while Alt is down cancels the menu before (or after) it shows.
import {t as l10n} from './i18n.mjs';
import {SHELF_ACTIONS,actionIcon} from './shelf-model.mjs';
import {modalOpen} from './shortcuts-ui.mjs';
import {eventChord,shortcutLabel,defaults as shortcutDefaults,setKeyWarning} from './shortcut-model.mjs';

const OPT_RING=88,KEY='desktop.radialMenu.v1',HOLD_MS=130,HOLD_MOD=350,DEAD=40,HUB=26,RING=176,SIZE=104;
// Clockwise from the top: N, NE, E, SE, S, SW, W, NW.
export const DEFAULT_SLOTS=['search','draw_trend-line','draw_horizontal-line','draw_long-position','fitView','draw_short-position','undo','screenshotCopy'];
export const DIRS=['radial.dir.n','radial.dir.ne','radial.dir.e','radial.dir.se','radial.dir.s','radial.dir.sw','radial.dir.w','radial.dir.nw'];
const known=id=>SHELF_ACTIONS.some(a=>a.id===id);
export function radialSettings(){let v=null;try{v=JSON.parse(localStorage.getItem(KEY)||'null');}catch{}const slots=Array.from({length:8},(_,i)=>{const id=v?.slots?.[i];return id===''?'':typeof id==='string'&&known(id)?id:DEFAULT_SLOTS[i];});return {enabled:v?.enabled!==false,slots,trigger:validTrigger(v?.trigger)&&!(v.trigger==='Backquote'&&!(v.v>=2))?v.trigger:DEFAULT_TRIGGER};}
// 4.0.18 (user): Alt opens the menu by default, and a key that a shortcut also uses is allowed with a warning; both work. A modifier
// (Alt / Ctrl / Shift): held alone = menu, with another key = the shortcut. A plain key or mouse button bound on its own: a short
// press = the shortcut (replayed on release), held = menu. Settings saved before (no v) hold the old default, the backquote key,
// whenever anything else was changed, so that one becomes the new default.
export const DEFAULT_TRIGGER='Alt';
const MOUSE_CHORD={Mouse1:'MouseMiddle',Mouse3:'MouseBack',Mouse4:'MouseForward'};
function shortcutBindings(){const b=window.appPreferences?.shortcuts;return b&&typeof b==='object'?b:shortcutDefaults();}
function triggerChord(t){if(MODS.includes(t))return null;if(isMouse(t))return MOUSE_CHORD[t]||null;return eventChord({code:t,key:t,type:'keydown'});}
const modName=t=>t==='Control'?'Ctrl':t;
function chordHits(t,chord){if(!chord)return false;if(MODS.includes(t))return chord.split('+').slice(0,-1).includes(modName(t));return chord===triggerChord(t);}
export function triggerConflict(t,bindings=shortcutBindings()){const hits=[];for(const [id,keys] of Object.entries(bindings||{}))for(const k of keys||[])if(chordHits(t,k))hits.push({id,chord:k,label:shortcutLabel(id)});return hits.length?{...hits[0],count:hits.length}:null;}
export const conflictText=(t,c)=>l10n(MODS.includes(t)?'radial.keySharedMod':'radial.keySharedKey',{key:triggerName(t),chord:c.chord,name:c.label,n:c.count});
// 4.0.14 (user): the key that opens the menu can be changed. Modifiers are matched by e.key (Alt, Control, Shift), other keys by
// e.code (Backquote, KeyQ, F2 …), mouse buttons as Mouse1 (wheel), Mouse3 (back), Mouse4 (forward).
const MODS=['Alt','Control','Shift','Meta'];
export const validTrigger=t=>typeof t==='string'&&/^(Alt|Control|Shift|Mouse[134]|[A-Z][A-Za-z0-9]{1,20})$/.test(t)&&!['Escape','Enter','Tab','NumpadEnter'].includes(t);
const isMouse=t=>/^Mouse[134]$/.test(t),mouseButton=t=>Number(t.slice(5));
const keyMatch=(e,t)=>!isMouse(t)&&(MODS.includes(t)?e.key===t:e.code===t);
export function triggerName(t){if(isMouse(t))return l10n('radial.mouse'+t.slice(5));if(t==='Control')return 'Ctrl';if(MODS.includes(t))return t;
 const named={Backquote:'`',Space:'Space',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',CapsLock:'CapsLock'};
 return named[t]||t.replace(/^Key/,'').replace(/^Digit/,'').replace(/^Numpad/,'Num ');}
export function saveRadialSettings(patch){localStorage.setItem(KEY,JSON.stringify({...radialSettings(),...patch,v:2}));dispatchEvent(new CustomEvent('penny:radialMenu'));return radialSettings();}
export function resetRadialSettings(){localStorage.removeItem(KEY);dispatchEvent(new CustomEvent('penny:radialMenu'));return radialSettings();}
const actionOf=id=>SHELF_ACTIONS.find(a=>a.id===id);
const shortLabel=id=>{const a=actionOf(id);return a?a.label.replace(/^[^·(]*· /,'').replace(/\s*\([^)]*\)\s*$/,''):'';};
// Direction from the ring centre: index 0 = up, going clockwise; null inside the dead zone.
export function slotAt(dx,dy){if(Math.hypot(dx,dy)<DEAD)return null;const a=(Math.atan2(dx,-dy)*180/Math.PI+360)%360;return Math.round(a/45)%8;}

const CSS=`.radial-menu{position:fixed;left:0;top:0;width:0;height:0;z-index:10050;pointer-events:none;font-family:system-ui,'Segoe UI','Malgun Gothic',sans-serif}
.radial-menu .rm-ring{position:absolute;left:${-RING-SIZE/2-22}px;top:${-RING-SIZE/2-22}px;width:${2*RING+SIZE+44}px;height:${2*RING+SIZE+44}px;border-radius:50%;background:radial-gradient(circle,rgba(10,10,12,.5) 0,rgba(10,10,12,.32) 58%,rgba(10,10,12,0) 71%);opacity:0;transform:scale(.7);transition:opacity .06s ease-out,transform .09s ease-out}
.radial-menu .rm-ring::after{content:'';position:absolute;left:50%;top:50%;width:${2*RING}px;height:${2*RING}px;margin:-${RING}px 0 0 -${RING}px;border-radius:50%;border:1px solid rgba(255,255,255,.07)}
.radial-menu.is-open .rm-ring{opacity:1;transform:scale(1)}
.radial-menu .rm-hub{position:absolute;left:-${HUB}px;top:-${HUB}px;width:${2*HUB}px;height:${2*HUB}px;border-radius:50%;border:1px solid rgba(255,255,255,.1);background:rgba(22,22,25,.92);box-shadow:0 6px 18px rgba(0,0,0,.4);box-sizing:border-box;opacity:0;transform:scale(.6);transition:opacity .06s,transform .09s ease-out}
.radial-menu.is-open .rm-hub{opacity:1;transform:scale(1)}
.radial-menu .rm-hub i{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px;border-radius:50%;background:#e0b341;box-shadow:0 0 10px rgba(224,179,65,.6);transition:transform .1s ease-out}
.radial-menu .rm-slot{position:absolute;width:${SIZE}px;height:${SIZE}px;margin:-${SIZE/2}px 0 0 -${SIZE/2}px;padding:0 14px;border-radius:50%;border:1px solid rgba(255,255,255,.09);background:linear-gradient(180deg,#2e2e32,#1b1b1e);color:#e2e2e2;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;pointer-events:auto;cursor:pointer;opacity:0;transform:translate(calc(var(--x)*.7),calc(var(--y)*.7)) scale(.7);transition:opacity .06s ease-out,transform .09s ease-out,background .1s,border-color .1s,box-shadow .1s;box-shadow:0 10px 28px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.06)}
.radial-menu.is-open .rm-slot{opacity:1;transform:translate(var(--x),var(--y)) scale(1)}
.radial-menu .rm-slot svg{width:28px;height:28px;flex:none;opacity:.92}
.radial-menu .rm-slot span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;max-width:100%;font-size:11.5px;line-height:1.25;font-weight:500;letter-spacing:-.01em;color:#a3a3a3;word-break:keep-all}
.radial-menu .rm-slot.is-empty{border-style:dashed;background:rgba(27,27,30,.6);box-shadow:none;pointer-events:none}
.radial-menu.is-open .rm-slot.is-empty{opacity:.35}
.radial-menu .rm-slot.is-hot{background:linear-gradient(180deg,rgba(224,179,65,.24),rgba(224,179,65,.1)),linear-gradient(180deg,#2c2b28,#1c1b1a);border-color:rgba(224,179,65,.9);color:#f2c94c;transform:translate(var(--x),var(--y)) scale(1.08);box-shadow:0 0 0 4px rgba(224,179,65,.14),0 14px 34px rgba(0,0,0,.5)}
.radial-menu .rm-slot.is-hot span{color:#f0d68e}
.radial-menu .rm-label{position:absolute;left:0;top:${RING+SIZE/2+20}px;transform:translate(-50%,4px);padding:5px 14px;border-radius:999px;background:rgba(20,20,23,.94);border:1px solid rgba(255,255,255,.1);box-shadow:0 6px 18px rgba(0,0,0,.35);color:#ececec;font-size:13px;line-height:1.4;font-weight:500;white-space:nowrap;opacity:0;transition:opacity .1s,transform .12s}
.radial-menu.is-open .rm-label.has-text{opacity:1;transform:translate(-50%,0)}
@media (prefers-reduced-motion:reduce){.radial-menu .rm-slot,.radial-menu .rm-ring,.radial-menu .rm-hub{transition:opacity .08s}}
#radialOptions{margin:0 0 14px}
#radialOptions .rm-opt-grid{position:relative;flex:none;width:256px;height:256px;margin:0;border-radius:50%;background:radial-gradient(circle,rgba(128,128,128,.1) 0,rgba(128,128,128,.05) 60%,transparent 71%)}
#radialOptions .rm-opt-grid::before{content:'';position:absolute;left:50%;top:50%;width:176px;height:176px;margin:-88px 0 0 -88px;border-radius:50%;border:1px dashed rgba(128,128,128,.3)}
#radialOptions .rm-opt-grid.is-off{opacity:.4;filter:grayscale(1)}
#radialOptions .rm-opt-hub{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;display:grid;place-items:center;font-size:11px;line-height:1.15;text-align:center;padding:0 4px;box-sizing:border-box;word-break:keep-all;font-weight:600;color:#e0b341;border:1px solid rgba(224,179,65,.45);background:rgba(224,179,65,.08)}
#radialOptions .rm-opt-slot{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;transform:translate(var(--x),var(--y));border-radius:50%;border:1px solid rgba(128,128,128,.35);background:linear-gradient(180deg,rgba(128,128,128,.16),rgba(128,128,128,.06));box-shadow:0 4px 12px rgba(0,0,0,.18);transition:border-color .12s,box-shadow .12s,transform .12s}
#radialOptions .rm-opt-slot:hover,#radialOptions .rm-opt-slot:focus-within{border-color:rgba(224,179,65,.9);box-shadow:0 0 0 3px rgba(224,179,65,.18),0 4px 12px rgba(0,0,0,.2);transform:translate(var(--x),var(--y)) scale(1.06)}
#radialOptions .rm-opt-slot.is-empty{border-style:dashed;background:transparent;box-shadow:none}
#radialOptions .rm-opt-face{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:0 5px;pointer-events:none;text-align:center}
#radialOptions .rm-opt-face svg{width:18px;height:18px;flex:none;opacity:.9}
#radialOptions .rm-opt-face b{font-size:16px;font-weight:400;line-height:1;opacity:.5}
#radialOptions .rm-opt-face span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;max-width:100%;font-size:9.5px;line-height:1.15;opacity:.8;word-break:keep-all}
#radialOptions .rm-opt-slot select{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;border-radius:50%}
#radialOptions .rm-opt-hit{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;border-radius:50%;background:transparent;cursor:pointer}
#radialOptions .rm-opt-hit:focus-visible{outline:2px solid #e0b341;outline-offset:2px}
.rm-pick{position:fixed;z-index:2147483000;width:300px;max-height:360px;display:flex;flex-direction:column;border:1px solid rgba(128,128,128,.35);border-radius:10px;background:var(--panel,#1c1c1c);color:inherit;box-shadow:0 12px 32px rgba(0,0,0,.35);overflow:hidden;font-size:12px}
html[data-style=light] .rm-pick{background:#fbf8f1;box-shadow:0 12px 32px rgba(60,45,30,.18)}
.rm-pick input{margin:8px;padding:7px 9px;border:1px solid rgba(128,128,128,.4);border-radius:7px;background:transparent;color:inherit;font:inherit}
.rm-pick .rm-pick-list{overflow:auto;padding:0 4px 6px}
.rm-pick .rm-pick-group{padding:8px 8px 3px;font-size:11px;opacity:.55}
.rm-pick button{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.rm-pick button svg{width:15px;height:15px;flex:none;opacity:.8}
.rm-pick button:hover,.rm-pick button.is-active{background:rgba(224,179,65,.18)}
.rm-pick button.is-current{font-weight:600;color:#e0b341}
.rm-pick .rm-pick-empty{padding:10px;opacity:.6}
/* 4.0.14 (user): tidy block. A one-line summary, label / value rows on one grid, reset and warnings at the foot. */
#radialOptions .rm-opt-body{display:flex;align-items:center;justify-content:flex-start;gap:44px;flex-wrap:wrap;padding:4px 0}
#radialOptions .rm-opt-text{flex:0 1 470px;min-width:300px}
#radialOptions .rm-opt-sub{margin:0 0 14px;font-size:12.5px;line-height:1.5;opacity:.68}
#radialOptions .rm-opt-head{display:grid;grid-template-columns:76px minmax(0,1fr);column-gap:14px;row-gap:11px;align-items:center}
#radialOptions .rm-opt-head .check{grid-column:1/-1;margin:0 0 2px}
#radialOptions .rm-opt-k{font-size:12px;opacity:.58;align-self:start;padding-top:1px}
#radialOptions .rm-opt-k.is-mid{align-self:center;padding-top:0}
#radialOptions .rm-opt-v{font-size:12.5px;line-height:1.55;opacity:.88}
#radialOptions .rm-opt-key{display:flex;align-items:center;gap:10px;margin:0}
#radialOptions .rm-opt-key button{min-width:58px;padding:4px 12px;font-weight:600;color:#e0b341;border-radius:7px}
#radialOptions .rm-opt-key button.is-listening{border-color:#e0b341;color:inherit;font-weight:400}
#radialOptions .rm-opt-key small{font-size:11.5px;opacity:.5}
#radialOptions .rm-opt-foot{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:16px;padding-top:12px;border-top:1px solid rgba(128,128,128,.18)}
#radialOptions .rm-opt-foot #radialReset{padding:4px 12px;font-size:12px}
#radialOptions .rm-opt-warn{margin:0;font-size:12px;line-height:1.5;color:#e8a33d}
html[data-style=light] #radialOptions .rm-opt-key button{color:#a8781a}
html[data-style=light] #radialOptions .rm-opt-warn{color:#b06a12}`;

let skip='',root=null,anchor=null,state='idle',timer=0,center={x:0,y:0},hot=null,slots=[];
const pointer={x:innerWidth/2,y:innerHeight/2,buttons:0,seen:false};
function ensureDom(){
 if(root)return;
 const style=document.createElement('style');style.id='radialMenuStyle';style.textContent=CSS;document.head.append(style);
 root=document.createElement('div');root.className='radial-menu';root.setAttribute('role','menu');root.hidden=true;
 anchor=document.createElement('div');anchor.className='radial-anchor';anchor.style.cssText='position:fixed;width:1px;height:1px;pointer-events:none;opacity:0';
 document.body.append(root,anchor);
}
function paint(){
 const s=radialSettings();slots=s.slots;root.replaceChildren();
 const ring=document.createElement('div');ring.className='rm-ring';const hub=document.createElement('div');hub.className='rm-hub';hub.append(document.createElement('i'));
 root.append(ring,hub);
 slots.forEach((id,i)=>{const b=document.createElement('button');b.type='button';b.className='rm-slot'+(id?'':' is-empty');b.dataset.slot=String(i);b.dataset.action=id;b.setAttribute('role','menuitem');b.tabIndex=-1;
  const a=i*Math.PI/4;b.style.setProperty('--x',Math.round(Math.sin(a)*RING)+'px');b.style.setProperty('--y',Math.round(-Math.cos(a)*RING)+'px');
  if(id){b.innerHTML=actionIcon(id);const t=document.createElement('span');t.textContent=shortLabel(id);b.append(t);b.title=actionOf(id)?.label||id;}
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(id)choose(i);else close();});
  root.append(b);});
 const label=document.createElement('div');label.className='rm-label';root.append(label);
}
function setHot(i){if(i!==null&&!slots[i])i=null;if(i===hot)return;hot=i;for(const b of root.querySelectorAll('.rm-slot'))b.classList.toggle('is-hot',Number(b.dataset.slot)===i);const label=root.querySelector('.rm-label');label.textContent=i===null?'':(actionOf(slots[i])?.label||'');label.classList.toggle('has-text',i!==null);
 const dot=root.querySelector('.rm-hub i');if(dot){const a=i===null?0:i*Math.PI/4,r=i===null?0:HUB*.55;dot.style.transform=`translate(${Math.sin(a)*r}px,${-Math.cos(a)*r}px)`;}}
function open(){
 ensureDom();paint();
 const margin=RING+SIZE/2+8;center={x:Math.min(Math.max(pointer.x,margin),innerWidth-margin),y:Math.min(Math.max(pointer.y,margin),innerHeight-margin-28)};
 root.style.transform=`translate(${center.x}px,${center.y}px)`;anchor.style.left=center.x+'px';anchor.style.top=center.y+'px';
 hot=null;root.hidden=false;state='open';void root.offsetWidth;root.classList.add('is-open');setHot(slotAt(pointer.x-center.x,pointer.y-center.y));
 document.dispatchEvent(new CustomEvent('radial-menu',{detail:{open:true}}));
}
function close(){clearTimeout(timer);timer=0;const was=state;state='idle';if(root&&was==='open'){root.classList.remove('is-open');root.hidden=true;hot=null;document.dispatchEvent(new CustomEvent('radial-menu',{detail:{open:false}}));}}
function choose(i){const id=slots[i];close();if(!id)return;
 window.__radialLast={id,at:Date.now()};
 // Let the Alt keyup / pointer event finish before a popup or a drawing tool takes the focus.
 setTimeout(()=>{try{window.chromeUI?.run?window.chromeUI.run(id,anchor):window.shortcutsUI?.run(id);window.chromeUI?.apply?.();}catch(e){const s=document.querySelector('#status');if(s)s.textContent=e.message;}},0);}
// A short press of an open key that a shortcut also uses: the press was held back, so it is given to the app now.
let replaying=false,pressed=null;
function replay(){const e=pressed;pressed=null;if(!e||!triggerConflict(radialSettings().trigger))return;const target=e.target?.isConnected?e.target:document.body;
 replaying=true;try{target.dispatchEvent(e.type==='keydown'?new KeyboardEvent('keydown',{key:e.key,code:e.code,bubbles:true,cancelable:true,composed:true}):new MouseEvent('mousedown',{button:e.button,buttons:e.buttons,clientX:e.clientX,clientY:e.clientY,bubbles:true,cancelable:true,composed:true}));}finally{replaying=false;}}
const editableTarget=e=>{const owner=e.target?.ownerDocument||document;return !!e.target?.closest?.('input,textarea,select,[contenteditable="true"],[contenteditable=""],[role="textbox"]')||!!owner.activeElement?.closest?.('input,textarea,select,[contenteditable="true"],[contenteditable=""],[role="textbox"]');};
const blocked=e=>editableTarget(e)||modalOpen(document)||window.iconWindowCapturing||document.querySelector('#optionsDialog[open],#shortcutsDialog[open]')||document.fullscreenElement&&!document.fullscreenElement.contains(document.body);
// 4.0.19 (user): the menu shows the moment the key goes down. Only a key that a shortcut also uses waits, to tell the two apart;
// Alt never waits (its default shortcuts moved to Shift, and a chord the user gave Alt closes the menu and still runs).
const holdMs=t=>t==='Alt'||!triggerConflict(t)?0:MODS.includes(t)?HOLD_MOD:HOLD_MS;
function onKeyDown(e){
 if(replaying)return;
 const trig=radialSettings().trigger;
 if(keyMatch(e,trig)){
  const mod=MODS.includes(trig);
  if(e.repeat){if(state!=='idle')e.preventDefault();return;}
  if(state!=='idle'){close();return;}
  const others=(trig!=='Control'&&e.ctrlKey)||(trig!=='Shift'&&e.shiftKey)||(trig!=='Alt'&&e.altKey)||e.metaKey;
  skip=others?'modifier':pointer.buttons?'button':!radialSettings().enabled?'off':editableTarget(e)?'typing':blocked(e)?'blocked':'';if(skip)return;
  if(!mod)e.preventDefault();pressed=mod?null:e;
  const wait=holdMs(trig);if(!wait){open();return;}
  state='pending';timer=setTimeout(()=>{if(state==='pending')open();},wait);return;
 }
 if(state==='idle')return;
 if(state==='open'&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();}
 // Any other key while Alt is down is an Alt chord: the menu steps aside and the chord goes on to its normal handler.
 close();
}
function onKeyUp(e){
 if(!keyMatch(e,radialSettings().trigger))return;
 const was=state;
 if(was==='open'){e.preventDefault();e.stopImmediatePropagation();const i=hot;if(i!==null&&slots[i])choose(i);else close();return;}
 if(was==='pending'){close();e.preventDefault();replay();}
}
function onMove(e){pointer.x=e.clientX;pointer.y=e.clientY;pointer.buttons=e.buttons||0;pointer.seen=true;if(state==='open')setHot(slotAt(e.clientX-center.x,e.clientY-center.y));}
function release(e){const was=state;if(was==='open'){e.preventDefault();e.stopImmediatePropagation();const i=hot;if(i!==null&&slots[i])choose(i);else close();return;}if(was==='pending'){close();e.preventDefault();replay();}}
// With Ctrl / Shift / Alt, or while the menu is off, the button keeps its other jobs (Shift+wheel button = fit).
const mouseTrig=e=>{const s=radialSettings();return !replaying&&s.enabled&&isMouse(s.trigger)&&e.button===mouseButton(s.trigger)&&(state!=='idle'||!(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey));};
function onDown(e){
 if(e.type==='pointerdown'&&mouseTrig(e)){e.preventDefault();e.stopImmediatePropagation();pointer.x=e.clientX;pointer.y=e.clientY;if(state!=='idle'){close();return;}
  skip=blocked(e)?'blocked':'';if(skip)return;pressed=e;
  const wait=holdMs(radialSettings().trigger);if(!wait){open();return;}
  state='pending';timer=setTimeout(()=>{if(state==='pending')open();},wait);return;}
 pointer.buttons=e.buttons||1;if(state==='idle')return;if(state==='open'&&e.target?.closest?.('.radial-menu .rm-slot'))return;close();}
export function initRadialMenu(){
 if(window.radialMenu)return window.radialMenu;
 setKeyWarning(chord=>{const s=radialSettings();return s.enabled&&chordHits(s.trigger,chord)?l10n(MODS.includes(s.trigger)?'radial.chordSharedMod':'radial.chordSharedKey',{chord,key:triggerName(s.trigger)}):'';});
 addEventListener('keydown',onKeyDown,true);addEventListener('keyup',onKeyUp,true);
 addEventListener('pointermove',onMove,true);addEventListener('mousemove',onMove,true);
 addEventListener('pointerdown',onDown,true);addEventListener('pointerup',e=>{pointer.buttons=e.buttons||0;if(mouseTrig(e))release(e);},true);
 // A mouse-button trigger keeps its default off: no middle-click autoscroll, no back / forward navigation.
 for(const type of ['mousedown','mouseup','auxclick'])addEventListener(type,e=>{if(mouseTrig(e)){e.preventDefault();e.stopImmediatePropagation();}},true);
 addEventListener('blur',close);document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
 addEventListener('storage',e=>{if(e.key===KEY&&state==='open')paint();});
 document.addEventListener('options:tab',e=>{if(e.detail==='shortcuts')mountOptions();});
 mountOptions();
 const api={open:()=>{open();},close,state:()=>state,hot:()=>hot,settings:radialSettings,center:()=>({...center}),skipped:()=>skip};
 window.radialMenu=api;return api;
}

// Options › Shortcuts: on/off, the 8 slots and a reset. Saved at once (no Save button needed).
export function mountOptions(){
 const rows=document.querySelector('#shortcutRows');if(!rows||document.querySelector('#radialOptions'))return;
 ensureDom();
 const sec=document.createElement('section');sec.id='radialOptions';sec.className='op-sec';
 const h=document.createElement('h3');
 const head=document.createElement('div');head.className='rm-opt-head';
 const on=document.createElement('label');on.className='check';on.title=l10n('radial.enableHint');const box=document.createElement('input');box.type='checkbox';box.id='radialEnabled';const onText=document.createElement('span');on.append(box,onText);
 const keyLabel=document.createElement('div');keyLabel.className='rm-opt-key';keyLabel.title=l10n('radial.keyHint');const keyText=document.createElement('span');keyText.className='rm-opt-k is-mid';keyText.textContent=l10n('radial.key');
 const keyBtn=document.createElement('button');keyBtn.type='button';keyBtn.id='radialKey';const keyMore=document.createElement('small');keyMore.textContent=l10n('radial.keyChange');keyLabel.append(keyBtn,keyMore);
 // 4.0.16: the options live in their own window (popout.mjs), so the next key is heard there. It used to wait on the main window: the key
 // pressed in the options did nothing, and the next one pressed on the chart was swallowed and became the open key.
 let capturing=null,heard=null;const endCapture=()=>{if(!capturing)return;heard?.removeEventListener('keydown',capturing,true);heard?.removeEventListener('pointerdown',capturing,true);heard?.removeEventListener('keyup',swallow,true);heard=null;capturing=null;keyBtn.classList.remove('is-listening');sync();};
 const swallow=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const warn=document.createElement('p');warn.className='rm-opt-warn';warn.hidden=true;warn.setAttribute('role','alert');
 // an overlapping key is taken, with a note on how the two share it
 const take=t=>{saveRadialSettings({trigger:t});endCapture();const c=triggerConflict(t);warn.textContent=c?conflictText(t,c):'';warn.hidden=!c;};
 keyBtn.onclick=()=>{if(capturing){endCapture();return;}keyBtn.textContent=l10n('radial.keyListen');keyBtn.classList.add('is-listening');
  capturing=e=>{if(e.type==='pointerdown'){if(![1,3,4].includes(e.button))return;swallow(e);take('Mouse'+e.button);return;}
   swallow(e);if(e.key==='Escape'){endCapture();return;}const t=MODS.includes(e.key)?e.key:e.code;if(!validTrigger(t)||t==='Meta')return;take(t);};
  heard=keyBtn.ownerDocument.defaultView||window;heard.addEventListener('keydown',capturing,true);heard.addEventListener('pointerdown',capturing,true);heard.addEventListener('keyup',swallow,true);};
 // leaving the page or closing the options ends the wait
 document.addEventListener('options:tab',e=>{if(e.detail!=='shortcuts')endCapture();});document.querySelector('#optionsDialog')?.addEventListener('close',endCapture);
 const reset=document.createElement('button');reset.type='button';reset.id='radialReset';reset.textContent=l10n('radial.reset');reset.title=l10n('radial.resetHint');
 const cell=(cls,text='')=>{const e=document.createElement('span');e.className=cls;e.textContent=text;return e;};
 const howV=cell('rm-opt-v'),slotV=cell('rm-opt-v',l10n('radial.slots'));
 head.append(on,keyText,keyLabel,cell('rm-opt-k',l10n('radial.howLabel')),howV,cell('rm-opt-k',l10n('radial.slotsLabel')),slotV);
 const foot=document.createElement('div');foot.className='rm-opt-foot';foot.append(reset,warn);
 const note=document.createElement('p');note.className='rm-opt-sub';
 // 4.0.14 (user): the slots are set on a picture of the ring itself. Each circle holds an invisible <select> over it,
 // so a click on the circle opens the action list right there.
 const grid=document.createElement('div');grid.className='rm-opt-grid';
 const hub=document.createElement('div');hub.className='rm-opt-hub';grid.append(hub);
 const groups=new Map();for(const a of SHELF_ACTIONS){const g=a.group||l10n('radial.group.other');if(!groups.has(g))groups.set(g,[]);groups.get(g).push(a);}
 const faces=[];
 const selects=DIRS.map((dir,i)=>{const cell=document.createElement('div');cell.className='rm-opt-slot';const a=i*Math.PI/4;cell.style.setProperty('--x',Math.round(Math.sin(a)*OPT_RING)+'px');cell.style.setProperty('--y',Math.round(-Math.cos(a)*OPT_RING)+'px');
  const face=document.createElement('div');face.className='rm-opt-face';faces.push(face);
  const sel=document.createElement('select');sel.dataset.radialSlot=String(i);sel.setAttribute('aria-label',l10n('radial.title')+' · '+l10n(dir));
  const none=document.createElement('option');none.value='';none.textContent=l10n('radial.empty');sel.append(none);
  for(const [g,list] of groups){const og=document.createElement('optgroup');og.label=g;for(const a of list){const o=document.createElement('option');o.value=a.id;o.textContent=a.label;og.append(o);}sel.append(og);}
  sel.onchange=()=>{const s=radialSettings();s.slots[i]=sel.value;saveRadialSettings({slots:s.slots});sync();};
  const hit=document.createElement('button');hit.type='button';hit.className='rm-opt-hit';hit.dataset.radialPick=String(i);hit.setAttribute('aria-label',l10n('radial.title',{key:''})+' · '+l10n(dir));hit.onclick=()=>openPicker(i,hit,sel);
  cell.append(face,sel,hit);grid.append(cell);return sel;});
 // 4.0.14 (user): the slot list is long, so a slot opens a small list with a search box instead of a plain dropdown
 let pick=null;const closePicker=()=>{if(!pick)return;pick.el.remove();pick.win.removeEventListener('pointerdown',pick.out,true);pick=null;};
 function openPicker(i,anchor,sel){closePicker();const doc=anchor.ownerDocument,el=doc.createElement('div');el.className='rm-pick';el.setAttribute('role','dialog');
  const q=doc.createElement('input');q.type='search';q.placeholder=l10n('radial.search');q.setAttribute('aria-label',l10n('radial.search'));const list=doc.createElement('div');list.className='rm-pick-list';el.append(q,list);
  const cur=radialSettings().slots[i];let items=[],active=0;
  const choose=id=>{sel.value=id;sel.dispatchEvent(new Event('change'));closePicker();anchor.focus();};
  const mark=()=>items.forEach((b,k)=>b.classList.toggle('is-active',k===active));
  const draw=()=>{const t=q.value.trim().toLowerCase();list.replaceChildren();items=[];
   const add=(id,label,icon)=>{const b=doc.createElement('button');b.type='button';b.dataset.id=id;if(icon)b.insertAdjacentHTML('afterbegin',icon);const sp=doc.createElement('span');sp.textContent=label;b.append(sp);if(id===cur)b.classList.add('is-current');b.onclick=()=>choose(id);list.append(b);items.push(b);};
   if(!t)add('',l10n('radial.empty'),'');
   for(const [g,acts] of groups){const hits=acts.filter(a=>!t||(a.label+' '+g+' '+a.id).toLowerCase().includes(t));if(!hits.length)continue;const gh=doc.createElement('div');gh.className='rm-pick-group';gh.textContent=g;list.append(gh);for(const a of hits)add(a.id,a.label,actionIcon(a.id)||'');}
   if(!items.length){const e=doc.createElement('div');e.className='rm-pick-empty';e.textContent=l10n('radial.noMatch');list.append(e);}
   active=0;mark();};
  q.oninput=draw;q.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePicker();anchor.focus();}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(items.length){active=(active+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;mark();items[active].scrollIntoView({block:'nearest'});}}else if(e.key==='Enter'){e.preventDefault();if(items[active])choose(items[active].dataset.id);}};
  doc.body.append(el);draw();
  const r=anchor.getBoundingClientRect(),W=doc.defaultView.innerWidth,H=doc.defaultView.innerHeight;let x=r.right+10,y=r.top-20;if(x+300>W-8)x=Math.max(8,r.left-310);if(y+360>H-8)y=Math.max(8,H-368);el.style.left=x+'px';el.style.top=y+'px';
  const out=e=>{if(!el.contains(e.target)&&e.target!==anchor)closePicker();};doc.defaultView.addEventListener('pointerdown',out,true);pick={el,out,win:doc.defaultView};
  q.focus();}
 const sync=()=>{const s=radialSettings();box.checked=s.enabled;const k=triggerName(s.trigger);h.textContent=l10n('radial.title',{key:k});h.title=l10n('radial.hint',{key:k});note.textContent=l10n('radial.sub');howV.textContent=l10n('radial.how',{key:k});onText.textContent=l10n('radial.enable',{key:k});on.title=l10n('radial.enableHint',{key:k});if(!capturing)keyBtn.textContent=k;hub.textContent=k;selects.forEach((sel,i)=>{const id=s.slots[i];sel.value=id;const face=faces[i];face.parentElement.classList.toggle('is-empty',!id);face.innerHTML=id?actionIcon(id):'<b>+</b>';const t=document.createElement('span');t.textContent=id?shortLabel(id):l10n('radial.empty');face.append(t);face.parentElement.title=l10n(DIRS[i])+' · '+(id?actionOf(id)?.label||id:l10n('radial.empty'))+'\n'+l10n('radial.slotHint');});grid.classList.toggle('is-off',!s.enabled);};
 box.onchange=()=>{saveRadialSettings({enabled:box.checked});sync();};
 addEventListener('penny:radialMenu',()=>{if(sec.isConnected)sync();});
 reset.onclick=()=>{resetRadialSettings();warn.hidden=true;sync();};
 // 4.0.14 (user): text on the left, a smaller ring beside it, so the section stays short
 const body=document.createElement('div');body.className='rm-opt-body';const text=document.createElement('div');text.className='rm-opt-text';text.append(note,head,foot);body.append(text,grid);
 sec.append(h,body);
 const filter=rows.parentElement.querySelector(':scope > .shortcut-filter');
 (filter||rows).before(sec);sync();
}

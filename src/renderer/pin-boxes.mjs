import {t as l10n} from "./i18n.mjs";
// Four big squares for a 4-digit PIN. The 4th digit submits at once (no button). One real <input> sits on top so paste / IME / autofill all keep working.
const CSS='.pin-boxes{position:relative;display:flex;gap:12px;justify-content:center;margin:14px 0}.pin-box{width:58px;height:68px;border:2px solid #515151;border-radius:12px;background:#262626;display:grid;place-items:center;font-size:30px;color:#efefef;transition:border-color .12s,background .12s}.pin-box.active{border-color:#5b9bff;background:#2f2f2f}.pin-box.full{border-color:#838383}.pin-boxes.bad .pin-box{border-color:#e86a6a;animation:pin-shake .32s}.pin-boxes.ok .pin-box{border-color:#3ccf9a}.pin-boxes input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:text;font-size:16px;margin:0;padding:0;border:0;background:transparent}@keyframes pin-shake{20%{transform:translateX(-6px)}60%{transform:translateX(6px)}}@media (prefers-reduced-motion:reduce){.pin-boxes.bad .pin-box{animation:none}}';
let styled=false;
export function pinBoxes({id,label=l10n("ui.39af51a1d4d4"),onComplete}){
 if(!styled){const s=document.createElement('style');s.textContent=CSS;document.head.append(s);styled=true;}
 const wrap=document.createElement('div');wrap.className='pin-boxes';wrap.setAttribute('role','group');wrap.setAttribute('aria-label',label);
 const boxes=Array.from({length:4},()=>{const b=document.createElement('div');b.className='pin-box';b.setAttribute('aria-hidden','true');return b;});
 const input=document.createElement('input');if(id)input.id=id;input.type='password';input.inputMode='numeric';input.maxLength=4;input.autocomplete='off';input.setAttribute('aria-label',label);
 wrap.append(...boxes,input);
 const paint=()=>{const v=input.value;boxes.forEach((b,i)=>{b.textContent=i<v.length?'●':'';b.classList.toggle('full',i<v.length);b.classList.toggle('active',document.activeElement===input&&i===Math.min(v.length,3));});};
 input.addEventListener('input',()=>{input.value=input.value.replace(/\D/g,'').slice(0,4);wrap.classList.remove('bad','ok');paint();if(input.value.length===4)setTimeout(()=>onComplete?.(input.value),60);});
 input.addEventListener('focus',paint);input.addEventListener('blur',paint);
 return {el:wrap,input,get value(){return input.value;},focus(){input.focus();paint();},clear(){input.value='';paint();},fail(){wrap.classList.remove('ok');wrap.classList.add('bad');setTimeout(()=>{input.value='';wrap.classList.remove('bad');paint();input.focus();},380);},ok(){wrap.classList.add('ok');}};
}

import {t as l10n} from './i18n.mjs';
import {call} from './toss-feed.mjs';
// 3.2.70: one inline "키 넣기" box for every feature that stays empty without a key (the 코인흐름 box, generalised).
// The issuing page opens through the main process (app:open-link); a plain <a target=_blank> does nothing in this app.
// fields: [{name,label,type,placeholder}] · save(values) stores them · link: an app:open-link id, or a function for other openers.
const STYLE=`
.key-offer{margin:8px 0;padding:10px 12px;border:1px solid #262626;border-radius:8px;background:#151515;font-size:12px;color:#a1a1a6;text-align:left}
.key-offer h4{margin:0 0 4px;font-size:12px;font-weight:600;color:#ededed}
.key-offer p{margin:0 0 8px;line-height:1.5}
.key-offer .ko-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 6px}
.key-offer input{flex:1;min-width:140px;background:#1d1d1f;color:#e4e4e7;border:1px solid rgba(237,237,237,.12);border-radius:6px;padding:4px 8px;font-size:12px}
.key-offer button{border:1px solid #2e2e2e;border-radius:6px;background:transparent;color:#a1a1a6;font-size:11px;padding:4px 8px;cursor:pointer}
.key-offer button:hover{color:#ededed}
.key-offer button.ko-get{border-color:transparent;color:#7aa7e0;padding-inline:2px}
.key-offer .ko-msg{margin:4px 0 0;min-height:1em}
.key-offer .ko-msg:empty{display:none}
.key-offer+.key-offer{margin-top:0}
`;
let styled=false;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
export const openKeyPage=id=>call('openLink',{id});
export function keyOffer({title,text,fields=[{name:'apiKey',placeholder:'API key'}],save,link,linkLabel,done,extra=[]}){
 if(!styled){styled=true;const s=document.createElement('style');s.textContent=STYLE;document.head.append(s);}
 const box=el('div','key-offer'),msg=el('p','ko-msg');msg.setAttribute('role','status');
 if(title)box.append(el('h4',null,title));if(text)box.append(el('p',null,text));
 const inputs=fields.map(f=>{const i=el('input');i.type=f.type||'password';i.autocomplete=i.type==='password'?'new-password':i.type==='email'?'email':'off';i.placeholder=f.placeholder||'';i.setAttribute('aria-label',f.label||f.placeholder||title||'API key');i.dataset.name=f.name;return i;});
 const row=el('div','ko-row'),saveBtn=el('button',null,l10n('keyOffer.save'));saveBtn.type='button';
 row.append(...inputs);if(inputs.length)row.append(saveBtn);
 if(link){const get=el('button','ko-get',(linkLabel||l10n('keyOffer.get'))+' ↗');get.type='button';get.onclick=async()=>{try{await (typeof link==='function'?link():openKeyPage(link));}catch(e){msg.textContent=e.message;}};row.append(get);}
 for(const x of extra){const b=el('button',null,x.label);b.type='button';b.onclick=x.run;row.append(b);}
 const submit=async()=>{const values=Object.fromEntries(inputs.map(i=>[i.dataset.name,i.value.trim()]));if(inputs.some(i=>!i.value.trim())){msg.textContent=l10n('keyOffer.empty');inputs.find(i=>!i.value.trim())?.focus();return;}
  saveBtn.disabled=true;msg.textContent=l10n('keyOffer.saving');try{await save(values);for(const i of inputs)i.value='';msg.textContent=l10n('keyOffer.saved');done?.();}catch(e){msg.textContent=e.message;}finally{saveBtn.disabled=false;}};
 saveBtn.onclick=submit;for(const i of inputs)i.onkeydown=e=>{if(e.key==='Enter')void submit();};
 box.append(row,msg);box.focusFirst=()=>inputs[0]?.focus();return box;
}

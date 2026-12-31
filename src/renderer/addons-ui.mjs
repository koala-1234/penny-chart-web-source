// Options > Add-ons: add from a file (button or drop), read what it contains and may do, install, on / off, delete.
import {t as l10n} from './i18n.mjs';
import {onAddonsChange} from './addons.mjs';
const MAX=2*1024*1024;
const CSS=`
#options-addons .ad-drop{border:1px dashed #4a4a4a;border-radius:8px;padding:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;color:#b9b9b9}
#options-addons .ad-drop.over{border-color:#8fb7ff;background:#1c2330}
#options-addons .ad-note{min-height:18px;margin:8px 0;color:#b9b9b9;white-space:pre-line}#options-addons .ad-note.bad{color:#ff9a96}
#options-addons .ad-card{border:1px solid #343434;border-radius:8px;background:#1a1a1a;padding:12px 14px;margin:0 0 10px;color:#d4d4d4}
#options-addons .ad-card.review{border-color:#6f8fc4}
#options-addons .ad-head{display:flex;align-items:center;gap:10px}#options-addons .ad-head strong{font-size:14px;color:#f0f0f0;overflow-wrap:anywhere}#options-addons .ad-head .grow{flex:1}
#options-addons .ad-dim{color:#a3a3a3;font-size:12px}
#options-addons .ad-card p{margin:6px 0;overflow-wrap:anywhere}#options-addons .ad-card h5{margin:10px 0 3px;font-size:12px;color:#b4b4b4}
#options-addons .ad-card ul{margin:0;padding-left:18px;font-size:12.5px}#options-addons .ad-bad{color:#ff9a96}
#options-addons .ad-actions{display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:10px;flex-wrap:wrap}
#options-addons .ad-switch{display:inline-flex;align-items:center;gap:7px;cursor:pointer;font-size:12.5px}
html[data-style=light] #options-addons .ad-drop{border-color:#b9ab8b;color:#544f43}html[data-style=light] #options-addons .ad-drop.over{border-color:#3f66a8;background:#eef2fa}
html[data-style=light] #options-addons .ad-note{color:#544f43}html[data-style=light] #options-addons :is(.ad-note.bad,.ad-bad){color:#b3261e}
html[data-style=light] #options-addons .ad-card{border-color:#dccfb3;background:#f9f4e8;color:#26231d}html[data-style=light] #options-addons .ad-card.review{border-color:#3f66a8}
html[data-style=light] #options-addons .ad-head strong{color:#26231d}html[data-style=light] #options-addons .ad-dim{color:#665f52}html[data-style=light] #options-addons .ad-card h5{color:#544f43}`;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(text,cls,run)=>{const b=el('button',cls,text);b.type='button';b.onclick=run;return b;};
const PERMS={'chart.read':'addons.perm.chart','quotes.read':'addons.perm.quotes','candles.read':'addons.perm.candles','symbols.open':'addons.perm.open',storage:'addons.perm.storage'};

export function initAddonOptions(panel){
 const css=document.createElement('style');css.textContent=CSS;document.head.append(css);
 const sec=el('section','op-sec'),note=el('div','ad-note'),review=el('div'),list=el('div');note.setAttribute('role','status');
 const file=el('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
 const drop=el('div','ad-drop');drop.append(button(l10n('addons.add'),'primary',()=>file.click()),el('span',null,l10n('addons.drop')),file);
 sec.append(el('h3',null,l10n('options.addons')),el('p','hint',l10n('addons.intro')),drop,note,review,el('h3',null,l10n('addons.installed')),list);panel.append(sec);
 const say=(text,bad=false)=>{note.textContent=text||'';note.classList.toggle('bad',bad);};
 const parts=(box,a)=>{
  const names=[...a.indicators.map(i=>l10n('addons.indicator')+' · '+i.name),...a.panels.map(p=>l10n('addons.panel')+' · '+p.title)],ul=el('ul');for(const n of names)ul.append(el('li',null,n));
  box.append(el('h5',null,l10n('addons.contains')),ul);
  const perms=el('ul');for(const p of a.permissions)perms.append(el('li',null,l10n(PERMS[p]||'addons.failed')));if(!a.permissions.length)perms.append(el('li',null,l10n('addons.perm.none')));
  box.append(el('h5',null,l10n('addons.permissions')),perms);
 };
 const head=a=>{const h=el('div','ad-head');h.append(el('strong',null,a.name||a.id));if(a.version)h.append(el('span','ad-dim','v'+a.version));if(a.author)h.append(el('span','ad-dim',a.author));h.append(el('span','grow'));return h;};
 const errors=list=>{const ul=el('ul','ad-bad');for(const e of list.slice(0,8))ul.append(el('li',null,(e.path==='$'?'':e.path.replace(/^\$\./,'')+': ')+e.message));return ul;};

 let reading=0;
 async function open(f){
  const turn=++reading;review.replaceChildren();say('');if(!f)return;
  try{
   if(f.size>MAX)throw Error(l10n('addons.err.size'));
   const text=await f.text(),r=await window.pennyAddons.inspect(text);if(turn!==reading)return;
   const box=el('article','ad-card review');
   if(!r.valid){box.append(el('strong','ad-bad',f.name+' · '+l10n('addons.invalid')),errors(r.errors));review.append(box);return;}
   const a=r.addon,h=head(a);if(r.installed)h.append(el('span','ad-dim',l10n('addons.replaces',{version:r.installed})));
   box.append(h);if(a.description)box.append(el('p',null,a.description));parts(box,a);box.append(el('p','ad-dim',l10n('addons.never')));
   const row=el('div','ad-actions'),go=button(l10n(r.installed?'addons.update':'addons.install'),'primary',async()=>{
    for(const b of row.children)b.disabled=true;say(l10n('addons.checking'));
    try{await window.pennyAddons.install(text);if(turn===reading)review.replaceChildren();say(l10n('addons.done.install',{name:a.name})+(a.indicators.length?'\n'+l10n('addons.where.indicator'):''));}
    catch(e){say(e.message,true);for(const b of row.children)b.disabled=false;}
   });
   row.append(button(l10n('addons.cancel'),'',()=>review.replaceChildren()),go);box.append(row);review.append(box);
  }catch(e){if(turn===reading)say(e.message,true);}
 }
 file.onchange=()=>{const f=file.files[0];file.value='';void open(f);};
 const files=e=>[...(e.dataTransfer?.types||[])].includes('Files');
 sec.addEventListener('dragover',e=>{if(!files(e))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';drop.classList.add('over');});
 sec.addEventListener('dragleave',e=>{if(!sec.contains(e.relatedTarget))drop.classList.remove('over');});
 sec.addEventListener('drop',e=>{if(!files(e))return;e.preventDefault();e.stopPropagation();drop.classList.remove('over');void open(e.dataTransfer.files[0]);});

 const busy=new Set();let confirming='';
 async function run(id,fn,done){if(busy.has(id))return;busy.add(id);draw();say('');try{await fn();say(done);}catch(e){say(e.message,true);}finally{busy.delete(id);draw();}}
 function card(a){
  const box=el('article','ad-card'),h=head(a),name=a.name||a.id,wait=busy.has(a.id);box.dataset.addon=a.id;box.append(h);
  if(!a.ok)box.append(el('p','ad-bad',l10n('addons.broken')),errors(a.errors));
  else{
   const label=el('label','ad-switch'),sw=el('input');sw.type='checkbox';sw.setAttribute('role','switch');sw.checked=a.enabled&&!a.blocked;sw.disabled=wait||!!a.blocked;sw.setAttribute('aria-label',name);
   sw.onchange=()=>{const want=sw.checked;void run(a.id,()=>window.pennyAddons.enable(a.id,want),l10n(want?'addons.done.on':'addons.done.off',{name}));};
   label.append(sw,el('span',null,l10n(sw.checked?'addons.on':'addons.off')));h.append(label);
   if(a.description)box.append(el('p',null,a.description));if(a.blocked)box.append(el('p','ad-bad',a.blocked));
   const failure=window.pennyAddons.failure(a.id);if(failure)box.append(el('p','ad-bad',l10n('addons.lastError')+' '+failure));
   parts(box,a);
  }
  const row=el('div','ad-actions');
  if(confirming===a.id)row.append(el('span','ad-bad',l10n('addons.confirm')),button(l10n('addons.cancel'),'',()=>{confirming='';draw();}),button(l10n('addons.delete'),'ad-delete-yes',()=>{confirming='';void run(a.id,()=>window.pennyAddons.remove(a.id),l10n('addons.done.remove',{name}));}));
  else row.append(button(l10n('addons.delete'),'ad-delete',()=>{confirming=a.id;draw();}));
  for(const b of row.querySelectorAll('button'))b.disabled=wait;
  box.append(row);return box;
 }
 function draw(){const items=window.pennyAddons?.items()||[];list.replaceChildren(...(items.length?items.map(card):[el('p','hint',l10n('addons.empty'))]));}
 document.addEventListener('options:tab',e=>{if(e.detail==='addons')void window.pennyAddons?.refresh().then(draw).catch(x=>say(x.message,true));});
 onAddonsChange(draw);draw();
 return {open,draw};
}

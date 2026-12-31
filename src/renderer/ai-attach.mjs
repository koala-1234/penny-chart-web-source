import {t as l10n} from "./i18n.mjs";
// Attachments (button, paste, drag-drop) and voice input shared by the AI tab and the floating AI bar.
// Files are read here and sent with the question; the main process saves them for the run (agent-bridge.cjs).
// 3.2.79: 20 files of up to 25 MB; a .zip is opened by the main process (attach-unzip.cjs)
const MAX_FILES=20,MAX_BYTES=25*1024*1024;
const MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const CLIP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.2 17.2a1.7 1.7 0 0 1-2.4-2.4L14.5 7"/></svg>';
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+'MB':Math.max(1,Math.round(n/1024))+'KB';
async function toBase64(file){const buf=new Uint8Array(await file.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=0x8000)s+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));return btoa(s);}
export function initAttachments({anchor,input,host,notify=()=>{}}){
 // anchor: element the buttons are inserted before; host: element receiving the chip row (before `input`'s wrapper) and drag-drop
 const files=[];
 const chips=document.createElement('div');chips.className='ai-att-chips';chips.hidden=true;
 const mk=(cls,title,html)=>{const b=document.createElement('button');b.type='button';b.className='ai-tool '+cls;b.title=title;b.setAttribute('aria-label',title);b.innerHTML=html;return b;};
 const attachBtn=mk('ai-attach-btn',l10n("menus.703da3c1282f"),CLIP),micBtn=mk('ai-mic-btn',l10n("menus.cf029851ae19"),MIC);
 const picker=document.createElement('input');picker.type='file';picker.multiple=true;picker.hidden=true;
 anchor.before(attachBtn,micBtn);host.append(picker);input.before(chips);
 const paint=()=>{chips.hidden=!files.length;chips.replaceChildren(...files.map((f,i)=>{const c=document.createElement('span');c.className='ai-chip';
   if(f.preview){const im=document.createElement('img');im.src=f.preview;im.alt='';c.append(im);}
   const t=document.createElement('span');t.textContent=f.name+' · '+kb(f.size);const x=document.createElement('button');x.type='button';x.textContent='×';x.title=l10n("ui.191b58296d0e");x.setAttribute('aria-label',f.name+l10n("ui.177e68601feb"));x.onclick=()=>{files.splice(i,1);paint();};c.append(t,x);return c;}));
  attachBtn.classList.toggle('on',files.length>0);};
 async function add(list){for(const f of list){if(files.length>=MAX_FILES){notify(l10n("ui.d86600d30df8")+MAX_FILES+l10n("ui.d977a2117f78"));break;}
   if(f.size>MAX_BYTES){notify(f.name+l10n("ui.c702c254c8bd")+kb(MAX_BYTES)+l10n("ui.16707dd90533"));continue;}
   try{files.push({name:f.name||l10n("ui.1687d5fc3f16")+(String(f.type).split('/')[1]||'png'),type:f.type,size:f.size,data:await toBase64(f),preview:f.type.startsWith('image/')?URL.createObjectURL(f):''});}catch(e){notify(l10n("ui.2419e81d8cef")+e.message);}}
  paint();}
 attachBtn.onclick=()=>picker.click();
 picker.onchange=()=>{void add([...picker.files]);picker.value='';};
 input.addEventListener('paste',e=>{const fs=[...(e.clipboardData?.files||[])];if(fs.length){e.preventDefault();void add(fs);}});
 for(const t of ['dragenter','dragover'])host.addEventListener(t,e=>{if(e.dataTransfer?.types?.includes('Files')){e.preventDefault();host.classList.add('ai-drop');}});
 host.addEventListener('dragleave',e=>{if(!host.contains(e.relatedTarget))host.classList.remove('ai-drop');});
 host.addEventListener('drop',e=>{host.classList.remove('ai-drop');if(e.dataTransfer?.files?.length){e.preventDefault();void add([...e.dataTransfer.files]);}});
 // ---- voice: Electron has no speech service of its own, so the button opens Windows voice typing (Win+H) for the input ----
 micBtn.onclick=async()=>{input.focus();const r=await window.tossDesk?.voiceDictate?.();if(r&&r.ok===false)notify(r.error.message);else notify(l10n("ui.88137ea4bc24"));};
 return {
  has:()=>files.length>0,
  // returns the payload for ai:run and clears the chips
  take(){const out=files.map(({name,type,size,data})=>({name,type,size,data}));const names=files.map(f=>f.name);for(const f of files)if(f.preview)URL.revokeObjectURL(f.preview);files.length=0;paint();return {payload:out,names};},
  clear(){files.length=0;paint();}
 };
}

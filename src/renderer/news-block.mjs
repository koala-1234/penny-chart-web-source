import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// Sub-tab block "news": headlines from the app's own news sources (FinancialJuice / CNBC / 한국경제), filtered by scope and keywords.
// Display only: titles are set as plain text, links open through the app's host-restricted opener, nothing is executed.
import {mergeNews,filterNews} from './news-merge.mjs';
import {loadNews} from './news-ticker.mjs';
const SCOPES={mixed:l10n("ui.934dd25ec5f7"),urgent:l10n("ui.989a63b48cb4"),global:l10n("ui.98a07411ea35"),korea:l10n("menus.900e95b6971a")};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const ago=t=>{if(!t)return '';const m=Math.round((Date.now()-t)/60000);if(m<1)return l10n("menus.aec5ef394a22");if(m<60)return m+l10n("menus.e08617f2861c");const h=Math.round(m/60);if(h<24)return h+l10n("menus.92ea78bd9efd");return Math.round(h/24)+l10n("menus.a3aff1dfc0bd");};
function highlight(node,title,keywords){
 const ks=(keywords||[]).filter(Boolean);if(!ks.length){node.textContent=title;return;}
 const low=title.toLowerCase();let i=0;
 while(i<title.length){let hit=-1,len=0;for(const k of ks){const p=low.indexOf(k.toLowerCase(),i);if(p>=0&&(hit<0||p<hit)){hit=p;len=k.length;}}
  if(hit<0){node.append(title.slice(i));break;}node.append(title.slice(i,hit));node.append(el('mark',null,title.slice(hit,hit+len)));i=hit+len;}
}
export function mountNewsBlock(host,cfg){
 clearInterval(host._newsTimer);
 const scope=SCOPES[cfg.scope]?cfg.scope:'mixed',limit=cfg.limit||10,keywords=cfg.keywords||[];
 const box=el('section','news-block');
 const head=el('div','nb-head');head.append(el('strong',null,cfg.label||l10n("ui.3a465d8db953")),el('span','nb-scope',SCOPES[scope]));
 const refresh=el('button','nb-refresh',l10n("ui.deb94acf38da"));refresh.type='button';refresh.setAttribute('aria-label',l10n("menus.ed94f1d191e5"));head.append(refresh);
 const chips=el('div','nb-chips');for(const k of keywords)chips.append(el('span','nb-chip',k));
 const list=el('div','nb-list');list.setAttribute('role','list');const foot=el('p','nb-foot');foot.setAttribute('role','status');
 box.append(head);if(keywords.length)box.append(chips);box.append(list,foot);host.append(box);
 let busy=false;
 async function paint(force){
  if(busy)return;busy=true;refresh.disabled=true;foot.textContent=l10n("ui.c78656b44510");
  try{
   const c=await loadNews(force),got=[c.global,c.korea,c.fj].some(Boolean);
   if(!got){list.replaceChildren(el('p','nb-empty',l10n("menus.b3005d6f185c")));foot.textContent='';return;}
   const items=filterNews(mergeNews({global:c.global,korea:c.korea,fj:c.fj},scope,200),keywords).slice(0,limit);
   list.replaceChildren();
   if(!items.length)list.append(el('p','nb-empty',keywords.length?l10n("menus.b4b152855ec5")+keywords.join(', ')+')':l10n("menus.6a32e5604b54")));
   for(const n of items){
    const row=el('button','nb-item');row.type='button';row.setAttribute('role','listitem');row.title=n.source+l10n("menus.e940048eab22");
    const tag=n.urgent?[l10n("ui.1838bf1eb03c"),'urgent']:n.region==='korea'?[l10n("menus.900e95b6971a"),'korea']:[l10n("ui.98a07411ea35"),'global'];
    const title=el('span','nb-title');highlight(title,n.title,keywords);
    row.append(el('span','nb-tag '+tag[1],tag[0]),title,el('span','nb-meta',[n.source,ago(n.time)].filter(Boolean).join(' · ')));
    row.onclick=()=>{if(n.url)void window.tossDesk.stockNewsOpen(n.url);};list.append(row);
   }
   foot.textContent=new Date().toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})+l10n("menus.43bceff66350");
  }catch(e){list.replaceChildren(el('p','nb-empty',l10n("menus.a5f7d7f3d049")));foot.textContent='';}
  finally{busy=false;refresh.disabled=false;}
 }
 refresh.onclick=()=>void paint(true);
 void paint(false);
 host._newsTimer=setInterval(()=>{if(!host.isConnected){clearInterval(host._newsTimer);return;}if(document.hidden||host.hidden||window.backgroundRendering?.sleeping)return;void paint(false);},300000);
 return box;
}

import {PANEL_NAMES} from './presentation-ui.mjs';
import {t as l10n} from "./i18n.mjs";
const PANELS=Object.entries(PANEL_NAMES);
// 설정은 성격별로 묶어 보여 준다. id는 optionsTabs.open()에 그대로 넘긴다.
const SETTING_GROUPS=[
 [l10n("options.general"),[['connections',l10n("ui.52b7ec5f7656")],['preferences',l10n("options.preferences")]]],
 ['AI',[['models',l10n("ui.a1f281d97f70")],['presets',l10n("ui.cd91f7e28903")]]],
 [l10n("menus.a473318a074e"),[['chart',l10n("options.chartBehavior")],['display',l10n('options.chartLook')],['toolbars',l10n("ui.1418ddff7b43")],['subtabs',l10n('options.subtabs')],['shortcuts',l10n("ui.85679b8aaf98")]]],
 [l10n("menus.155e2ccf5d56"),[['setup',l10n("ui.e62a8e642e4a")],['data',l10n("ui.be6117469cad")],['about',l10n("ui.535b33804009")]]],
];
const PANEL_ICON={watch:'star',screenResults:'screener',company:'info',ai:'spark',news:'news',account:'wallet',order:'order',flow:'flow',macro:'macro',script:'script',backtest:'backtest',layers:'pen',alerts:'bell',data:'db',objects:'layers'};
const LAYOUT_ICON={single:'l-single',columns:'l-columns',rows:'l-rows',quad:'l-quad',analysis:'l-analysis'};
const TITLES={panels:l10n("ui.5db3e5f5433f"),settings:l10n("ui.c14a567ea996"),layout:l10n("ui.582ac503a807"),tools:l10n("ui.b80ec210bc0e")};
// 24×24 선 아이콘. 값 하나가 path 여러 개이면 공백 두 칸으로 나눈다.
const ICONS={
 compass:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z  M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z',
 panels:'M4 5h16v14H4z  M10 5v14',layout:'M4 5h16v14H4z  M4 12h16  M12 5v14',
 tools:'M4 7h9  M17 7h3  M4 17h3  M11 17h9  M15 4.5v5  M9 14.5v5',
 settings:'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z  M12 3v2.5  M12 18.5V21  M3 12h2.5  M18.5 12H21  M5.6 5.6l1.8 1.8  M16.6 16.6l1.8 1.8  M18.4 5.6l-1.8 1.8  M7.4 16.6l-1.8 1.8',
 keyboard:'M3 7h18v10H3z  M7 10.5h.01  M11 10.5h.01  M15 10.5h.01  M7.5 14h9',
 plus:'M12 5v14  M5 12h14',save:'M5 4h11l3 3v13H5z  M8 4v5h7V4  M8 20v-6h8v6',
 info:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z  M12 11v5  M12 8h.01',
 camera:'M4 8h4l2-2h4l2 2h4v11H4z  M12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
 download:'M12 4v11  M7 11l5 5 5-5  M5 20h14',
 screener:'M4 5h16l-6 8v6l-4-2v-4z',script:'M8 8l-4 4 4 4  M16 8l4 4-4 4  M13.5 6l-3 12',
 backtest:'M4 4v16h16  M8 15l3-4 3 2 5-6',full:'M4 9V4h5  M20 9V4h-5  M4 15v5h5  M20 15v5h-5',
 side:'M4 5h16v14H4z  M9 5v14',sideR:'M4 5h16v14H4z  M15 5v14',simplify:'M4 7h16  M7 12h10  M10 17h4',
 star:'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z',
 spark:'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z  M19 16v4  M17 18h4',
 news:'M5 5h12v14H7a2 2 0 0 1-2-2z  M17 9h3v8a2 2 0 0 1-2 2  M8 9h6  M8 13h6',
 wallet:'M4 7h15v12H4z  M4 7l12-3v3  M15 13h.01',order:'M5 4h14v16H5z  M8 9h8  M8 13h8  M8 17h4',
 flow:'M4 17l5-5 4 3 7-8  M15 7h5v5',macro:'M4 20V8  M10 20V4  M16 20v-9  M22 20H2',
 pen:'M4 20l4-1 11-11-3-3L5 16z  M14 7l3 3',bell:'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z  M10 20h4',
 db:'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3z  M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6  M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6',
 layers:'M12 4l8 4-8 4-8-4z  M4 12l8 4 8-4  M4 16l8 4 8-4',chart:'M4 19V5  M8 16l3-5 3 3 5-7',back:'M15 5l-7 7 7 7',
 'l-single':'M4 5h16v14H4z','l-columns':'M4 5h16v14H4z  M12 5v14','l-rows':'M4 5h16v14H4z  M4 12h16',
 'l-quad':'M4 5h16v14H4z  M4 12h16  M12 5v14','l-analysis':'M4 5h16v14H4z  M13 5v14  M13 12h7',
 heatmap:'M4 4h7v7H4z  M13 4h7v7h-7z  M4 13h7v7H4z  M13 13h7v7h-7z',
 dot:'M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
};
const icon=name=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','penny-menu-icon');s.setAttribute('aria-hidden','true');for(const d of (ICONS[name]||ICONS.dot).split('  ')){const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',d);s.append(p);}return s;};

export function initAppMenu(){
 const utility=document.querySelector('#windowUtilityHeader');let anchor=utility?.querySelector('.app-mark')||(!utility&&document.querySelector('#workspaceHeader .app-mark'));
 if(!anchor&&utility){anchor=document.createElement('button');anchor.className='app-mark';anchor.innerHTML='<img src="./assets/penny-head.png" alt="Penny">';utility.prepend(anchor);}
 if(!anchor)return;anchor.id='pennyAppMenu';anchor.setAttribute('role','button');anchor.tabIndex=0;anchor.title=l10n("ui.2c57b1b303fb");anchor.setAttribute('aria-label',l10n("ui.2c57b1b303fb"));anchor.setAttribute('aria-haspopup','menu');anchor.setAttribute('aria-expanded','false');
 let menu=null,sub=null,subOwner=null,hoverTimer=0;
 const status=error=>{const el=document.querySelector('#status');if(el)el.textContent=error.message||String(error);};
 // 하위 메뉴는 전체 메뉴 옆에 따로 펼친다(전체 메뉴는 그대로 남음)
 function closeSub(){clearTimeout(hoverTimer);sub?.remove();sub=null;subOwner?.setAttribute('aria-expanded','false');subOwner?.classList.remove('is-open');subOwner=null;}
 function close(focus=false){closeSub();menu?.remove();menu=null;anchor.setAttribute('aria-expanded','false');if(focus)anchor.focus();}
 const run=fn=>async()=>{close();try{await fn();}catch(e){status(e);}};
 const click=id=>document.querySelector('#'+id)?.click();
 async function showPanel(id){if(window.desktopWindow?.panelOnly){const r=await window.tossDesk.panelDetach(id);if(!r.ok)throw Error(r.error.message);}else await window.desk?.selectTab(id);}

 // 페이지 하나(home·panels·layout·tools·settings)의 항목을 el에 채운다
 function fill(el,next){
  const label=text=>{const d=document.createElement('div');d.className='penny-menu-label';d.textContent=text;d.setAttribute('role','presentation');el.append(d);};
  function item(text,fn,{id,sub=false,check,ico,hint}={}){
   const b=document.createElement('button');b.type='button';b.className='penny-menu-item';if(id)b.dataset.menuAction=id;
   b.setAttribute('role',check===undefined?'menuitem':'menuitemcheckbox');if(check!==undefined){b.setAttribute('aria-checked',String(check));if(check)b.classList.add('is-on');}
   b.append(ico?icon(ico):Object.assign(document.createElement('span'),{className:'penny-menu-icon'}));
   const body=document.createElement('span');body.className='penny-menu-text';const t=document.createElement('span');t.textContent=text;body.append(t);
   if(hint){const h=document.createElement('small');h.textContent=hint;body.append(h);}
   b.append(body);
   if(check!==undefined){const mark=document.createElement('span');mark.className='penny-menu-check';mark.textContent=check?'●':'';b.append(mark);}
   if(sub){b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');const arrow=document.createElement('span');arrow.textContent='›';arrow.className='penny-menu-arrow';b.append(arrow);b.onclick=()=>openSub(fn,b,true);b.onmouseenter=()=>{clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>openSub(fn,b),110);};b.onkeydown=e=>{if(e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();openSub(fn,b,true);}};}else{b.onclick=run(fn);if(el===menu)b.onmouseenter=()=>{clearTimeout(hoverTimer);hoverTimer=setTimeout(closeSub,220);};}
   el.append(b);return b;
  }
  function divider(){const hr=document.createElement('hr');el.append(hr);}
  const panelOnly=!!window.desktopWindow?.panelOnly;
  if(next==='home'){
   item(l10n('backtestLab.190'),()=>window.backtestLabEntry?.fromActiveChart(),{id:'backtestLab',ico:'backtest',hint:l10n('backtestLab.menuHint')});
   item(l10n("ui.b3875d6d8ec7"),()=>(window.openCompassTab||window.tossDesk.openCompass)(),{id:'campus',ico:'compass',hint:l10n("menus.f25a4a86b605")});
    item(l10n('compass.dash.heatmap'),()=>(window.openCompassTab||window.tossDesk.openCompass)({page:'heatmap'}),{id:'heatmap',ico:'heatmap'});
   item(l10n("ui.f9a9fbdeb314"),()=>window.tossDesk.openScreener(),{id:'screener',ico:'screener',hint:l10n("menus.d07932bb45e1")});
   item(l10n("ui.5db3e5f5433f"),'panels',{id:'panels',sub:true,ico:'panels',hint:l10n("menus.21fb57b96c0b")});
   if(!panelOnly)item(l10n("ui.582ac503a807"),'layout',{id:'layout',sub:true,ico:'layout',hint:l10n("menus.16162c017a4d")});
   item(l10n("ui.b80ec210bc0e"),'tools',{id:'tools',sub:true,ico:'tools',hint:l10n("menus.7d4b4e09fcd9")});
   divider();
   item(l10n("ui.c14a567ea996"),'settings',{id:'settings',sub:true,ico:'settings'});
   item(l10n("ui.85679b8aaf98"),()=>window.optionsTabs.open('shortcuts'),{id:'shortcuts',ico:'keyboard'});
   if(!panelOnly){divider();item(l10n("ui.be315a2f37ca"),()=>click('newWorkspace'),{id:'newWorkspace',ico:'plus'});item(l10n("ui.4a1603b09cb9"),()=>click('workspaceSave'),{id:'save',ico:'save'});}
   divider();item(l10n("ui.535b33804009"),()=>window.optionsTabs.open('about'),{id:'about',ico:'info'});
  }else if(next==='settings'){
   for(const [group,list]of SETTING_GROUPS){label(group);for(const [id,text]of list)item(text,()=>window.optionsTabs.open(id),{id:'settings-'+id});}
  }else if(next==='panels'){
   const custom=window.personalization?.state()?.customTabs||[];
   const charts=!panelOnly?(window.grid?.cells()||[]).map((c,i)=>['chart:'+c.id,l10n("ui.9ce6ed5fa4a9")+(i+1)+' · '+c.widget.symbol()]):[];
   if(charts.length){label(l10n("ui.06c8ed229746"));for(const [id,text]of charts)item(text,()=>showPanel(id),{id:'panel-'+id,ico:'chart'});}
   label(l10n("ui.5db3e5f5433f"));for(const [id,text]of PANELS)item(text,()=>showPanel(id),{id:'panel-'+id,ico:PANEL_ICON[id]});
   if(custom.length){label(l10n("menus.d776dd958e48"));for(const t of custom)item(t.title,()=>showPanel(t.id),{id:'panel-'+t.id,ico:'dot'});}
  }else if(next==='layout'){
   label(l10n("ui.380a547835c5"));for(const [id,text]of [['single',l10n("ui.4a69db22c2ac")],['columns',l10n("ui.2ff3c115fdc1")],['rows',l10n("ui.08d88300fb16")],['quad',l10n("ui.b5bda0b8d450")],['analysis',l10n("menus.322473b70674")]])item(text,()=>window.dockWorkspace?.preset(id),{id:'layout-'+id,ico:LAYOUT_ICON[id]});
   label(l10n("menus.d4d553edf90b"));item(l10n("menus.197c51833894"),()=>window.dockWorkspace?.toggleSide('left'),{ico:'side'});item(l10n("menus.2297f8cb31f4"),()=>window.dockWorkspace?.toggleSide('right'),{ico:'sideR'});item(l10n("ui.65575a7c846c"),()=>window.screenSimplify?.toggle(),{ico:'simplify',check:document.querySelector('#dockTabsToggle')?.getAttribute('aria-pressed')==='true'});item(l10n("ui.7c68cb9a9188"),()=>window.tossDesk.toggleFullscreen(),{ico:'full'});
  }else if(next==='tools'){
   label(l10n("menus.d5ce088d01e0"));item(l10n("ui.99e294d39622"),()=>showPanel('script'),{ico:'script'});item(l10n("ui.175b9028ef07"),()=>showPanel('backtest'),{ico:'backtest'});
   label(l10n("ui.feccdc2efacb"));item(l10n("ui.632077b43425"),()=>window.chartCapture?.save(),{ico:'camera'});item(l10n("menus.d69f74c1c7c3"),()=>click('openHistory'),{ico:'download'});
   label(l10n("ui.43c786f1c1ef"));item(l10n("ui.db8c5b207444"),()=>window.shelfEditor?.open('head'),{ico:'tools'});
  }
 }
 const navKeys=(el,e)=>{const bs=[...el.querySelectorAll('button:not(:disabled)')],i=bs.indexOf(document.activeElement);if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return false;e.preventDefault();e.stopPropagation();bs[e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length]?.focus();return true;};
 function openSub(next,owner,focus=false){
  clearTimeout(hoverTimer);
  if(sub&&subOwner===owner){if(focus)sub.querySelector('.penny-menu-item')?.focus();return;}
  closeSub();sub=document.createElement('div');sub.className='penny-main-menu penny-sub-menu';sub.setAttribute('role','menu');sub.setAttribute('aria-label',TITLES[next]);
  fill(sub,next);document.body.append(sub);subOwner=owner;owner.setAttribute('aria-expanded','true');owner.classList.add('is-open');
  const m=menu.getBoundingClientRect(),r=owner.getBoundingClientRect();let left=m.right+4;if(left+sub.offsetWidth>innerWidth-8)left=Math.max(8,m.left-sub.offsetWidth-4);
  sub.style.left=left+'px';sub.style.top=Math.max(8,Math.min(innerHeight-sub.offsetHeight-8,r.top-6))+'px';
  sub.onmouseenter=()=>clearTimeout(hoverTimer);
  sub.onkeydown=e=>{if(navKeys(sub,e))return;if(e.key==='ArrowLeft'||e.key==='Escape'){e.preventDefault();e.stopPropagation();const o=subOwner;closeSub();o?.focus();}};
  if(focus)sub.querySelector('.penny-menu-item')?.focus();
 }
 function open(){
  close();menu=document.createElement('div');menu.id='pennyMainMenu';menu.className='penny-main-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label',l10n("ui.2c57b1b303fb"));
  const head=document.createElement('div');head.className='penny-menu-heading';
  const logo=document.createElement('img');logo.src='./assets/penny-head.png';logo.alt='';logo.className='penny-menu-logo';
  const brand=document.createElement('strong');brand.textContent='Penny Chart';
  const version=document.createElement('small');version.textContent=document.querySelector('#aboutVersion')?.textContent||'';
  head.append(logo,brand,version);menu.append(head);
  fill(menu,'home');
  document.body.append(menu);anchor.setAttribute('aria-expanded','true');const r=anchor.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.left))+'px';menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-8,r.bottom+6))+'px';
  menu.querySelector('.penny-menu-item:not(:disabled)')?.focus();
  menu.onkeydown=e=>{if(navKeys(menu,e))return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}};
 }
 anchor.onclick=()=>{if(!menu&&anchor.classList.contains('update-pending')&&window.updateUI){window.updateUI.open();return;}menu?close(true):open();};anchor.oncontextmenu=e=>{if(!anchor.classList.contains('update-pending'))return;e.preventDefault();menu?close(true):open();};anchor.onkeydown=e=>{if(['Enter',' ','ArrowDown'].includes(e.key)){e.preventDefault();menu?close(true):open();}};
 document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target)&&!sub?.contains(e.target)&&!anchor.contains(e.target))close();},true);window.addEventListener('resize',()=>close());window.addEventListener('blur',()=>close());
 return {open,close};
}

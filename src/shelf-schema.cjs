const catalog=require('./shelf-catalog.json');
const sides=['left','top','right','head','bottom'];
const TICKER_IDS=['ES','NQ','RTY','YM','VIX','DXY','USDKRW','USDJPY','US2Y','US5Y','US10Y','US30Y','US10Y2Y','JP5Y','JP10Y','JP30Y','KR5Y','KR10Y','KR30Y','GOLD','SILVER','COPPER','OIL','BRENT','NATGAS','BTC','ETH'];
const SHELF_VERSION=22;
// Per-icon look: a colour, weight (stroke), size and optional highlighted background. Stored as plain ids, never CSS/SVG.
const PALETTE=['blue','red','green','yellow','orange','purple','cyan','pink','white'],WEIGHTS=['normal','bold'],SIZES=['s','m','l'];
const defaults={
 // 2.0.57: a fresh install shows every bar interval as its own button (1m ... month); "..." opens the custom-interval box.
 top:['screener','compass','heatmap','tradingAgents','separator','interval_1m','interval_3m','interval_5m','interval_15m','interval_30m','interval_1h','interval_4h','interval_1d','interval_1W','interval_1mo','intervalCustom','separator','candlesMenu','sessions','indicators','layoutMenu','fitView','screenshot','screenshotCopy','watermark','leverageLink','mobileSync','chartDisplay'],
 // The original TradingView-style drawing rail of the chart engine (one tool per group + helpers).
 left:['draw_cursor','draw_brush','draw_highlighter','magnet','draw_trend-line','draw_parallel-channel','draw_fib-retracement','draw_rectangle','draw_cyclic-lines','draw_xabcd-pattern','draw_dedekind-tessellation','draw_arrow-up','draw_long-position','draw_anchored-vwap','draw_price-range','draw_text','keepTool','drawingsLock','drawingsVisible','deleteSelected','insertImage','layerGroup','layerMerge','layerSplit','undo','redo'],
 right:['watchPanel','orderPanel','aiPanel','newsPanel','accountPanel'],
 // head = the top title row (tabs stay first, text cells yield space), bottom = the status bar.
 head:['textCell'],bottom:['textCellNews']};
// Main tools stand out by default.
const KEY_STYLES={'draw_trend-line':{color:'blue',weight:'bold'},'draw_horizontal-line':{color:'yellow',weight:'bold'},'draw_fib-retracement':{color:'orange',weight:'bold'},'draw_parallel-channel':{color:'cyan',weight:'bold'},draw_rectangle:{color:'green',weight:'bold'},draw_text:{color:'orange',weight:'bold'},indicators:{color:'purple',weight:'bold'},screenshot:{color:'cyan',weight:'bold'},screenshotCopy:{color:'cyan',weight:'bold'},deleteSelected:{color:'red'}};
// screener and compass show their name next to the icon by default
const LABELED=['screener','compass','heatmap'];
const keyStyle=action=>KEY_STYLES[action]?{...KEY_STYLES[action]}:undefined;
// Native tool IDs vary by upstream release; keep only registered tools.
// 4.1.0: a fresh toolbar starts with the 기능 폴더 holding the launchers; older saved bars get it once (v22 below).
const FOLDER_DEFAULT=['screener','compass','heatmap'],FOLDER_MAX=30,NOT_IN_FOLDER=['folder','separator','textCell','textCellNote','textCellNews'];
function addFolder(shelves){
 const inside=e=>FOLDER_DEFAULT.includes(e.action),at=shelves.top.findIndex(inside),keep=shelves.top.filter(e=>!inside(e));if(keep.length>=64)return shelves;
 const used=new Set(Object.values(shelves).flat().map(e=>e.uid));let uid='v22-folder',n=1;while(used.has(uid))uid='v22-folder-'+n++;
 keep.splice(at<0?0:at,0,{uid,action:'folder',icon:'auto',label:true,folder:{name:'',items:[...FOLDER_DEFAULT]}});shelves.top=keep;return shelves;
}
function defaultShelves(){return addFolder(baseShelves());}
function baseShelves(){return Object.fromEntries(sides.map(side=>[side,defaults[side].filter(action=>catalog.actions.includes(action)).map((action,i)=>{const e={uid:side+'-'+i,action,icon:'auto'},style=keyStyle(action);if(LABELED.includes(action))e.label=true;if(style)e.style=style;if(action==='textCell')e.cell={kind:'info',items:[],width:0};if(action==='textCellNews'){e.action='textCell';e.cell={kind:'news',scope:'mixed',width:0};}return e;})]));}
function validateStyle(s){
 if(s===undefined)return undefined;
 if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).some(k=>!['color','weight','size','emph'].includes(k)))throw Error('아이콘 모양 설정을 확인하세요.');
 const out={};
 if(s.color!==undefined){if(!PALETTE.includes(s.color))throw Error('아이콘 색상을 확인하세요.');out.color=s.color;}
 if(s.weight!==undefined){if(!WEIGHTS.includes(s.weight))throw Error('아이콘 굵기를 확인하세요.');if(s.weight!=='normal')out.weight=s.weight;}
 if(s.size!==undefined){if(!SIZES.includes(s.size))throw Error('아이콘 크기를 확인하세요.');if(s.size!=='m')out.size=s.size;}
 if(s.emph!==undefined){if(typeof s.emph!=='boolean')throw Error('아이콘 강조 설정을 확인하세요.');if(s.emph)out.emph=true;}
 return Object.keys(out).length?out:undefined;
}
// A toolbar holds each function once.
const CELL_SIDES=['head','bottom','top'];
const REPEAT_ACTIONS=['textCell','separator','folder']; // may appear several times in one toolbar // text cells only make sense on the wide bars
function dedupeShelves(value){if(!value||typeof value!=='object')return value;return Object.fromEntries(Object.entries(value).map(([side,list])=>{if(!Array.isArray(list))return [side,list];const seen=new Set();return [side,list.filter(e=>{if(e&&e.action==='textCell'&&(!CELL_SIDES.includes(side)||e.cell?.kind==='hint'))return false;if(!e||typeof e!=='object'||seen.has(e.action)&&!REPEAT_ACTIONS.includes(e.action))return !e||typeof e!=='object';seen.add(e.action);return true;})];}));}
// Text cell settings: market info (ids from the price feed) or a short note, plus an optional fixed width.
function validateCell(cell,action){
 if(action!=='textCell'){if(cell!==undefined)throw Error('글씨칸이 아닌 아이콘에는 글씨칸 설정을 쓸 수 없습니다.');return undefined;}
 if(cell===undefined)return {kind:'info',items:[],width:0};
 if(!cell||typeof cell!=='object'||Array.isArray(cell)||Object.keys(cell).some(k=>!['kind','items','text','width','scope'].includes(k)))throw Error('글씨칸 설정을 확인하세요.');
 if(!['info','text','news'].includes(cell.kind))throw Error('글씨칸 종류를 확인하세요.');
 const width=cell.width===undefined?0:cell.width;if(!Number.isInteger(width)||width<0||width>900||(width>0&&width<40))throw Error('글씨칸 너비는 0(자동) 또는 40~900 입니다.');
 if(cell.kind==='news'){const scope=cell.scope===undefined?'mixed':cell.scope;if(!['mixed','urgent','global','korea'].includes(scope))throw Error('뉴스 범위를 확인하세요.');return {kind:'news',scope,width};}
 if(cell.kind==='info'){const items=cell.items===undefined?[]:cell.items;if(!Array.isArray(items)||items.length>TICKER_IDS.length||new Set(items).size!==items.length||items.some(id=>!TICKER_IDS.includes(id)))throw Error('글씨칸 시세 항목을 확인하세요.');return {kind:'info',items,width};}
 const text=cell.text===undefined?'':cell.text;if(typeof text!=='string'||text.length>120||/[\u0000-\u001f]/.test(text))throw Error('글씨칸 글은 120자 이내여야 합니다.');return {kind:'text',text,width};
}
// 기능 폴더: a short name and the functions inside (ids only, each once).
function validateFolder(folder,action){
 if(action!=='folder'){if(folder!==undefined)throw Error('폴더가 아닌 아이콘에는 폴더 설정을 쓸 수 없습니다.');return undefined;}
 if(folder===undefined)return {name:'',items:[]};
 if(!folder||typeof folder!=='object'||Array.isArray(folder)||Object.keys(folder).some(k=>!['name','items'].includes(k)))throw Error('폴더 설정을 확인하세요.');
 const name=folder.name===undefined?'':folder.name,items=folder.items===undefined?[]:folder.items;
 if(typeof name!=='string'||name.length>20||/[\u0000-\u001f]/.test(name))throw Error('폴더 이름은 20자 이내여야 합니다.');
 if(!Array.isArray(items)||items.length>FOLDER_MAX||new Set(items).size!==items.length||items.some(id=>!catalog.actions.includes(id)||NOT_IN_FOLDER.includes(id)))throw Error('폴더에 넣은 기능을 확인하세요.');
 return {name,items:[...items]};
}
function validateShelves(value){if(!value||typeof value!=='object'||Object.keys(value).some(k=>!sides.includes(k)))throw Error('도구바 위치를 확인하세요.');const seen=new Set();return Object.fromEntries(sides.map(side=>{const entries=value[side],actionsHere=new Set();if(!Array.isArray(entries)||entries.length>64)throw Error('한 도구바에는 최대 64개를 넣을 수 있습니다.');if(side==='bottom'&&entries.filter(e=>e&&e.action==='textCell').length>MAX_BOTTOM_CELLS)throw Error('바텀에는 글씨칸을 최대 '+MAX_BOTTOM_CELLS+'개까지 넣을 수 있습니다.');return [side,entries.map(e=>{if(!e||typeof e.uid!=='string'||! /^[a-zA-Z0-9-]{1,80}$/.test(e.uid)||seen.has(e.uid)||!catalog.actions.includes(e.action)||!catalog.icons.includes(e.icon))throw Error('아이콘 설정을 확인하세요.');if(e.action==='textCell'&&!CELL_SIDES.includes(side))throw Error('글씨칸은 헤드(맨 위 줄)·바텀(맨 아래 줄)·상단 도구바에서만 쓸 수 있습니다.');if(actionsHere.has(e.action)&&!REPEAT_ACTIONS.includes(e.action))throw Error('같은 도구바에는 같은 기능을 한 번만 넣을 수 있습니다.');actionsHere.add(e.action);seen.add(e.uid);if(e.label!==undefined&&typeof e.label!=='boolean')throw Error('아이콘 글씨 표시 설정을 확인하세요.');const style=validateStyle(e.style),cell=validateCell(e.cell,e.action),folder=validateFolder(e.folder,e.action),out={uid:e.uid,action:e.action,icon:e.icon};if(e.label===true&&!['textCell','separator'].includes(e.action))out.label=true;if(style)out.style=style;if(cell)out.cell=cell;if(folder)out.folder=folder;return out;})];}));}
// Per-toolbar show/hide. Hidden toolbars keep their icons so turning them back on restores the layout.
function validateVisible(value){if(value===undefined)return {top:true,left:true,right:true};if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!sides.includes(k)||typeof value[k]!=='boolean'))throw Error('도구바 표시 설정을 확인하세요.');return Object.fromEntries(sides.map(side=>[side,value[side]!==false]));}
// Icon + text mode per toolbar (meant for the top bar; text is simply clipped on the narrow side bars).
function validateLabels(value){if(value===undefined)return {top:false,left:false,right:false};if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!sides.includes(k)||typeof value[k]!=='boolean'))throw Error('도구바 글씨 표시 설정을 확인하세요.');return Object.fromEntries(sides.map(side=>[side,value[side]===true]));}
const MAX_BOTTOM_CELLS=3; // bottom bar: connection info (left) and version (right) are fixed, 2-3 text cells in between
const OLD_LEFT=['draw_cursor','draw_trend-line','draw_horizontal-line','draw_rectangle','draw_text','undo'];
// icons of functions this version does not have come off a saved toolbar
const known=list=>Array.isArray(list)?list.filter(e=>REPEAT_ACTIONS.includes(e?.action)||catalog.actions.includes(e?.action)).map(e=>Array.isArray(e.folder?.items)?{...e,folder:{...e.folder,items:e.folder.items.filter(id=>catalog.actions.includes(id))}}:e):list;
function migrateChrome(saved={}){
 if(saved.shelves&&typeof saved.shelves==='object')saved={...saved,shelves:Object.fromEntries(Object.entries(saved.shelves).map(([side,list])=>[side,known(list)]))};
 let shelves;try{if(saved.shelves){const d=defaultShelves();shelves=validateShelves(dedupeShelves({head:d.head,bottom:d.bottom,...saved.shelves}));}}catch{}
 const fresh=!shelves;if(fresh){shelves=baseShelves();for(const action of saved.quickActions||[]){if(catalog.actions.includes(action)&&!shelves.top.some(e=>e.action===action))shelves.top.push({uid:'legacy-'+shelves.top.length,action,icon:'auto'});}if(saved.rightOff)shelves.right=[];}
 else if((saved.shelfVersion||1)<9){
  // v2: a left toolbar that still has the old 6-icon default gets the original drawing rail; main tools get their highlight once.
  if(shelves.left.map(e=>e.action).join()===OLD_LEFT.join())shelves.left=defaultShelves().left.map((e,i)=>({...e,uid:'l2-'+i}));
  for(const side of sides)shelves[side]=shelves[side].map(e=>e.style?e:keyStyle(e.action)?{...e,style:keyStyle(e.action)}:e);
  // v4: the old default bottom (market info + shortcut hint) becomes the single breaking-news line.
  {const kinds=shelves.bottom.filter(e=>e.action==='textCell').map(e=>e.cell?.kind).join();if(shelves.bottom.length===(kinds.split(',').length)&&(kinds==='info'||kinds==='info,hint'))shelves.bottom=[{uid:'bottom-news',action:'textCell',icon:'auto',cell:{kind:'news',scope:'mixed',width:0}}];}
 }
 // the 레인지·돌파 icon is no longer on the bar by default (and is taken off bars that had it); it can still be added from the icon list
 // 3.3.15: the 동기화 (link) icon is gone too: its switches live in the layout popup
 for(const side of ['top','left','right'])if(shelves[side])shelves[side]=shelves[side].filter(e=>e.action!=='rangeBreakout'&&e.action!=='linkMenu');
 // v10: add freehand tools and magnet to the left without resetting custom icons.
 if((saved.shelfVersion||1)<10){const allIds=new Set(Object.values(shelves).flat().map(e=>e.uid));let after='draw_cursor';for(const action of ['draw_brush','draw_highlighter','magnet']){if(shelves.left.some(e=>e.action===action)){after=action;continue;}if(shelves.left.length>=64)continue;let uid='v10-'+action.replaceAll('_','-'),n=1;while(allIds.has(uid))uid='v10-'+action.replaceAll('_','-')+'-'+n++;allIds.add(uid);const i=shelves.left.findIndex(e=>e.action===after);shelves.left.splice(i>=0?i+1:0,0,{uid,action,icon:'auto'});after=action;}}
 // v11: screener and 증시나침반 were fixed buttons left of the top bar; they become ordinary (movable, removable) icons at its start.
 if((saved.shelfVersion||1)<11){const missing=['screener','compass'].filter(a=>!Object.values(shelves).some(arr=>arr.some(e=>e.action===a)));if(missing.length&&shelves.top.length+missing.length<64){const add=missing.map(action=>({uid:'v11-'+action,action,icon:'auto',...(LABELED.includes(action)?{label:true}:{})}));if(shelves.top.length&&shelves.top[0].action!=='separator')add.push({uid:'v11-sep',action:'separator',icon:'auto'});shelves.top.unshift(...add);}}
 // v9: the Android 동기화 icon (QR pairing, key and settings sync) joins the top bar of existing profiles.
 if((saved.shelfVersion||1)<9&&!Object.values(shelves).some(arr=>arr.some(e=>e.action==='mobileSync'))){const i=shelves.top.findIndex(e=>e.action==='watermark');shelves.top.splice(i>=0?i+1:shelves.top.length,0,{uid:'v9-mobileSync',action:'mobileSync',icon:'auto'});}
 // v7: chart extras (symbol-name watermark, image insert, layer icons) join the default bars.
 if((saved.shelfVersion||1)<7){
  const put=(side,after,list)=>{for(const action of list){if(Object.values(shelves).some(arr=>arr.some(e=>e.action===action)))continue;const i=shelves[side].findIndex(e=>e.action===after);shelves[side].splice(i>=0?i+1:shelves[side].length,0,{uid:'v7-'+action,action,icon:'auto'});after=action;}};
  put('top','screenshotCopy',['watermark']);put('left','deleteSelected',['insertImage','layerGroup','layerMerge','layerSplit']);
 }
 // v6: the regular-hours-only switch (거래시간) is part of the default top bar again.
 if((saved.shelfVersion||1)<6&&!shelves.top.some(e=>e.action==='sessions')){const i=shelves.top.findIndex(e=>e.action==='candlesMenu');shelves.top.splice(i>=0?i+1:Math.min(2,shelves.top.length),0,{uid:'sessions-top',action:'sessions',icon:'auto',style:{color:'yellow',weight:'bold'}});}
 // v5: the image-save icon always has its clipboard-copy partner next to it.
 if((saved.shelfVersion||1)<5)for(const side of ['top','left','right']){const i=shelves[side].findIndex(e=>e.action==='screenshot');if(i>=0&&!shelves[side].some(e=>e.action==='screenshotCopy'))shelves[side].splice(i+1,0,{uid:'copy-'+side,action:'screenshotCopy',icon:'auto',style:{color:'cyan',weight:'bold'}});}
 // v16: 차트 표시 옵션 after phone/mobileSync on existing top shelves.
 // v17 (3.2.87): 히트맵 gets its own top-bar button once, right after 증시나침반, unless it is already somewhere
 // 3.3.16: AI 구간 분석 icon next to 차트 표시 옵션 for toolbars saved before it existed
 if((saved.shelfVersion||1)<19&&!Object.values(shelves).some(arr=>arr.some(e=>e.action==='aiRange'))&&shelves.top.length<64){const used=new Set(Object.values(shelves).flat().map(e=>e.uid));let uid='v19-aiRange',n=1;while(used.has(uid))uid='v19-aiRange-'+n++;const at=shelves.top.findIndex(e=>e.action==='chartDisplay');shelves.top.splice(at>=0?at+1:shelves.top.length,0,{uid,action:'aiRange',icon:'auto'});}
 if((saved.shelfVersion||1)<17&&!Object.values(shelves).some(arr=>arr.some(e=>e.action==='heatmap'))&&shelves.top.length<64){const used=new Set(Object.values(shelves).flat().map(e=>e.uid));let uid='v17-heatmap',n=1;while(used.has(uid))uid='v17-heatmap-'+n++;const at=shelves.top.findIndex(e=>e.action==='compass');shelves.top.splice(at>=0?at+1:0,0,{uid,action:'heatmap',icon:'auto',label:true});}
 if((saved.shelfVersion||1)<16&&!Object.values(shelves).some(arr=>arr.some(e=>e.action==='chartDisplay'))){
  const i=shelves.top.findIndex(e=>e.action==='mobileSync');
  shelves.top.splice(i>=0?i+1:shelves.top.length,0,{uid:'v16-chartDisplay',action:'chartDisplay',icon:'auto'});}
 // v13: remove retired experimental launchers even from current/future profiles and legacy quickActions.
 if((saved.shelfVersion||1)<15&&!Object.values(shelves).some(a=>a.some(e=>e.action==='leverageLink'))&&shelves.top.length<64){const used=new Set(Object.values(shelves).flat().map(e=>e.uid));let uid='v15-leverageLink',n=1;while(used.has(uid))uid='v15-leverageLink-'+n++;const at=shelves.top.findIndex(e=>e.action==='watermark');shelves.top.splice(at>=0?at+1:shelves.top.length,0,{uid,action:'leverageLink',icon:'auto'});}
 let shelfVisible,shelfLabels;try{shelfVisible=validateVisible(saved.shelfVisible);}catch{shelfVisible=validateVisible();}try{shelfLabels=validateLabels(saved.shelfLabels);}catch{shelfLabels=validateLabels();}
 // v20 (3.3.26): AI 구간 분석 moved into the AI tab head, so the toolbar icon added in v19 comes off (it can still be added back by hand)
 if((saved.shelfVersion||1)<20)for(const side of Object.keys(shelves))shelves[side]=shelves[side].filter(e=>e.action!=='aiRange');
 // v21: the TradingAgents launcher joins the top bar once; a user who removes it later keeps it removed
 if((saved.shelfVersion||1)<21&&!Object.values(shelves).some(arr=>arr.some(e=>e.action==='tradingAgents'))&&shelves.top.length<64){const used=new Set(Object.values(shelves).flat().map(e=>e.uid));let uid='v21-tradingAgents',n=1;while(used.has(uid))uid='v21-tradingAgents-'+n++;const at=shelves.top.findIndex(e=>e.action==='heatmap');shelves.top.splice(at>=0?at+1:shelves.top.length,0,{uid,action:'tradingAgents',icon:'auto'});}
 // v22 (4.1.0): the launchers move into one 기능 폴더 on the top bar, once; afterwards the user's own arrangement stays
 if(fresh||(saved.shelfVersion||1)<22)addFolder(shelves);
 // v5: "글씨 포함" is per icon (entry.label), no longer one switch for the whole bar. A bar that had the old switch on keeps its look.
 if(shelfLabels.top||shelfLabels.left||shelfLabels.right){for(const side of ['top','left','right'])if(shelfLabels[side])shelves[side]=shelves[side].map(e=>['textCell','separator'].includes(e.action)||/^(interval_(?!1mo)|range_)/.test(e.action)?e:{...e,label:true});shelfLabels=validateLabels();}
 return {leftTop:false,leftHidden:[],rightHidden:[],rightOff:false,...saved,leftClassic:saved.leftClassic!==false,shelfVersion:SHELF_VERSION,shelves,shelfVisible,shelfLabels};
}
module.exports={TICKER_IDS,validateCell,defaultShelves,baseShelves,FOLDER_DEFAULT,validateShelves,validateVisible,validateLabels,dedupeShelves,validateStyle,migrateChrome,PALETTE,SHELF_VERSION};


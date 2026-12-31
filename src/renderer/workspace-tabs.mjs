export const TAB_KEY='desktop.workspaces.v1';
export const MAX_TABS=12;
const modes=new Set(['sample','toss','kis','kiwoom','ls','kb','free','btc','crypto_upbit','crypto_binance']);
export function readTabs(storage,key=TAB_KEY){
 try{const data=JSON.parse(storage.getItem(key)||'null');if(data?.version!==1||!Array.isArray(data.tabs))return null;
 const ids=new Set(),tabs=data.tabs.filter(t=>t&&typeof t.id==='string'&&/^[a-z0-9-]{1,80}$/i.test(t.id)&&modes.has(t.mode)&&!ids.has(t.id)&&(ids.add(t.id),true)).slice(0,MAX_TABS).map(t=>({id:t.id,mode:t.mode,chartViews:Array.isArray(t.chartViews)?t.chartViews:[],priceViews:Array.isArray(t.priceViews)?t.priceViews:[],maximized:typeof t.maximized==='string'?t.maximized:null,title:String(t.title||'').slice(0,60),workspace:t.workspace&&typeof t.workspace==='object'?t.workspace:null}));
 return tabs.length?{version:1,tabs,view:data.view&&typeof data.view==='object'?data.view:undefined,active:tabs.some(t=>t.id===data.active)?data.active:tabs[0].id}:null;
 }catch{return null;}
}
export function singlePaneWorkspace(workspace){
 const pane=workspace.panes.find(p=>p.id===workspace.activePaneId)||workspace.panes[0];if(!pane)return null;
 const copy=JSON.parse(JSON.stringify(pane));copy.id='p0';delete copy.linkGroup;if(copy.chart){delete copy.chart.drawings;delete copy.chart.alerts;delete copy.chart.viewport;delete copy.chart.barSpacing;}
 return {layout:{rows:1,columns:1,preset:'1x1',slots:[{paneId:'p0',row:0,column:0,rowSpan:1,columnSpan:1}],rowWeights:[1],columnWeights:[1]},panes:[copy],activePaneId:'p0',sync:{crosshair:true,symbol:false,interval:false,viewport:false}};
}

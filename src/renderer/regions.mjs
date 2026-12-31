// Fixed UI vocabulary: every named screen region carries data-region="<id>" (see UI_TERMS_KO.md).
// Parts drawn inside the chart canvas (info line, legend, price/volume/indicator panes, scales) have no DOM node.
export const REGIONS=[
 ['#workspaceHeader','window-header'],['#workspaceTabs','workspace-tabs'],['#topMarketTicker','market-header'],
 ['#shelf-top','top-shelf'],['#shelf-head','head-shelf'],['#shelf-bottom','bottom-shelf'],['#shelf-left','left-shelf'],['#shelf-right','right-shelf'],['.shelf-edit','shelf-edit'],
 ['#terminal','chart-grid'],['.oac-bottombar','range-bar'],
 ['#deskPanel','side-panel'],['#deskPanel .desk-tabs','side-tabs'],['#watchColorTags','flag-filter'],['#watchColumns','symbol-list-header'],['#watchRows','symbol-list'],['#symbolDetails','symbol-detail'],
 ['#terminalStatus','status-bar']
];
export function tagRegions(root=document){
 for(const [selector,id]of REGIONS)for(const el of root.querySelectorAll(selector))if(el.dataset.region!==id)el.dataset.region=id;
 root.querySelectorAll('#terminal .oac-grid__cell').forEach((cell,i)=>{const id='chart-pane-'+(i+1);if(cell.dataset.region!==id)cell.dataset.region=id;});
}
export function initRegions(){
 let queued=false;const run=()=>{queued=false;tagRegions();};
 const queue=()=>{if(!queued&&!document.hidden){queued=true;setTimeout(run,250);}};
 new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});
 run();return {tagRegions};
}

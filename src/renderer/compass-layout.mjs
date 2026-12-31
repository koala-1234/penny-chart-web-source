export function stripCompass(state,fallback='chart:p0'){
 const copy=breadthIntoCompass(structuredClone(state)),clean=n=>{if(!n)return null;if(n.tabs){n.tabs=n.tabs.filter(k=>k!=='campus');if(!n.tabs.length)return null;if(!n.tabs.includes(n.active))n.active=n.tabs[0];return n;}n.a=clean(n.a);n.b=clean(n.b);return !n.a?n.b:!n.b?n.a:n;};copy.tree=clean(copy.tree)||{id:'compass-migration',tabs:[fallback],active:fallback};copy.floating=(copy.floating||[]).filter(f=>f.key!=='campus');for(const side of Object.values(copy.sides||{})){side.group.tabs=(side.group.tabs||[]).filter(k=>k!=='campus');if(!side.group.tabs.includes(side.group.active))side.group.active=side.group.tabs[0];if(!side.group.tabs.length)side.visible=false;}return copy;
}
// 4.2.0 (user): the market breadth tab is part of the Market Compass tab. A saved layout keeps its place: the first breadth tab
// becomes the compass tab, or just goes when the compass tab is already open somewhere.
function breadthIntoCompass(state){
 const groups=[],walk=n=>{if(!n)return;if(n.tabs)groups.push(n);else{walk(n.a);walk(n.b);}};walk(state.tree);for(const side of Object.values(state.sides||{}))if(side?.group)groups.push(side.group);
 const floats=state.floating||[];let open=groups.some(g=>g.tabs?.includes('compass'))||floats.some(f=>f?.key==='compass');
 for(const g of groups){if(!g.tabs?.includes('breadth'))continue;const was=g.active==='breadth';if(!open){g.tabs=g.tabs.map(k=>k==='breadth'?'compass':k);open=true;if(was)g.active='compass';}else{g.tabs=g.tabs.filter(k=>k!=='breadth');if(was)g.active=g.tabs.includes('compass')?'compass':g.tabs[0];}}
 state.floating=floats.flatMap(f=>{if(f?.key!=='breadth')return [f];if(open)return [];open=true;return [{...f,key:'compass'}];});return state;
}
export function breadthPrefsPatch(prefs){
 const patch={};for(const k of ['panels','panelOrder','panelAddable']){const a=prefs?.[k];if(!Array.isArray(a)||!a.includes('breadth'))continue;patch[k]=a.includes('compass')?a.filter(x=>x!=='breadth'):a.map(x=>x==='breadth'?'compass':x);}
 return Object.keys(patch).length?patch:null;
}

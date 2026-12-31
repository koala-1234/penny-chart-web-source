// Workspace pane IDs are allocated by the grid and can differ between symbol tabs.
// Rebind saved chart slots to live panes; preserve valid IDs before assigning stale slots.
export function reconcileDockCharts(state,liveKeys){
 const next=structuredClone(state),live=new Set(liveKeys),saved=[];
 const visit=n=>{if(!n)return;if(n.tabs){for(const key of n.tabs)if(typeof key==='string'&&key.startsWith('chart:'))saved.push(key);}else{visit(n.a);visit(n.b);}};
 visit(next.tree);for(const side of Object.values(next.sides||{}))visit(side.group);
 for(const f of next.floating||[])if(f.key?.startsWith('chart:'))saved.push(f.key);
 const reserved=new Set(saved.filter(k=>live.has(k))),available=liveKeys.filter(k=>!reserved.has(k)),map=new Map();
 for(const key of saved)if(!map.has(key))map.set(key,live.has(key)?key:available.shift());
 const used=new Set(),rebind=n=>{if(!n)return null;if(n.tabs){const active=map.has(n.active)?map.get(n.active):n.active;
  const tabs=n.tabs.map(k=>map.has(k)?map.get(k):k).filter(k=>k&&!used.has(k)&&(used.add(k),true));
  return {...n,tabs,active:tabs.includes(active)?active:tabs[0]};}
  const a=rebind(n.a),b=rebind(n.b);return a?.tabs?.length===0?b:b?.tabs?.length===0?a:{...n,a,b};};
 next.tree=rebind(next.tree);for(const side of Object.values(next.sides||{}))side.group=rebind(side.group);
 next.floating=(next.floating||[]).map(f=>({...f,key:map.has(f.key)?map.get(f.key):f.key})).filter(f=>f.key&&!used.has(f.key)&&(used.add(f.key),true));
 return next;
}

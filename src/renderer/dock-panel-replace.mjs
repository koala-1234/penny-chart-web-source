import {t as l10n} from "./i18n.mjs";
import {leaves} from './dock-model.mjs';
// Replace the active tab; exchange visible panels where their host permits it.
// Hidden panels remain available through the panel menu and keep their state.
export function replaceDockPanel(input,targetId,key){
 const state=structuredClone(input),sides=Object.values(state.sides||{}),groups=[...leaves(state.tree),...sides.map(s=>s.group)],target=groups.find(g=>g.id===targetId);
 if(!target||!target.tabs.includes(target.active)||typeof key!=='string')throw Error(l10n("ui.ad4f563de550"));
 const targetSide=sides.find(s=>s.group===target);if(targetSide&&key.startsWith('chart:'))throw Error(l10n("ui.02ef535de09c"));
 if(target.tabs.includes(key)){target.active=key;return state;}
 const previous=target.active,source=groups.find(g=>g.tabs.includes(key)),sourceSide=sides.find(s=>s.group===source),floating=(state.floating||[]).find(f=>f.key===key);
 target.tabs[target.tabs.indexOf(previous)]=key;target.active=key;
 if(source){if(sourceSide&&previous.startsWith('chart:')){source.tabs=source.tabs.filter(k=>k!==key);if(source.active===key)source.active=source.tabs[0];if(!source.tabs.length)sourceSide.visible=false;}else{source.tabs[source.tabs.indexOf(key)]=previous;if(source.active===key)source.active=previous;}}
 else if(floating)floating.key=previous;
 if(targetSide){targetSide.visible=true;targetSide.collapsed=false;}
 return state;
}

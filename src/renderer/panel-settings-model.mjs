// Stable panel IDs shared by settings and add menus.
export function panelCatalog(state,names){return {...names,...Object.fromEntries((state?.customTabs||[]).map(tab=>[tab.id,tab.title]))};}
export function panelAddable(state,id){return !Array.isArray(state?.panelAddable)||state.panelAddable.includes(id);}
export function panelVisibility(state,id){return state?.panels?.includes(id)?'visible':panelAddable(state,id)?'available':'hidden';}
export function setPanelVisibility(state,id,visibility,allIds){
 if(!allIds.includes(id)||!['visible','available','hidden'].includes(visibility))throw Error('Invalid panel visibility');
 const shown=new Set(state.panels||[]),addable=new Set(state.panelAddable||allIds);
 if(visibility==='visible'){shown.add(id);addable.add(id);}else{shown.delete(id);if(visibility==='available')addable.add(id);else addable.delete(id);}
 return {panels:[...shown],panelAddable:[...addable],panelOrder:[...new Set([...(state.panelOrder||[]),...allIds])]};
}

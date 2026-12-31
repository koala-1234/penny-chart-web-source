import {t as l10n} from "./i18n.mjs";
import {actionIcon} from './shelf-model.mjs';
export const MAGNET_MODES=['off','weak','strong'];
export const MAGNET_LABELS={off:l10n("ui.66770937be75"),weak:l10n("ui.68033a0e6bed"),strong:l10n("ui.60b8c9161680")};
export const magnetMode=widget=>widget?.draw?.magnetMode?.()||'off';
export function setMagnetMode(widget,mode){
 if(!MAGNET_MODES.includes(mode))throw Error(l10n("ui.fc61e2222515"));
 if(!widget?.draw)return false;
 // Native rail owns the persisted setting as well as the draw engine option.
 // Setting only draw.setOptions would be lost on the next workspace restore.
 if(widget._rail?.setMagnetMode)widget._rail.setMagnetMode(mode);
 else widget.draw.setOptions({magnet:mode});
 refreshDrawingTools(widget);window.desktopUI?.save?.();window.chromeUI?.apply?.();
 const status=document.querySelector('#status');if(status)status.textContent=mode==='off'?l10n("ui.267fe1965667"):mode==='weak'?l10n("ui.6f4d79eb36d3"):l10n("ui.81c7b1a3faf3");
 return mode;
}
export const cycleMagnetMode=widget=>setMagnetMode(widget,MAGNET_MODES[(MAGNET_MODES.indexOf(magnetMode(widget))+1)%MAGNET_MODES.length]);
// One shape per pick: after a drawing is finished the chart goes back to the cursor (select) tool, so the next click selects
// instead of starting another shape. Saved workspaces still hold stay:true from the old continuous default, so it is turned off
// on restore too; the rail's own stay button can still switch continuous drawing on for the session.
export function keepDrawingTool(widget){
 if(!widget?.draw)return;
 const rail=widget._rail;
 if(rail&&!rail._pennySingleDrawing){
  const restore=rail.restorePrefs.bind(rail);
  rail.restorePrefs=prefs=>restore({...prefs,stay:false});
  rail._pennySingleDrawing=true;
 }
 if(rail?.setStayMode)rail.setStayMode(false);
 else widget.draw.setOptions({stayInDrawingMode:false});
}
export function refreshDrawingTools(widget){
 const rail=widget?.root?.querySelector('.oac-rail');if(!rail)return;
 const mode=magnetMode(widget),magnet=rail.querySelector('.oac-rail__btn--magnet');
 if(magnet){magnet.dataset.magnetMode=mode;magnet.setAttribute('aria-pressed',String(mode!=='off'));magnet.title=l10n("menus.7213110a92f0")+MAGNET_LABELS[mode]+l10n("menus.2c3aea3ef8d5");magnet.setAttribute('aria-label',l10n("menus.7213110a92f0")+MAGNET_LABELS[mode]);}
 for(const button of rail.querySelectorAll('[data-quick-drawing]')){const selected=widget.draw.activeTool()===button.dataset.quickDrawing;button.classList.toggle('is-active',selected);button.setAttribute('aria-pressed',String(selected));}
}
export function attachDrawingTools(widget){
 keepDrawingTool(widget);
 const rail=widget?.root?.querySelector('.oac-rail');if(!rail)return;
 if(!rail.querySelector('.drawing-quick-tools')){
  const group=rail.ownerDocument.createElement('div');group.className='drawing-quick-tools';group.setAttribute('role','group');group.setAttribute('aria-label',l10n("menus.8173a6adba6f"));
  for(const [id,label]of [['brush',l10n("menus.932eed7efb95")],['highlighter',l10n("ui.88288134cf77")]]){const b=rail.ownerDocument.createElement('button');b.type='button';b.className='oac-rail__btn drawing-quick-tool';b.dataset.quickDrawing=id;b.title=label+l10n("menus.dc409e2c4db9");b.setAttribute('aria-label',label);b.innerHTML=actionIcon('draw_'+id);b.onclick=()=>{widget.draw.setTool(id);refreshDrawingTools(widget);window.chromeUI?.apply?.();};group.append(b);}
  // Keep the engine's cursor/group/helper rail intact. These two direct tools
  // work in its classic rail; the configurable shelf receives the same tools.
  const cursor=rail.querySelector('button[data-tools=""]');if(cursor)cursor.after(group);else rail.prepend(group);
 }
 refreshDrawingTools(widget);
}

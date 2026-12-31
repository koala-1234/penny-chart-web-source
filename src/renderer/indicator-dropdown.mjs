let owner=null,picker=null;
const closeButton=node=>node?.querySelector('.oac-dialog__close,.oac-dialog__head button');
export function closeIndicatorDropdown(){if(picker?.isConnected)closeButton(picker)?.click();owner?.setAttribute('aria-expanded','false');picker=null;owner=null;}
export function openIndicatorDropdown(widget,anchor){if(picker?.isConnected&&owner===anchor){closeIndicatorDropdown();return;}closeIndicatorDropdown();owner=anchor;owner?.setAttribute('aria-expanded','true');widget?.openIndicatorPicker();}
export function indicatorDropdownBounds({width,height,anchor}){
 const margin=Math.min(8,width/4,height/4),gap=5,w=Math.min(540,Math.max(0,width-2*margin));
 const below=Math.max(0,height-margin-anchor.bottom-gap),above=Math.max(0,anchor.top-margin-gap),up=below<200&&above>below;
 const h=Math.min(650,Math.max(0,Math.min(height-2*margin,up?above:below)));
 const top=Math.max(margin,Math.min(height-h-margin,up?anchor.top-gap-h:anchor.bottom+gap));
 return {left:Math.max(margin,Math.min(width-w-margin,anchor.left)),top,width:w,height:h};
}
export function anchorIndicatorDropdown(node){
 if(!node||node.dataset.indicatorDropdown)return;
 picker=node;owner=owner?.isConnected?owner:document.querySelector('[data-shelf-action="indicators"]')||document.querySelector('#commandRow');
 node.dataset.indicatorDropdown='true';node.classList.add('indicator-dropdown');
 if(!document.getElementById('indicator-dropdown-style')){const s=document.createElement('style');s.id='indicator-dropdown-style';s.textContent=`.oac-dialog.indicator-dropdown{position:fixed!important;inset:auto!important;transform:none!important;translate:none!important;margin:0!important;min-width:0!important;max-width:calc(100vw - 16px)!important;border-radius:8px!important;z-index:16000!important;box-shadow:0 12px 32px #0009;display:flex!important;flex-direction:column!important}.indicator-dropdown .oac-dialog__head{display:none!important}.indicator-dropdown .oac-dialog__body{padding-top:10px!important;overflow:hidden!important;min-height:0!important;flex:1!important;display:flex!important;flex-direction:column!important}.indicator-dropdown .oac-pick__find{width:100%;box-sizing:border-box;flex-shrink:0}.indicator-dropdown .org-host{min-height:0!important;flex:1!important;overflow:auto!important}.indicator-dropdown .org-row{padding-top:5px;padding-bottom:5px}.indicator-dropdown .org-row .name{white-space:normal;overflow-wrap:anywhere;line-height:1.4}.indicator-dropdown .oac-dialog__foot{padding:6px 12px!important;flex-shrink:0!important}`;document.head.append(s);}
 let disposed=false;
 const set=(key,value)=>{if(node.style.getPropertyValue(key)!==value||node.style.getPropertyPriority(key)!=='important')node.style.setProperty(key,value,'important');};
 const place=()=>{
  if(disposed||!node.isConnected)return;
  const a=owner?.getClientRects().length?owner.getBoundingClientRect():{left:10,top:70,bottom:90};
  const b=indicatorDropdownBounds({width:innerWidth,height:innerHeight,anchor:a});
  // The engine writes inline centering transforms after opening. Override them at the same priority.
  for(const [key,value]of Object.entries({position:'fixed',transform:'none',translate:'none',animation:'none',margin:'0px','min-height':'0px','min-width':'0px',right:'auto',bottom:'auto',left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px','max-height':b.height+'px'}))set(key,value);
 };
 const outside=e=>{if(!node.isConnected){cleanup();return;}if(!node.contains(e.target)&&!owner?.contains(e.target)&&!e.target.closest('.org-pop'))closeIndicatorDropdown();};
 const scroll=e=>{if(!node.contains(e.target))place();};
 const cleanup=()=>{if(disposed)return;disposed=true;document.removeEventListener('pointerdown',outside,true);document.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',place);window.visualViewport?.removeEventListener('resize',place);observer.disconnect();size.disconnect();if(picker===node){owner?.setAttribute('aria-expanded','false');picker=null;owner=null;}};
 const observer=new MutationObserver(records=>{if(!node.isConnected){cleanup();return;}if(records.some(r=>r.target===node&&r.type==='attributes'))place();});
 observer.observe(document.body,{childList:true,subtree:true});observer.observe(node,{attributes:true,attributeFilter:['style']});
 const size=new ResizeObserver(place);size.observe(node);if(owner)size.observe(owner);
 document.addEventListener('pointerdown',outside,true);document.addEventListener('scroll',scroll,true);window.addEventListener('resize',place);window.visualViewport?.addEventListener('resize',place);place();
}

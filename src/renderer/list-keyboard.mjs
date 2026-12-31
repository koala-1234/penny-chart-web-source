// UI lists own plain navigation keys before the chart's document keymap sees
// them. Ctrl/Alt/Meta shortcuts and keys on the chart keep their existing path.
const scopes=new WeakMap(),navigation=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown']);
const editable=target=>!!target?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]');
function focusables(root){return [...root.querySelectorAll('input,textarea,select,button,a[href],[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&!n.closest('[hidden],[aria-hidden="true"]')&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0);}
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
 const root=e.target?.closest?.('[data-list-keyboard]'),scope=root&&scopes.get(root);
 if(!scope)return;
 if(e.key==='Tab'){
  if(scope.trapTab){const items=focusables(root),i=items.indexOf(root.ownerDocument.activeElement);if(items.length){e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus();}}
  e.stopImmediatePropagation();return;
 }
 if(!navigation.has(e.key)&&e.key!=='Enter')return;
 // Keep text editing and native select behavior without letting chart keys run.
 if(editable(e.target)){if(navigation.has(e.key))e.stopImmediatePropagation();return;}
 if(scope.navigate(e)===true)e.preventDefault();
 e.stopImmediatePropagation();
},true);
export function listKeyboard(root,navigate,{trapTab=false}={}){root.dataset.listKeyboard='true';scopes.set(root,{navigate,trapTab});return ()=>{scopes.delete(root);delete root.dataset.listKeyboard;};}
export function listIndex(key,index,length){if(!length)return -1;if(key==='Home')return 0;if(key==='End')return length-1;const delta={ArrowUp:-1,ArrowDown:1,PageUp:-10,PageDown:10}[key];if(delta===undefined)return null;if(index<0)return delta<0?length-1:0;return Math.max(0,Math.min(length-1,index+delta));}

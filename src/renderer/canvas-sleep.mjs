// Preserve the canvas's logical dimensions while its actual bitmap is 1x1.
// A resize/DPI change while hidden updates the desired size without reallocating.
// CSS size, chart model, scale and geometry remain owned by the chart engine.
const managers=new Set(),dimensions=Object.fromEntries(['width','height'].map(k=>[k,Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,k)]));
window.canvasMemory={diagnostics:()=>{let surfaces=0,logicalBytes=0,actualBytes=0;for(const m of managers)for(const [c,s]of m.saved){surfaces++;logicalBytes+=s.width*s.height*4;actualBytes+=dimensions.width.get.call(c)*dimensions.height.get.call(c)*4;}return {surfaces,logicalBytes,actualBytes};}};
export function attachCanvasSleep(widget){
 const saved=new Map();let destroyed=false;
 function hold(c){if(saved.has(c))return;const state={width:c.width,height:c.height,own:Object.fromEntries(['width','height'].map(k=>[k,Object.getOwnPropertyDescriptor(c,k)]))};saved.set(c,state);
  for(const key of ['width','height'])Object.defineProperty(c,key,{configurable:true,get:()=>state[key],set:value=>{state[key]=Number(value)>>>0;}});
  dimensions.width.set.call(c,1);dimensions.height.set.call(c,1);
 }
 function restore(reallocate=true){for(const [c,s]of saved){for(const key of ['width','height']){delete c[key];if(s.own[key])Object.defineProperty(c,key,s.own[key]);if(reallocate)dimensions[key].set.call(c,s[key]);}}saved.clear();}
 function sync(){if(destroyed)return;if(window.backgroundRendering?.sleeping&&(window.lockMinimized||window.appPreferences?.backgroundReleaseGpu!==false)){for(const c of widget.root.querySelectorAll('canvas'))hold(c);}else if(saved.size){restore();document.dispatchEvent(new CustomEvent('penny:canvas-restored',{detail:widget}));if(!widget.chart.isDestroyed)widget.chart.invalidate(mask=>mask.invalidateGlobal(3));}}
 const observer=new MutationObserver(sync);observer.observe(widget.root,{childList:true,subtree:true});const stop=window.backgroundRendering.onChange(sync);document.addEventListener('background-render-policy',sync);const manager={saved};managers.add(manager);
 widget.chart.on('destroy',()=>{destroyed=true;observer.disconnect();stop();document.removeEventListener('background-render-policy',sync);restore(false);managers.delete(manager);});sync();
}

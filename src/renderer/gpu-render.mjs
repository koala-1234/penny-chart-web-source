// Keep the data model alive while releasing the window's owned GL context.
// This uses the public backend port; chart handles and alert controllers survive.
import {GlDevice,createWebGL2Backend} from './vendor/openalgo-charts.webgl.mjs';
import {Canvas2dBackend,registerRenderBackend,getChartType} from './vendor/openalgo-charts.mjs';
import {viewportDisplayBar} from './wick-display.mjs';
const WICK_TYPES=['candlestick','hollow-candle','volume-candle','bar','high-low','hlc-area'];
const backends=new Set();let device=null,wrapped=null,released=false,releases=0,restores=0;
const shouldRelease=()=>window.backgroundRendering?.sleeping&&(window.lockMinimized||window.appPreferences?.backgroundReleaseGpu!==false);
function newBackend(){device??=new GlDevice();return createWebGL2Backend(device)||new Canvas2dBackend();}
function sync(){
 const next=!!shouldRelease();if(next===released)return;released=next;
 if(released){for(const b of backends)b.release();const gl=device?.gl;if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();device=null;releases++;}
 else{for(const b of backends)b.restore();restores++;}
}
export function installGpuRenderer(){
 document.addEventListener('background-render-policy',sync);
 window.gpuRendering={sync,diagnostics:()=>({released,releases,restores,backends:backends.size,liveBackends:[...backends].filter(b=>b.active).length,contextAvailable:!!device?.gl&&!device.lost})};
 registerRenderBackend('webgl2',()=>{
  wrapped??=new Set(WICK_TYPES.map(t=>getChartType(t)));
  let delegate=null,canvas=null,ctx=null,size=null,destroyed=false;
  function restore(){if(destroyed||delegate||!canvas||shouldRelease())return;delegate=newBackend();delegate.mount(canvas,ctx);if(size)delegate.resize(...size);}
  function release(){delegate?.destroy();delegate=null;}
  const b={get kind(){return delegate?.kind||'webgl2';},get device(){return delegate?.device;},get active(){return !!delegate;},release,restore,
   mount(c,x){canvas=c;ctx=x||c.getContext('2d');restore();},resize(...s){size=s;delegate?.resize(...s);},
   beginFrame(clear){restore();delegate?.beginFrame(clear);},
   drawSeries(type,items,toY,spacing,dpr,style,rc){delegate?.drawSeries(type,wrapped.has(type)?items.map(item=>{const bar=viewportDisplayBar(item.bar,style);return bar===item.bar?item:{...item,bar};}):items,toY,spacing,dpr,style,rc);},
   endFrame(){delegate?.endFrame();},overlay2d(){return ctx;},destroy(){if(destroyed)return;destroyed=true;release();backends.delete(b);canvas=null;ctx=null;size=null;if(!backends.size){const gl=device?.gl;if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();device=null;}}
  };
  backends.add(b);return b;
 });
}

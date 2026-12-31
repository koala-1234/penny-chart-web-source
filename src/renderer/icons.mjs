// One icon family for every small button: the app's own line icons first, the chart engine's icons as fallback.
import {chromeIconSvg} from './vendor/openalgo-charts.draw.mjs';
import {ICON_PATHS,svgPath} from './shelf-model.mjs';
export function iconHtml(name){
 if(ICON_PATHS[name])return svgPath(ICON_PATHS[name]);
 try{return chromeIconSvg(name)||'';}catch{return '';}
}
// <button data-icon="trash" title="..."> becomes an icon button; the title doubles as the accessible name.
export function iconize(root=document){
 for(const b of root.querySelectorAll('[data-icon]')){
  const html=iconHtml(b.dataset.icon);if(!html)continue;
  b.innerHTML=html;b.classList.add('icon-btn');if(!b.getAttribute('aria-label'))b.setAttribute('aria-label',b.title||b.dataset.icon);
 }
}

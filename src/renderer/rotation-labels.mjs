import {t as l10n} from "./i18n.mjs";
export const SECTOR_EN={XLK:'Technology',XLF:'Financials',XLE:'Energy',XLV:'Health Care',XLI:'Industrials',XLY:'Consumer Discretionary',XLP:'Consumer Staples',XLU:'Utilities',XLB:'Materials',XLRE:'Real Estate',XLC:'Communication Services'};
export const QUADRANT_EN={주도:'Leading',둔화:'Weakening',소외:'Lagging',개선:'Improving'};
export const bilingualQuadrant=q=>QUADRANT_EN[q]?QUADRANT_EN[q]+' · '+q:q;
// Separate side rails reserve room for every two-line callout, even when endpoints coincide.
export function placeSectorLabels(items,{width,top,bottom,labelWidth=178,height=40,gap=8}={}){
 const sorted=[...items].sort((a,b)=>a.x-b.x||a.key.localeCompare(b.key)),split=Math.ceil(sorted.length/2),out=[];
 for(const [side,group]of [['left',sorted.slice(0,split)],['right',sorted.slice(split)]]){const rows=group.sort((a,b)=>a.y-b.y||a.key.localeCompare(b.key));if(rows.length*height+Math.max(0,rows.length-1)*gap>bottom-top)throw Error(l10n("ui.e3d4b8930356"));let previous=top-gap;const placed=rows.map(p=>{const y=Math.max(previous+gap,Math.min(bottom-height,Math.max(top,p.y-height/2)));previous=y+height;return {...p,side,x:side==='left'?10:width-labelWidth-10,y,width:labelWidth,height};});let edge=bottom;for(let i=placed.length-1;i>=0;i--){placed[i].y=Math.min(placed[i].y,edge-height);edge=placed[i].y-gap;}out.push(...placed);}
 return out;
}

// How the AI's drawings are put on the chart (bubble colour, dot size, where bubbles may sit, layers). The algorithm itself is shown in
// Options > AI 프리셋 > "AI 그림 출력 방식"; these numbers are what you can change. Stored in localStorage, never executed as code.
const KEY='desk.aiOutput.v1';
export const DEFAULT_AI_OUTPUT={
 bubbleTint:.16,            // 0 = neutral dark, up to .6 = more of the AI's colour in the bubble
 bubbleText:'#f3f3f3',      // text colour inside bubbles
 dotRadius:3,               // size (px) of the dot that marks the exact spot
 gapX:12,gapY:16,           // minimum empty space (px) kept between two bubbles
 avoidCandles:true,         // keep bubbles off the candles where possible
 radii:[46,80,114,148,182,216,250,290,340],   // distances (px) from the spot that are tried, nearest first
 directions:[[0,1],[1.5,1],[-1.5,1],[2.6,1],[-2.6,1],[0,2],[1.2,2],[-1.2,2],[3.4,0],[-3.4,0],[0,-1],[1.5,-1],[-1.5,-1]], // [x, y] multipliers of the distance; y: +1 = away from the candle, -1 = toward it
 autoLayer:true,            // bundle one request's drawings into one layer
 layerWindow:90             // seconds: drawings closer together than this share a layer when no AI run id is known
};
const num=(v,lo,hi,d)=>{const n=Number(v);return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):d;};
export function sanitizeAiOutput(c){
 const d=DEFAULT_AI_OUTPUT,o={...d,radii:[...d.radii],directions:d.directions.map(p=>[...p])};if(!c||typeof c!=='object')return o;
 o.bubbleTint=num(c.bubbleTint,0,.6,d.bubbleTint);o.dotRadius=num(c.dotRadius,1,8,d.dotRadius);o.gapX=Math.round(num(c.gapX,0,60,d.gapX));o.gapY=Math.round(num(c.gapY,0,60,d.gapY));o.layerWindow=Math.round(num(c.layerWindow,10,900,d.layerWindow));
 if(typeof c.bubbleText==='string'&&/^#[0-9a-f]{6}$/i.test(c.bubbleText))o.bubbleText=c.bubbleText;
 if(typeof c.avoidCandles==='boolean')o.avoidCandles=c.avoidCandles;if(typeof c.autoLayer==='boolean')o.autoLayer=c.autoLayer;
 if(Array.isArray(c.radii)&&c.radii.length>=3&&c.radii.length<=14&&c.radii.every(r=>Number.isFinite(+r)&&r>=20&&r<=600))o.radii=c.radii.map(Number).sort((a,b)=>a-b);
 if(Array.isArray(c.directions)&&c.directions.length>=4&&c.directions.length<=24&&c.directions.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(+v)&&Math.abs(v)<=4)))o.directions=c.directions.map(p=>[+p[0],+p[1]]);
 return o;
}
export const loadAiOutput=()=>{try{return sanitizeAiOutput(JSON.parse(localStorage.getItem(KEY)||'null'));}catch{return sanitizeAiOutput(null);}};
export const saveAiOutput=c=>{const s=sanitizeAiOutput(c);try{localStorage.setItem(KEY,JSON.stringify(s));}catch{}return s;};

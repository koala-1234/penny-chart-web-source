// 3.2.100: the light ("일반") style is derived from the dark stylesheets instead of being written twice.
// lightCss(text) returns a stylesheet that holds only the colour declarations of `text`, mapped to an ivory palette:
//   neutral greys   -> lightness mirrored on a curve, tinted warm (ivory paper, warm-grey ink)
//   coloured accents -> same hue; darkened where they are text or lines, turned into a pale tint where they were a dark fill
// Used at build time (tools/build-light-css.mjs writes renderer/light/<name>.css) and at run time for <style> blocks that
// modules add themselves (i18n.mjs). The light sheet is loaded right after its dark source, so equal selectors simply win.

// ---- palette
const PAPER_HUE=42;
// dark lightness -> light lightness for neutral colours (0 = black, 1 = white)
const CURVE=[[0,.975],[.05,.965],[.08,.955],[.12,.94],[.16,.92],[.20,.895],[.30,.80],[.45,.62],[.60,.44],[.75,.30],[.90,.16],[1,.09]];
const curve=l=>{for(let i=1;i<CURVE.length;i++){const [a,x]=CURVE[i-1],[b,y]=CURVE[i];if(l<=b)return x+(y-x)*(l-a)/(b-a||1);}return CURVE.at(-1)[1];};
const paperSaturation=l=>l>=.9?.5:l>=.8?.3+(l-.8)*2:l>=.6?.14+(l-.6)*.8:l>=.45?.10+(l-.45)*.27:.10;

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
function toHsl(r,g,b){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2,d=max-min;if(!d)return [0,0,l];const s=d/(1-Math.abs(2*l-1));let h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360;return [h,s,l];}
function toRgb(h,s,l){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return [r,g,b].map(v=>Math.round(clamp(v+m)*255));}
const hex2=n=>n.toString(16).padStart(2,'0');
const NAMED={white:[255,255,255,1],black:[0,0,0,1]};
/** Parses one colour token; null when it is not a colour this module maps. */
export function parseColor(token){
 const t=token.trim().toLowerCase();
 if(NAMED[t])return [...NAMED[t]];
 let m=/^#([0-9a-f]{3,8})$/.exec(t);
 if(m){const h=m[1];if(h.length===3||h.length===4){const v=[...h].map(c=>parseInt(c+c,16));return [v[0],v[1],v[2],h.length===4?v[3]/255:1];}if(h.length===6||h.length===8)return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),h.length===8?parseInt(h.slice(6,8),16)/255:1];return null;}
 m=/^rgba?\(([^)]*)\)$/.exec(t);
 if(m){const p=m[1].split(/[\s,\/]+/).filter(Boolean);if(p.length<3||p.some(x=>/[a-z(]/.test(x.replace(/%$/,''))))return null;const n=p.map((x,i)=>x.endsWith('%')?parseFloat(x)/100*(i<3?255:1):parseFloat(x));if(n.slice(0,3).some(v=>!Number.isFinite(v)))return null;return [n[0],n[1],n[2],Number.isFinite(n[3])?clamp(n[3]):1];}
 m=/^hsla?\(([^)]*)\)$/.exec(t);
 if(m){const p=m[1].split(/[\s,\/]+/).filter(Boolean);if(p.length<3||p.some(x=>/[a-z(]/.test(x.replace(/%$|deg$/,''))))return null;const h=parseFloat(p[0]),s=parseFloat(p[1])/100,l=parseFloat(p[2])/100;if(![h,s,l].every(Number.isFinite))return null;const a=p[3]===undefined?1:p[3].endsWith('%')?parseFloat(p[3])/100:parseFloat(p[3]);return [...toRgb(((h%360)+360)%360,clamp(s),clamp(l)),Number.isFinite(a)?clamp(a):1];}
 return null;
}
const format=([r,g,b,a])=>a>=.999?'#'+hex2(r)+hex2(g)+hex2(b):'rgba('+r+','+g+','+b+','+Math.round(a*1000)/1000+')';
const isNeutral=(s,l)=>s<.16||l<.06||l>.97;
// 4.0.14 (user): 일반모드 text was too faint (mid greys came out near #8e8571, 3.4:1 on the paper). Text colours ('text' role:
// color, -webkit-text-fill-color, caret-color and text-like custom properties) are now darkened, hue kept, until they reach
// 5.2:1 on the paper (#faf6ea), alpha included. Lines and borders keep the lighter 'ink' mapping.
const PAPER=[250,246,234],lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2]);};
const onPaper=([r,g,b,a])=>[r*a+PAPER[0]*(1-a),g*a+PAPER[1]*(1-a),b*a+PAPER[2]*(1-a)];
const contrast=c=>{const x=lum(onPaper(c)),y=lum(PAPER);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
export const TEXT_CONTRAST=5.2;   // 5.2 on the paper keeps 4.5 on the slightly darker button tints and panel bands
function readable(rgba,grey){
 if(contrast(rgba)>=TEXT_CONTRAST)return rgba;
 const [r,g,b,a]=rgba,[h,s,l]=toHsl(r,g,b);let out=rgba;
 const neutral=grey??isNeutral(s,l);for(let L=l;L>=0;L-=.01){out=[...toRgb(neutral?PAPER_HUE:h,neutral?paperSaturation(L):s,clamp(L)),a];if(contrast(out)>=TEXT_CONTRAST)return out;}
 return a<1?readable([out[0],out[1],out[2],Math.min(1,a+.15)],neutral):out;   // a faint alpha cannot get there by darkening alone
}
/** role: 'text' (text colour, kept readable on the paper), 'ink' (icons, lines), 'fill' (backgrounds and everything else), 'shadow'.
 *  keepInk: light text that sits on an accent fill. */
export function mapColor(rgba,role='fill',keepInk=false){
 if(role==='text'){if(keepInk&&isNeutral(...toHsl(rgba[0],rgba[1],rgba[2]).slice(1))&&toHsl(rgba[0],rgba[1],rgba[2])[2]>.8)return rgba;const m=mapColor(rgba,'ink',keepInk);if(keepInk&&m===rgba)return m;const [,s0,l0]=toHsl(rgba[0],rgba[1],rgba[2]);return readable(m,isNeutral(s0,l0));}
 const [r,g,b,a]=rgba,[h,s,l]=toHsl(r,g,b);
 if(role==='shadow')return isNeutral(s,l)&&l<.3?[60,50,30,Math.round(a*.32*1000)/1000]:rgba;   // soft warm shadow instead of a black one
 if(isNeutral(s,l)){
  if(keepInk&&l>.8)return rgba;
  let out=curve(l);
  if(role==='ink'){if(l>=.4&&out>.5)out=.5;else if(l<.4&&out>.8)out-=.07;}   // readable text; visible hairlines on paper
  return [...toRgb(PAPER_HUE,paperSaturation(out),clamp(out)),a];
 }
 if(role==='ink')return l>.36?[...toRgb(h,Math.min(s,.85),.34+Math.min(.04,(l-.36)*.08)),a]:rgba;
 if(l<.30)return [...toRgb(h,Math.min(s,.55),.94-l*.35),a];   // a dark coloured fill becomes a pale tint of the same hue
 return rgba;
}

// ---- css
const COLOR=/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\([^()]*\)|\b(?:white|black)\b/g;
const INK=/^(?:color|fill|stroke|caret-color|-webkit-text-fill-color|-webkit-text-stroke(?:-color)?|text-decoration(?:-color)?|text-emphasis-color|column-rule(?:-color)?|outline(?:-color)?|border(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?(?:-color)?|accent-color|scrollbar-color)$/;
const SHADOW=/^(?:box-shadow|text-shadow|filter|backdrop-filter|-webkit-box-shadow)$/;
const INK_VAR=/(?:^|-)(?:tx|text|fg|ink-text|muted|mut|faint|dim|label|line|border|bd|stroke|ring|acc|accent)(?:-|$)/;
const TEXT=/^(?:color|-webkit-text-fill-color|caret-color)$/,TEXT_VAR=/(?:^|-)(?:tx|text|fg|ink-text|muted|mut|faint|dim|label)(?:-|$)/;
function splitTop(text,separator){const out=[];let depth=0,quote='',start=0;for(let i=0;i<text.length;i++){const c=text[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='"'||c==="'")quote=c;else if(c==='(')depth++;else if(c===')')depth--;else if(c===separator&&depth===0){out.push(text.slice(start,i));start=i+1;}}out.push(text.slice(start));return out;}
function mapValue(value,role,keepInk){
 const kept=[];const safe=value.replace(/url\((?:[^()"']|"[^"]*"|'[^']*')*\)/g,m=>{kept.push(m);return '\u0001'+(kept.length-1)+'\u0001';});let changed=false;
 const out=safe.replace(COLOR,token=>{const c=parseColor(token);if(!c)return token;const next=format(mapColor(c,role,keepInk));if(next!==format(c))changed=true;return next;});
 return changed?out.replace(/\u0001(\d+)\u0001/g,(_m,i)=>kept[+i]):null;
}
function mapDeclarations(body){
 const decls=splitTop(body,';').map(d=>{const i=d.indexOf(':');return i<0?null:{prop:d.slice(0,i).trim(),value:d.slice(i+1).trim()};}).filter(d=>d&&d.prop&&d.value);
 // light text on an accent button stays light
 const accentFill=decls.some(d=>/^background(?:-color)?$/.test(d.prop)&&(()=>{const m=d.value.match(COLOR);if(!m)return false;const c=parseColor(m[0]);if(!c)return false;const [,s,l]=toHsl(c[0],c[1],c[2]);return !isNeutral(s,l)&&l>=.30&&l<=.68&&c[3]>.6;})());
 const out=[];
 for(const d of decls){
  const prop=d.prop.toLowerCase();
  if(prop==='color-scheme'){if(/dark/.test(d.value))out.push(d.prop+':light');continue;}
  if(prop==='content')continue;
  if(/mask/.test(prop))continue;   // 3.2.103: masks use only alpha; re-declaring the -webkit-mask shorthand dropped mask-composite and filled the whole box
  const role=SHADOW.test(prop)?'shadow':prop.startsWith('--')?(TEXT_VAR.test(prop.slice(2))?'text':INK_VAR.test(prop.slice(2))?'ink':'fill'):TEXT.test(prop)?'text':INK.test(prop)?'ink':'fill';
  const value=mapValue(d.value,role,accentFill&&(role==='ink'||role==='text')&&/^(?:color|fill|-webkit-text-fill-color)$/.test(prop));
  if(value)out.push(d.prop+':'+value);
 }
 return out;
}
const OWN_LIGHT=/data-style|\.light\b|\[data-theme/;   // rules that already describe the light style are left alone
function walk(css,emit){
 let i=0;const n=css.length;
 const skipSpace=()=>{for(;;){while(i<n&&/\s/.test(css[i]))i++;if(css.startsWith('/*',i)){const e=css.indexOf('*/',i+2);i=e<0?n:e+2;}else break;}};
 for(;;){
  skipSpace();if(i>=n)return;
  let start=i,depth=0,quote='';
  for(;i<n;i++){const c=css[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(css.startsWith('/*',i)){const e=css.indexOf('*/',i+2);i=(e<0?n:e+2)-1;continue;}if(c==='('){depth++;continue;}if(c===')'){depth--;continue;}if(depth)continue;if(c==='{'||c===';'||c==='}')break;}
  if(i>=n)return;
  if(css[i]==='}'){i++;return;}   // end of the enclosing block
  const prelude=css.slice(start,i).replace(/\/\*[\s\S]*?\*\//g,'').trim();
  if(css[i]===';'){i++;continue;}   // @import, @charset …
  i++;const bodyStart=i;let level=1;quote='';
  for(;i<n&&level;i++){const c=css[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(css.startsWith('/*',i)){const e=css.indexOf('*/',i+2);i=(e<0?n:e+2)-1;continue;}if(c==='{')level++;else if(c==='}')level--;}
  const body=css.slice(bodyStart,i-1);
  emit(prelude,body);
 }
}
function convert(css,indent=''){
 let out='';
 walk(css,(prelude,body)=>{
  if(!prelude)return;
  if(prelude.startsWith('@')){
   const name=/^@([\w-]+)/.exec(prelude)[1].toLowerCase();
   if(['media','supports','container','layer','scope','starting-style'].includes(name)||name.endsWith('keyframes')){const inner=convert(body,indent+' ');if(inner)out+=indent+prelude+'{\n'+inner+indent+'}\n';}
   return;   // @font-face, @page, @property: no colours to adapt
  }
  if(OWN_LIGHT.test(prelude))return;
  const decls=mapDeclarations(body.replace(/\/\*[\s\S]*?\*\//g,''));
  if(decls.length)out+=indent+prelude.replace(/\s+/g,' ')+'{'+decls.join(';')+'}\n';
 });
 return out;
}
/** The light counterpart of a dark stylesheet: only what changes. Empty string when nothing does. */
export function lightCss(css){return convert(String(css||''));}
/** One colour value (inline style, canvas, chart option) mapped the same way. */
export function lightColor(value,role='fill'){const c=parseColor(String(value));return c?format(mapColor(c,role)):value;}

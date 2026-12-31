import {t as l10n} from "./i18n.mjs";
// Parse a supported indicator subset. Never execute imported JavaScript or Pine code.
import {checkScript, LIMITS} from './script-engine.mjs';
const SERIES=new Set(['open','high','low','close','volume','hl2','hlc3','ohlc4','tr']);
const FNS=new Set(['sma','ema','wma','rma','rsi','atr','stdev','highest','lowest','sum','change','abs','sqrt','log','exp','sign','round','max','min','pow','crossover','crossunder','nz']);
const COLORS={red:'#f23645',green:'#4caf50',blue:'#2196f3',orange:'#ff9800',yellow:'#ffeb3b',purple:'#9c27b0',lime:'#00e676',white:'#ffffff',black:'#000000',gray:'#7b7b7b',silver:'#b5b5b5',aqua:'#00bcd4',teal:'#00897b',navy:'#311b92',maroon:'#880e4f',fuchsia:'#e040fb',olive:'#808000'};
class ConversionError extends Error{constructor(message,line){super(message);this.line=line||1;}}
const fail=(m,t)=>{throw new ConversionError(m,t?.line);};
function lex(src){
 const out=[];let i=0,line=1;
 while(i<src.length){const c=src[i];
  if(c==='\n'){out.push({v:'\n',line});line++;i++;continue;}
  if(/\s/.test(c)){i++;continue;}
  if(src.startsWith('//',i)){while(i<src.length&&src[i]!=='\n')i++;continue;}
  if(src.startsWith('/*',i)){const end=src.indexOf('*/',i+2);if(end<0)fail(l10n("ui.f22f9aabe815"),{line});line+=(src.slice(i,end+2).match(/\n/g)||[]).length;i=end+2;continue;}
  if(c==='"'||c==="'"){let value='',start=line;i++;let done=false;while(i<src.length){const x=src[i++];if(x===c){done=true;break;}if(x==='\\'){const e=src[i++];if(!['\\','"',"'"].includes(e))fail(l10n("ui.464c41185198"),{line});value+=e;}else{if(x==='\n')line++;value+=x;}}if(!done)fail(l10n("ui.7778153eff42"),{line:start});out.push({v:value,k:'str',line:start});continue;}
  const hex=/^#[0-9a-fA-F]{6}(?![0-9a-fA-F])/.exec(src.slice(i));if(hex){out.push({v:hex[0],k:'str',line});i+=hex[0].length;continue;}
  const num=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i));if(num){out.push({v:num[0],k:'num',line});i+=num[0].length;continue;}
  const id=/^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));if(id){out.push({v:id[0],k:'id',line});i+=id[0].length;continue;}
  const op=/^(===|!==|>=|<=|==|!=|&&|\|\||=>|:=|\*\*|[+\-*/%<>=!?():,;.\[\]{}])/.exec(src.slice(i));if(!op)fail(l10n("ui.90ce48057128")+c,{line});out.push({v:op[0],line});i+=op[0].length;
 }
 return out;
}
function statements(tokens){const result=[];let part=[],depth=0;for(const t of tokens){if(['(','[','{'].includes(t.v))depth++;if([')',']','}'].includes(t.v))depth--;if(depth<0)fail(l10n("ui.6737b2badd3c"),t);if((t.v==='\n'||t.v===';')&&depth===0){if(part.length)result.push(part);part=[];}else if(t.v!=='\n')part.push(t);}if(depth!==0)fail(l10n("ui.f77cdb92f737"),tokens.at(-1));if(part.length)result.push(part);return result;}
function expression(tokens){let p=0,budget=0;const peek=()=>tokens[p],take=()=>tokens[p++],eat=v=>{if(peek()?.v===v){p++;return true;}return false;},expect=v=>{if(!eat(v))fail(v+l10n("ui.dbb1139d45a2"),peek()||tokens.at(-1));};
 const priority={'or':1,'||':1,'and':2,'&&':2,'==':3,'!=':3,'===':3,'!==':3,'>':3,'<':3,'>=':3,'<=':3,'+':4,'-':4,'*':5,'/':5,'%':5};
 function expr(min=0){if(++budget>LIMITS.nodes)fail(l10n("ui.1a5bbf579270"),peek());let a=atom();while(priority[peek()?.v]>=min){const op=take(),r=expr(priority[op.v]+1);a={k:'bin',op:op.v,a,b:r,line:op.line};}if(min===0&&eat('?')){const yes=expr();expect(':');a={k:'if',a,b:yes,c:expr(),line:a.line};}return a;}
 function atom(){const t=take();if(!t)fail(l10n("ui.1aab0356faaf"),tokens.at(-1));let a;if(['-','+','!','not'].includes(t.v))a={k:'un',op:t.v,a:atom(),line:t.line};else if(t.v==='('){a=expr();expect(')');}else if(t.v==='{'){const props={};if(!eat('}')){do{const key=take();if(key?.k!=='id')fail(l10n("ui.c0cc1105e8db"),key);expect(':');props[key.v]=expr();}while(eat(','));expect('}');}a={k:'obj',props,line:t.line};}else if(t.k)a={k:t.k,v:t.v,line:t.line};else fail(l10n("ui.32cb75fe2732")+t.v,t);
  while(peek()){if(eat('.')){const key=take();if(key?.k!=='id')fail(l10n("ui.b3493ebc6390"),key);a={k:'member',a,v:key.v,line:t.line};}else if(eat('(')){const args=[],named={};if(!eat(')')){do{if(peek()?.k==='id'&&tokens[p+1]?.v==='='){const key=take().v;take();if(named[key])fail(l10n("ui.46eabd264054")+key,t);named[key]=expr();}else args.push(expr());}while(eat(','));expect(')');}a={k:'call',a,args,named,line:t.line};}else if(eat('[')){const index=take();if(index?.k!=='num'||!/^\d+$/.test(index.v))fail(l10n("ui.ee70e993be3d"),index);expect(']');a={k:'shift',a,v:index.v,line:t.line};}else break;}return a;}
 const result=expr();if(p!==tokens.length)fail(l10n("ui.3105198b0c59")+peek().v,peek());return result;
}
const path=a=>a?.k==='id'?a.v:a?.k==='member'?path(a.a)+'.'+a.v:'';
const q=(value,line)=>{if(/["\n\r]/.test(value))throw new ConversionError(l10n("ui.c1a5767083f7"),line);return JSON.stringify(value);};
export function detectScriptLanguage(code){code=String(code||'');if(/\/\/@version\s*=/.test(code))return 'pine';if(/\b(const|let)\b|\bfunction\b|;\s*$/m.test(code))return 'js';return /\bta\.\w|\bmath\.\w|:=|\binput\.\w|^\s*(?:indicator|study|strategy)\s*\(/m.test(code)?'pine':'pnix';}
export function convertScript(source,language='pine'){
 const diagnostics=[],warnings=[],lines=[],variables=new Map(),objects=new Map();let title='',placement='pane',counter=0;
 const warn=m=>{if(!warnings.includes(m))warnings.push(m);};
 const add=s=>lines.push(s);
 function literal(a){if(a?.k==='str')return a.v;if(a?.k==='num')return Number(a.v);if(a?.k==='id'&&['true','false'].includes(a.v))return a.v==='true';if(a?.k==='id'&&variables.has(a.v))return variables.get(a.v).constant;if(a?.k==='member'&&path(a.a)==='color'&&COLORS[a.v])return COLORS[a.v];return undefined;}
 function options(call,keys){for(const key of Object.keys(call.named||{}))if(!keys.includes(key))fail(l10n("ui.b6ea0c9d2f6a")+key,call);}
 function args(call,names){options(call,names);return names.map((name,i)=>call.named[name]??call.args[i]);}
 function compile(a){if(!a)fail(l10n("ui.e407c9b0e2a1"),a);
  if(a.k==='num')return a.v;if(a.k==='str')return q(a.v,a.line);
  if(a.k==='id'){if(a.v==='true'||a.v==='false')return a.v==='true'?'1':'0';if(SERIES.has(a.v)||variables.has(a.v))return a.v;fail(l10n("ui.0f51e11125bb")+a.v,a);}
  if(a.k==='member'){const obj=objects.get(path(a.a));if(obj&&Object.hasOwn(obj,a.v))return obj[a.v];const v=literal(a);if(v!==undefined)return q(v,a.line);fail(l10n("ui.dda4d9ef54d5")+path(a),a);}
  if(a.k==='shift'){if(language==='js')fail(l10n("ui.3a63d4d8233b"),a);return '('+compile(a.a)+')['+a.v+']';}
  if(a.k==='un')return '('+({'!':'not ','not':'not '}[a.op]||a.op)+compile(a.a)+')';
  if(a.k==='bin'){if(language==='js'&&(seriesType(a.a)||seriesType(a.b)))fail(l10n("ui.f5bb3caa0dac"),a);return '('+compile(a.a)+' '+({'===':'==','!==':'!=','&&':'and','||':'or'}[a.op]||a.op)+' '+compile(a.b)+')';}
  if(a.k==='if')return '('+compile(a.a)+' ? '+compile(a.b)+' : '+compile(a.c)+')';
  if(a.k==='call'){
   const name=path(a.a);if(name==='input'||/^input\.(int|float|source|bool)$/.test(name)){options(a,['defval','title','minval','maxval','step','group','inline','tooltip','confirm']);warn(l10n("ui.ac3684fa14cb"));return compile(a.named.defval??a.args[0]);}
   if(name==='ta.tr'){if(a.args.length||Object.keys(a.named).length)fail(l10n("ui.a5a1d3620095"),a);return 'tr';}
   if(/^math\.(add|sub|mul|div)$/.test(name)&&language==='js'){if(a.args.length!==2||Object.keys(a.named).length)fail(l10n("ui.d7e8f76e444a"),a);return '('+compile(a.args[0])+({'math.add':'+','math.sub':'-','math.mul':'*','math.div':'/'}[name])+compile(a.args[1])+')';}
   const fn=name.replace(/^(ta|math|Math)\./,'');if(!FNS.has(fn))fail(l10n("ui.c2bd8a80131e")+name+'()',a);
   if(Object.keys(a.named).length)fail(l10n("ui.b3ec299ddaab")+name+l10n("ui.2f2b75be223e"),a);
   if(language==='pine'&&['ema','rsi','atr'].includes(fn))warn(l10n("ui.75e15e262a19"));
   return fn+'('+a.args.map(compile).join(', ')+')';
  }
  fail(l10n("ui.a5073b857248"),a);
 }
 function seriesType(a){if(!a)return false;if(a.k==='id')return SERIES.has(a.v)||variables.get(a.v)?.series;if(a.k==='num'||a.k==='str')return false;if(a.k==='call'&&/^input\.(int|float|bool)$/.test(path(a.a)))return false;return a.k!=='obj';}
 function bundle(call){const fn=path(call.a);if(!['ta.macd','ta.bb'].includes(fn))return null;if(Object.keys(call.named).length)fail(l10n("ui.c726f256c0af"),call);const a=call.args.map(compile),prefix='_pnix_'+(++counter)+'_';
  if(fn==='ta.macd'){if(a.length!==4)fail(l10n("ui.d52ec6236352"),call);const m=prefix+'macd',s=prefix+'signal',h=prefix+'hist';add(m+' = ema('+a[0]+', '+a[1]+') - ema('+a[0]+', '+a[2]+')');add(s+' = ema('+m+', '+a[3]+')');add(h+' = '+m+' - '+s);warn(l10n("ui.75e15e262a19"));return {macd:m,signal:s,hist:h};}
  if(a.length!==3)fail(l10n("ui.9a618cd08308"),call);const b=prefix+'basis',u=prefix+'upper',l=prefix+'lower',d=prefix+'dev';add(b+' = sma('+a[0]+', '+a[1]+')');add(d+' = '+a[2]+' * stdev('+a[0]+', '+a[1]+')');add(u+' = '+b+' + '+d);add(l+' = '+b+' - '+d);return {basis:b,upper:u,lower:l};
 }
 function declare(name,a){if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)||SERIES.has(name)||variables.has(name)||objects.has(name))fail(l10n("ui.18c7c1a4f45f")+name,a);const b=a.k==='call'?bundle(a):null;if(b){objects.set(name,b);for(const v of Object.values(b))variables.set(v,{series:true});return;}if(a.k==='id'&&a.v.startsWith('_pnix_'))variables.set(a.v,{series:true});const value=compile(a),constant=literal(a),series=seriesType(a);variables.set(name,{constant,series});if(typeof constant!=='string')add(name+' = '+value);}
 function draw(call){const name=path(call.a),keys=['series','title','color','linewidth','style'];options(call,name==='hline'?['price','title','color','linestyle','linewidth']:keys);
  const value=call.named.series??call.named.price??call.args[0],label=call.named.title??call.args[1],color=call.named.color??call.args[2],width=call.named.linewidth??call.args[3],style=call.named.style??(language==='pine'?call.args[4]:undefined);
  if(call.args.length>(language==='pine'?5:4))fail(l10n("ui.93e9f5e7f872"),call);let kind=name;
  if(style){const s=path(style);if(['plot.style_histogram','plot.style_columns'].includes(s))kind='hist';else if(s!=='plot.style_line')fail(l10n("ui.1b03c1a85e9b")+s,style);}
  if(call.named.linestyle)fail(l10n("ui.28906c68cb53"),call);
  const labelValue=label?literal(label):l10n("ui.3ab4e672a66f")+(lines.filter(x=>/^(plot|hist|hline)\(/.test(x)).length+1),colorValue=color?literal(color):'#4f8cff',widthValue=width?literal(width):1.5;
  if(typeof labelValue!=='string')fail(l10n("ui.24cba549a7a7"),label||call);if(!/^#[0-9a-f]{6}$/i.test(colorValue||''))fail(l10n("ui.93b3d158294f"),color||call);if(!Number.isFinite(widthValue)||widthValue<1||widthValue>4)fail(l10n("ui.b2710ee34c83"),width||call);
  add(kind+'('+compile(value)+', '+q(labelValue,call.line)+', '+q(colorValue,call.line)+(kind==='plot'?', '+widthValue:'')+')');
 }
 try{
  if(typeof source!=='string'||source.length>LIMITS.chars)fail(l10n("ui.b6acdbf2b601")+LIMITS.chars+l10n("ui.4df12c2496c7"));
  if(language==='pnix'||language==='penny'){const info=checkScript(source);return {ok:true,code:source,info,warnings:[],diagnostics:[]};}
  if(!['pine','js'].includes(language))fail(l10n("ui.2555debbd4a5"));
  for(const ts of statements(lex(source))){try{
   let a=ts;if(['const','let'].includes(a[0].v))a=a.slice(1);else if(language==='pine'&&['int','float','bool','color','string'].includes(a[0].v))a=a.slice(1);
   if(a[0]?.v==='['){const close=a.findIndex(x=>x.v===']');if(close<0||a[close+1]?.v!=='=')fail(l10n("ui.82fe4d29660c"),a[0]);const names=a.slice(1,close).filter(x=>x.v!==',').map(x=>x.v),rhs=expression(a.slice(close+2)),b=rhs.k==='call'?bundle(rhs):null;if(!b||names.length!==3)fail(l10n("ui.d48de7117811"),rhs);for(const [i,key] of Object.keys(b).entries()){if(names[i]==='_')continue;declare(names[i],{k:'id',v:b[key],line:rhs.line});}continue;}
   if(a[0]?.k==='id'&&a[1]?.v==='='){declare(a[0].v,expression(a.slice(2)));continue;}
   const call=expression(a);if(call.k!=='call')fail(l10n("ui.7885743785e3"),a[0]);const fn=path(call.a);
   if(fn==='indicator'||fn==='study'){options(call,['title','shorttitle','overlay']);const name=literal(call.named.title??call.args[0]);if(typeof name!=='string')fail(l10n("ui.9ee3fae5a7ed"),call);title=name;let overlay=call.named.overlay??(language==='js'?call.args[1]?.props?.overlay:call.args[2]);if(language==='js'&&call.args[1]&&call.args[1].k!=='obj')fail(l10n("ui.1dd2902416c8"),call);if(overlay&&typeof literal(overlay)!=='boolean')fail(l10n("ui.fd7735ceda08"),call);placement=literal(overlay)===true?'overlay':'pane';continue;}
   if(['plot','hist','hline'].includes(fn)){draw(call);continue;}fail(l10n("ui.7193449b9fee")+fn+l10n("ui.ec21ffcce6e2"),call);
  }catch(e){diagnostics.push({line:e.line||ts[0].line,message:e.message});}}
  if(diagnostics.length)return {ok:false,code:null,warnings,diagnostics};
  const code='name '+q(title||l10n("ui.c80fce582697"),1)+'\n'+placement+'\n'+lines.join('\n')+'\n';const info=checkScript(code);return {ok:true,code,info,warnings,diagnostics:[]};
 }catch(e){diagnostics.push({line:e.line||1,message:e.message});return {ok:false,code:null,warnings,diagnostics};}
}

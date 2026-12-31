import {t as l10n} from "../i18n.mjs";
// Pine AST -> JavaScript source. The output is a function body (`env` in scope) that embeds the runtime source and runs the
// script bar by bar. Top-level Pine variables become JS lets in the outer scope (history via per-variable arrays when indexed),
// ta.* calls get a per-call-site state slot `$s[id]` (user functions receive their own `$s` container per call site).
import {createRuntime} from './runtime.mjs';
const Q=JSON.stringify;
const CONSTS={};
const defc=(p,o)=>{for(const k in o)CONSTS[p+'.'+k]=Q(o[k]);};
defc('color',{red:'#ff5252',green:'#4caf50',blue:'#2962ff',orange:'#ff9800',yellow:'#fdd835',purple:'#9c27b0',lime:'#00e676',aqua:'#00bcd4',teal:'#089981',navy:'#1848cc',maroon:'#880e4f',fuchsia:'#e040fb',olive:'#808000',silver:'#b2b5be',gray:'#787b86',white:'#ffffff',black:'#363a2e'});
defc('location',{abovebar:'above',belowbar:'below',top:'top',bottom:'bottom',absolute:'absolute'});
defc('size',{auto:'normal',tiny:'tiny',small:'small',normal:'normal',large:'large',huge:'huge'});
defc('shape',{xcross:'xcross',cross:'cross',triangleup:'triangleup',triangledown:'triangledown',flag:'flag',circle:'circle',arrowup:'arrowup',arrowdown:'arrowdown',square:'square',diamond:'diamond',labelup:'labelup',labeldown:'labeldown'});
const LS={style_solid:'solid',style_dashed:'dashed',style_dotted:'dotted',style_arrow_left:'solid',style_arrow_right:'solid',style_arrow_both:'solid'};
defc('line',LS);defc('hline',LS);
defc('plot',{linestyle_solid:'solid',linestyle_dashed:'dashed',linestyle_dotted:'dotted',style_steplinebr:'stepline',style_line:'line',style_linebr:'linebr',style_stepline:'stepline',style_stepline_diamond:'stepline',style_histogram:'histogram',style_columns:'columns',style_circles:'circles',style_cross:'cross',style_area:'area',style_areabr:'areabr'});
defc('extend',{none:'none',left:'left',right:'right',both:'both'});
defc('xloc',{bar_index:'index',bar_time:'time'});
defc('yloc',{price:'price',abovebar:'abovebar',belowbar:'belowbar'});
defc('label',Object.fromEntries(['none','xcross','cross','triangleup','triangledown','flag','circle','arrowup','arrowdown','label_up','label_down','label_left','label_right','label_lower_left','label_lower_right','label_upper_left','label_upper_right','label_center','square','diamond','text_outline'].map(k=>['style_'+k,k])));
defc('display',{all:'all',none:'none',pane:'pane',data_window:'data_window',status_line:'status_line',price_scale:'price_scale'});
defc('format',{inherit:'',price:'@price',volume:'@volume',percent:'@percent',mintick:'@mintick'});
defc('position',Object.fromEntries(['top_left','top_center','top_right','middle_left','middle_center','middle_right','bottom_left','bottom_center','bottom_right'].map(k=>[k,k])));
defc('text',{valign_top:'top',valign_center:'center',valign_bottom:'bottom',align_left:'left',align_center:'center',align_right:'right',align_top:'top',align_bottom:'bottom',wrap_auto:'auto',wrap_none:'none'});
defc('session',{regular:'regular',extended:'extended'});
defc('barmerge',{gaps_on:true,gaps_off:false,lookahead_on:true,lookahead_off:false});
defc('currency',{USD:'USD',EUR:'EUR',KRW:'KRW',JPY:'JPY'});
for(const [k,v] of Object.entries({sunday:1,monday:2,tuesday:3,wednesday:4,thursday:5,friday:6,saturday:7}))CONSTS['dayofweek.'+k]=String(v);
CONSTS['math.pi']='Math.PI';CONSTS['math.e']='Math.E';CONSTS['math.phi']='1.618033988749895';CONSTS['math.rphi']='0.6180339887498949';
for(const [k,v] of Object.entries({long:'long',short:'short',fixed:'fixed',cash:'cash',percent_of_equity:'percent_of_equity','commission.percent':'percent','commission.cash_per_order':'cash_per_order','commission.cash_per_contract':'cash_per_contract','oca.none':'none','oca.cancel':'cancel','oca.reduce':'reduce','direction.long':'long','direction.short':'short','direction.all':'all'}))CONSTS['strategy.'+k]=Q(v);
for(const k of ['position_size','position_avg_price','equity','netprofit','openprofit','grossprofit','grossloss','closedtrades','opentrades','wintrades','losstrades','eventrades','initial_capital','max_drawdown','max_runup','avg_trade','avg_winning_trade','avg_losing_trade','account_currency'])CONSTS['strategy.'+k]='$R.sv.'+k+'()';
Object.assign(CONSTS,{'order.ascending':Q('ascending'),'order.descending':Q('descending'),'alert.freq_all':Q('all'),'alert.freq_once_per_bar':Q('once_per_bar'),'alert.freq_once_per_bar_close':Q('once_per_bar_close'),
 'adjustment.none':Q('none'),'adjustment.splits':Q('splits'),'adjustment.dividends':Q('dividends'),'backadjustment.inherit':Q('inherit'),'backadjustment.on':Q('on'),'backadjustment.off':Q('off'),
 'settlement_as_close.inherit':Q('inherit'),'settlement_as_close.on':Q('on'),'settlement_as_close.off':Q('off'),'scale.left':Q('left'),'scale.right':Q('right'),'scale.none':Q('none'),
 'font.family_default':Q('default'),'font.family_monospace':Q('monospace'),'text.format_bold':Q('bold'),'text.format_italic':Q('italic'),'text.format_none':Q('none')});
for(const k of ['obv','accdist','pvt','nvi','pvi','wad','wvad','iii','vwap'])CONSTS['ta.'+k]='$R.ps('+Q(k)+')[bi]';
for(const k of ['shares_outstanding_float','shares_outstanding_total','employees','shareholders','target_price_average','target_price_high','target_price_low','target_price_median','target_price_date','recommendations_buy','recommendations_buy_strong','recommendations_hold','recommendations_sell','recommendations_sell_strong','recommendations_total','recommendations_date'])CONSTS['syminfo.'+k]='NaN';
for(const k of ['line','box','label','linefill','polyline','table'])CONSTS[k+'.all']='$R.allOf('+Q(k)+')';
// dynamic (runtime) constants
Object.assign(CONSTS,{
 'barstate.isfirst':'(bi===$first)','barstate.islast':'(bi===$N-1)','barstate.isconfirmed':'true','barstate.ishistory':'true','barstate.isrealtime':'false',
 'barstate.isnew':'true','barstate.islastconfirmedhistory':'(bi===$N-1)',
 'timeframe.period':'$R.tf.period','timeframe.multiplier':'$R.tf.mult','timeframe.isdaily':'$R.tf.isdaily','timeframe.isintraday':'$R.tf.isintraday',
 'timeframe.isweekly':'$R.tf.isweekly','timeframe.ismonthly':'$R.tf.ismonthly','timeframe.isdwm':'$R.tf.isdwm','timeframe.isseconds':'false','timeframe.isminutes':'$R.tf.isintraday',
 'syminfo.tickerid':'$R.sym.tickerid','syminfo.ticker':'$R.sym.ticker','syminfo.mintick':'$R.sym.mintick','syminfo.currency':'$R.sym.currency','syminfo.description':'$R.sym.description',
 'syminfo.timezone':'$R.sym.timezone','syminfo.session':'"regular"','syminfo.root':'$R.sym.ticker','syminfo.minmove':'1','syminfo.pricescale':'(1/$R.sym.mintick)','syminfo.basecurrency':'""','syminfo.volumetype':'"base"',
 'chart.left_visible_bar_time':'$T[0]','chart.right_visible_bar_time':'$T[$N-1]','chart.is_renko':'false','chart.is_kagi':'false','chart.is_linebreak':'false','chart.is_pnf':'false','chart.is_range':'false',
 'syminfo.type':'$R.sym.type','syminfo.prefix':'$R.sym.prefix','syminfo.pointvalue':'$R.sym.pointvalue',
 'chart.fg_color':'$R.chart.fg','chart.bg_color':'$R.chart.bg','chart.is_standard':'true','chart.is_heikinashi':'false',
 'session.ismarket':'true','session.ispremarket':'false','session.ispostmarket':'false','session.isfirstbar':'(bi===$first)','session.islastbar':'(bi===$N-1)','session.isfirstbar_regular':'(bi===$first)','session.islastbar_regular':'(bi===$N-1)',
 'ta.tr':'$ta.tr(false)'
});
const SERIES_VARS={open:'$O',high:'$H',low:'$LO',close:'$C',volume:'$V',time:'$T',hl2:'$HL2',hlc3:'$HLC3',ohlc4:'$OHLC4',hlcc4:'$HLCC4'};
const CAL=['year','month','dayofmonth','dayofweek','hour','minute','second','weekofyear'];
const UNSUP={};
const LEGACY={};
// Pine v1-v3 wrote colours, plot styles, line styles and locations as bare names (plot(x, color=lime, style=histogram))
const LEGACY_BARE={};
for(const c of ['aqua','black','blue','fuchsia','gray','green','lime','maroon','navy','olive','orange','purple','red','silver','teal','white','yellow'])LEGACY_BARE[c]=CONSTS['color.'+c];
for(const [k,v] of Object.entries({line:'line',linebr:'linebr',stepline:'stepline',histogram:'histogram',columns:'columns',circles:'circles',cross:'cross',area:'area',areabr:'areabr',solid:'solid',dashed:'dashed',dotted:'dotted',abovebar:'above',belowbar:'below',top:'top',bottom:'bottom',absolute:'absolute'}))LEGACY_BARE[k]=Q(v);
for(const n of 'sma ema rma wma hma vwma swma rsi atr stdev highest lowest highestbars lowestbars crossover crossunder cross change mom roc cum barssince valuewhen pivothigh pivotlow macd bb cci mfi linreg percentrank median correlation supertrend rising falling alma fixnan'.split(' '))LEGACY[n]='ta.'+n;
for(const n of 'abs max min sqrt pow log log10 exp floor ceil sign round avg sin cos tan asin acos atan'.split(' '))LEGACY[n]='math.'+n;
LEGACY.tostring='str.tostring';LEGACY.tonumber='str.tonumber';
for(const n of 'sar dmi wpr cmo cog tsi kc kcw bbw bb range stoch'.split(' '))LEGACY[n]=LEGACY[n]||'ta.'+n;
LEGACY.security='request.security';LEGACY.heikenashi='ticker.heikinashi';LEGACY.sum='ta.sum';LEGACY.mfi='ta.mfi';LEGACY.vwma='ta.vwma';LEGACY.swma='ta.swma';
// v4 variables
const LEGACY_VARS={tickerid:'$R.sym.tickerid',period:'$R.tf.period',isintraday:'$R.tf.isintraday',isdaily:'$R.tf.isdaily',isweekly:'$R.tf.isweekly',ismonthly:'$R.tf.ismonthly',isdwm:'$R.tf.isdwm',isseconds:'false',interval:'$R.tf.mult',mintick:'$R.sym.mintick',
 obv:'$R.ps("obv")[bi]',accdist:'$R.ps("accdist")[bi]',pvt:'$R.ps("pvt")[bi]',nvi:'$R.ps("nvi")[bi]',pvi:'$R.ps("pvi")[bi]',wvad:'$R.ps("wvad")[bi]',wad:'$R.ps("wad")[bi]',iii:'$R.ps("iii")[bi]',vwap:'$R.ps("vwap")[bi]',tr:'$ta.tr(false)'};
const SIG={
 'box.new':'left,top,right,bottom,border_color,border_width,border_style,extend,xloc,bgcolor,text,text_size,text_color,text_halign,text_valign,text_wrap,text_font_family,force_overlay,top_left,bottom_right',
 'linefill.new':'line1,line2,color',
 'strategy.entry':'id,direction,qty,limit,stop,oca_name,oca_type,comment,alert_message,disable_alert,when','strategy.order':'id,direction,qty,limit,stop,oca_name,oca_type,comment,alert_message,disable_alert,when',
 'strategy.close':'id,comment,qty,qty_percent,alert_message,immediately,disable_alert,when','strategy.close_all':'comment,alert_message,immediately,disable_alert,when',
 'strategy.exit':'id,from_entry,qty,qty_percent,profit,limit,loss,stop,trail_price,trail_points,trail_offset,oca_name,comment,comment_profit,comment_loss,comment_trailing,alert_message,alert_profit,alert_loss,alert_trailing,disable_alert,when',
 'strategy.cancel':'id','strategy.default_entry_qty':'fill_price',
 'table.new':'position,columns,rows,bgcolor,frame_color,frame_width,border_color,border_width',
 'table.cell':'table_id,column,row,text,width,height,text_color,text_halign,text_valign,text_size,bgcolor,tooltip,text_font_family,text_formatting',
 'matrix.new':'rows,columns,initial_value','ticker.new':'prefix,ticker,session,adjustment,backadjustment,settlement_as_close','ticker.inherit':'from_tickerid,symbol',
 'request.security':'symbol,timeframe,expression,gaps,lookahead,ignore_invalid_symbol,currency,calc_bars_count',
 'line.new':'x1,y1,x2,y2,xloc,extend,color,style,width,force_overlay,first_point,second_point',
 'label.new':'x,y,text,xloc,yloc,color,style,textcolor,size,textalign,tooltip,text_font_family,force_overlay,point',
 'ta.vwap':'source,anchor,stdev_mult','ta.pivot_point_levels':'type,anchor,developing','ta.cmo':'series,length','ta.cog':'source,length','ta.tsi':'source,short_length,long_length','ta.wpr':'length','ta.mode':'source,length','ta.range':'source,length','ta.max':'source','ta.min':'source',
 'ta.dmi':'diLength,adxSmoothing','ta.sar':'start,inc,max','ta.kc':'series,length,mult,useTrueRange','ta.kcw':'series,length,mult,useTrueRange','ta.bbw':'series,length,mult',
 'ta.percentile_nearest_rank':'source,length,percentage','ta.percentile_linear_interpolation':'source,length,percentage','ta.covariance':'source1,source2,length,biased',
 'polyline.new':'points,curved,closed,xloc,line_color,fill_color,line_style,line_width,force_overlay','time':'timeframe,session,timezone,bars_back,timeframe_bars_back','line.set_xloc':'id,x1,x2,xloc','box.set_xloc':'id,left,right,xloc','label.set_xloc':'id,x,xloc',
 'ta.macd':'source,fastlen,slowlen,siglen','ta.bb':'series,length,mult','ta.supertrend':'factor,atrPeriod','ta.atr':'length','ta.tr':'handle_na',
 'ta.stdev':'source,length,biased','ta.variance':'source,length,biased','ta.alma':'series,length,offset,sigma','ta.linreg':'source,length,offset',
 'ta.crossover':'source1,source2','ta.crossunder':'source1,source2','ta.cross':'source1,source2','ta.barssince':'condition','ta.valuewhen':'condition,source,occurrence',
 'ta.stoch':'source,high,low,length','ta.correlation':'source1,source2,length','ta.cum':'source','ta.swma':'source','ta.fixnan':'source',
 'color.new':'color,transp','color.rgb':'red,green,blue,transp','color.from_gradient':'value,bottom_value,top_value,bottom_color,top_color','math.round':'number,precision',
 'str.tostring':'value,format','array.new_float':'size,initial_value','array.new_int':'size,initial_value','array.new_bool':'size,initial_value','array.new_string':'size,initial_value',
 'array.new_box':'size,initial_value','array.new_line':'size,initial_value','array.new_label':'size,initial_value','array.new_color':'size,initial_value','array.new':'size,initial_value'
};
const INPUT_SIG={
 int:'defval,title,minval,maxval,step,tooltip,inline,group,confirm',float:'defval,title,minval,maxval,step,tooltip,inline,group,confirm',
 bool:'defval,title,tooltip,inline,group,confirm',string:'defval,title,options,tooltip,inline,group,confirm',color:'defval,title,tooltip,inline,group,confirm',
 source:'defval,title,tooltip,inline,group',timeframe:'defval,title,options,tooltip,inline,group,confirm',session:'defval,title,options,tooltip,inline,group,confirm',
 legacy:'defval,title,type,minval,maxval,step,options,tooltip,inline,group,confirm'
};
for(const k of Object.keys(INPUT_SIG))INPUT_SIG[k]+=',display,active';
const STRATEGY_SIG='title,shorttitle,overlay,format,precision,scale,pyramiding,calc_on_order_fills,calc_on_every_tick,max_bars_back,backtest_fill_limits_assumption,default_qty_type,default_qty_value,initial_capital,currency,slippage,commission_type,commission_value,process_orders_on_close,close_entries_rule,margin_long,margin_short,explicit_plot_zorder,max_lines_count,max_labels_count,max_boxes_count,risk_free_rate,use_bar_magnifier,fill_orders_on_standard_ohlc,dynamic_requests,behind_chart';
const PLOT_SIG={
 plotcandle:'open,high,low,close,title,color,wickcolor,editable,show_last,bordercolor,display,format,precision,force_overlay',plotbar:'open,high,low,close,title,color,editable,show_last,display,format,precision,force_overlay',
 plot:'series,title,color,linewidth,style,trackprice,histbase,offset,join,editable,show_last,display,format,precision,force_overlay,linestyle',
 plotshape:'series,title,style,location,color,offset,text,textcolor,editable,size,show_last,display,format,precision,force_overlay',
 plotchar:'series,title,char,location,color,offset,text,textcolor,editable,size,show_last,display,format,precision,force_overlay',
 plotarrow:'series,title,colorup,colordown,offset,minheight,maxheight,editable,show_last,display,format,precision,force_overlay',
 hline:'price,title,color,linestyle,linewidth,editable,display',fill:'plot1,plot2,color,title,editable,show_last,fillgaps,display,top_value,bottom_value,top_color,bottom_color',
 bgcolor:'color,offset,editable,show_last,title,display,force_overlay',barcolor:'color,offset,editable,show_last,title,display',
 alertcondition:'condition,title,message',indicator:'title,shorttitle,overlay,format,precision,scale,max_bars_back,timeframe,timeframe_gaps,explicit_plot_zorder,max_lines_count,max_labels_count,max_boxes_count,calc_bars_count,behind_chart,dynamic_requests,max_polylines_count',
 alert:'message,freq'
};
const RT_NS=new Set(['ta','math','str','array','box','line','label','color','linefill','map','matrix','table','ticker','strategy','request','polyline','log','runtime']);
// names that are functions even when the script also has a variable of that name (Pine keeps the two apart)
const BUILTIN_CALLS=new Set(['fill','plot','plotshape','plotchar','plotarrow','plotcandle','plotbar','hline','bgcolor','barcolor','alertcondition','alert','label','line','box','table','linefill','polyline','int','float','bool','string','color','na','nz','iff','time','timestamp','year','month','dayofmonth','dayofweek','hour','minute','second','weekofyear','input','indicator','strategy','library','study']);
const normType=t=>{t=String(t);if(/\[\]$/.test(t)||/^array</.test(t))return 'array';if(/^map</.test(t))return 'map';if(/^matrix</.test(t))return 'matrix';t=t.replace(/<.*$/,'').replace(/\[\]$/,'');return t==='int'?'float':t==='chart.point'?'point':t==='color'?'string':t;};
const INPUT_ALIAS={symbol:'string',price:'float',time:'int',text_area:'string'};
const walk=(n,f)=>{if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(x=>walk(x,f));return;}if(n.type)f(n);for(const k in n){if(k==='line'||k==='type')continue;const v=n[k];if(v&&typeof v==='object')walk(v,f);}};
const RT_ALIAS='const $ta=$R.ta,$math=$R.math,$str=$R.str,$array=$R.array,$box=$R.box,$line=$R.line,$linefill=$R.linefill,$label=$R.label,$color=$R.color,$map=$R.map,$matrix=$R.matrix,$table=$R.table,$ticker=$R.ticker,$strategy=$R.strategy,$request=$R.request,$mc=$R.mc,$mc2=$R.mc2,$point=$R.point,$polyline=$R.polyline,$log=$R.log,$runtime=$R.runtime,$isna=$R.isna,$nz=$R.nz,$ne=$R.ne,$hist=$R.hist;';
let RTI=null;const rtInfo=()=>RTI||(RTI=createRuntime({bars:{close:[]},out:{}}));
// The runtime's messages call l10n(...), but the generated script runs in the sandbox Worker where i18n.mjs does not exist
// (3.2.1: "l10n is not defined" stopped 10 library scripts). The texts it uses are baked in, in the current language.
let RT_L10N=null;
const RT_TEXT=()=>{if(!RT_L10N){const keys=[...new Set([...createRuntime.toString().matchAll(/l10n\("([\w.]+)"/g)].map(m=>m[1]))];RT_L10N=JSON.stringify(Object.fromEntries(keys.map(k=>[k,l10n(k)])));}
 return `const l10n=((d)=>(k,v)=>{let s=d[k]??k;if(v)for(const n of Object.keys(v))s=s.split('{'+n+'}').join(String(v[n]));return s;})(${RT_L10N});`;};

export function generate(ast,{maxBars=0,version=null}={}){
 const oldVer=version!=null&&version<=4;   // Pine v4 and older: fill() / bgcolor() default to transparency 90 for opaque colours
 const diags=[],warnings=[];
 const err=(line,msg)=>{diags.push({line,message:msg});};
 const warn=(line,msg)=>{const m=(line?line+l10n("ui.1122714e6a56"):'')+msg;if(!warnings.includes(m))warnings.push(m);};
 let idc=0;const nid=()=>++idc;
 const meta={name:'Script',shortName:'Script',overlay:false,inputs:[],warnings,maxBoxes:50,maxLines:50,maxLabels:50};
 let indicatorSeen=false;
 const scopes=[new Map()];let funcDepth=0,curLine=0,declName=null;
 let secDepth=0,anchorSeq=0;const exprHist=new Map(),exprCommit=[];   // exprHist: history of pure global expressions (udt.field[n], (a+b)[n]) recorded at the end of EVERY bar
 const userFuncs=new Map(),histVars=new Set(),globals=[],funcs=[],prelude=[],usedKeys=new Set();
 let taHoist=null;   // while generating the right operand of and / or: the ta.* calls found there are collected here and evaluated before the condition
 let curFnHist=null;   // parameters of the function being generated that are read with p[n]: name -> {id, max, dyn}
 let importAlias=null,methodSeq=0;
 const declaredGlobals=new Set();
 const allIdx=new Set();
 walk(ast.body,n=>{if(n.type==='Index'&&n.obj.type==='Ident')allIdx.add(n.obj.name);});
 const udts=new Map(),enums=new Map(),methodRegs=[];
 const gdecl=new Map(),funcText=new Map(),funcAst=new Map(),assignedNames=new Set();
 walk(ast.body,n=>{if(n.type==='Assign')assignedNames.add(n.name);});
 // input.source (and the v4 input(close, ...)) is a SERIES, not a constant: a request.security() expression must read it bar by bar
 const isSourceInput=n=>{const dn=dotted(n.callee)||'';if(dn==='input.source')return true;const a0=n.args&&n.args[0]&&n.args[0].value;return dn==='input'&&!!a0&&a0.type==='Ident';};
 const isInputInit=n=>!!n&&(n.type==='Num'||n.type==='Str'||n.type==='Bool'||n.type==='Color'||(n.type==='Unary'&&n.arg.type==='Num')||(n.type==='Call'&&/^input(\.|$)/.test(dotted(n.callee)||'')&&!isSourceInput(n)));
 const lookup=n=>{for(let i=scopes.length-1;i>=0;i--)if(scopes[i].has(n))return scopes[i].get(n);return null;};
 const st=id=>`($s[${id}]||($s[${id}]={}))`;
 const dotted=n=>n.type==='Ident'?n.name:n.type==='Member'?(d=>d&&d+'.'+n.prop)(dotted(n.obj)):null;
 // ---- compile-time constants (for indicator()/input() meta)
 const cNum=n=>n&&n.type==='Num'?n.v:n&&n.type==='Unary'&&n.op==='-'&&n.arg.type==='Num'?-n.arg.v:undefined;
 const cStr=n=>n&&n.type==='Str'?n.v:undefined;
 const cBool=n=>n&&n.type==='Bool'?n.v:undefined;
 const evalConst=js=>{
  const t=String(js).trim().replace(/^\(([\s\S]*)\)$/,'$1').trim();
  try{return JSON.parse(t);}catch(e){}   // numbers, strings, true / false (no eval: the app page has a CSP without 'unsafe-eval')
  const cm=/^\$color\.(new|rgb)\(([\s\S]*)\)$/.exec(t);   // color.new("#rrggbb", 50) / color.rgb(r, g, b, t)
  if(cm){try{const args=JSON.parse('['+cm[2]+']'),r=rtInfo();return r.color[cm[1]](...args);}catch(e){}}
  try{const r=rtInfo();return new Function('$R','$ta','$color','$math','$str','return ('+js+')')(r,r.ta,r.color,r.math,r.str);}catch(e){return null;}
 };
 const constAst=(n,depth)=>{
  depth=depth||0;if(!n||depth>10)return undefined;
  switch(n.type){
   case 'Num':case 'Str':case 'Bool':return n.v;
   case 'Color':{const v=evalConst(genExpr(n));return v===null?undefined:v;}
   case 'Unary':{const v=constAst(n.arg,depth+1);return n.op==='-'&&typeof v==='number'?-v:n.op==='+'&&typeof v==='number'?v:undefined;}
   case 'Binary':{const l=constAst(n.l,depth+1),r=constAst(n.r,depth+1);if(l===undefined||r===undefined)return undefined;
    if(n.op==='+'&&(typeof l==='string'||typeof r==='string'))return String(l)+String(r);
    if(typeof l!=='number'||typeof r!=='number')return undefined;
    return n.op==='+'?l+r:n.op==='-'?l-r:n.op==='*'?l*r:n.op==='/'&&r!==0?l/r:undefined;}
   case 'Ident':{const g=gdecl.get(n.name);return g&&g.init&&g.kind!=='var'?constAst(g.init,depth+1):g&&g.init?constAst(g.init,depth+1):undefined;}
   case 'Member':{const d=dotted(n);if(!d||!(d in CONSTS)||lookup(d.split('.')[0]))return undefined;const v=evalConst(CONSTS[d]);return v===null?undefined:v;}
   case 'Call':{const d=dotted(n.callee);if(d!=='color.new'&&d!=='color.rgb'&&d!=='timestamp')return undefined;
    const args=n.args.filter(x=>!x.name).map(x=>constAst(x.value,depth+1));if(args.some(x=>x===undefined))return undefined;
    try{const r=rtInfo();return d==='timestamp'?r.timestamp(...args):d==='color.new'?r.color.new(...args):r.color.rgb(...args);}catch(e){return undefined;}}
   default:return undefined;
  }
 };
 const isConst=n=>{
  if(!n)return false;
  switch(n.type){
   case 'Num':case 'Str':case 'Bool':case 'Color':return true;
   case 'Unary':return isConst(n.arg);
   case 'Member':{const d=dotted(n);return !!d&&d in CONSTS&&!lookup(d.split('.')[0])&&!/\$R|\$ta|bi/.test(CONSTS[d]);}
   case 'Call':{const d=dotted(n.callee);return (d==='color.new'||d==='color.rgb')&&n.args.every(a=>isConst(a.value));}
  }
  return false;
 };
 function resolveArgs(dn,node,sig,line){
  const names=sig?sig.split(','):null,res=[];let pos=0;
  for(const a of node.args){
   if(a.name){
    if(a.name==='force_overlay'&&a.value&&a.value.type==='Bool'&&a.value.v===true){meta.forceOverlay=true;if(names&&names.indexOf('force_overlay')>=0){res[names.indexOf('force_overlay')]=a.value;}continue;}
    if(a.name==='transp'&&names&&names.indexOf('transp')<0){res.transp=a.value;continue;}
    if(a.name==='options'&&names&&names.indexOf('options')<0){res.options=a.value;continue;}
    if(a.name==='resolution'&&(dn==='study'||dn==='indicator'))continue;
    if(a.name==='force_overlay'||a.name==='ignore_invalid_timeframe'||a.name==='ignore_invalid_symbol'&&!names)continue;   // no effect in this engine
    if(!names){err(line,l10n("ui.3b4f4f3b1134",{p0:(dn),p1:(a.name)}));continue;}
    const k=names.indexOf(a.name);
    if(k<0){if(a.name==='force_overlay'||a.name==='ignore_invalid_timeframe')continue;err(line,l10n("ui.80b8625631e9",{p0:(dn),p1:(a.name)}));continue;}
    res[k]=a.value;
   }else res[pos++]=a.value;
  }
  return res;
 }
 const J=n=>n?genExpr(n):'undefined';
 const trim=a=>{while(a.length&&a[a.length-1]==='undefined')a.pop();return a;};
 // ---- identifiers & members
 function genIdent(n){
  const v=lookup(n.name);
  if(v)return v.js;
  if(n.name==='na')return 'NaN';
  if(n.name in SERIES_VARS)return SERIES_VARS[n.name]+'[bi]';
  if(Object.hasOwn(LEGACY_VARS,n.name)&&!userFuncs.has(n.name))return LEGACY_VARS[n.name];
  if(Object.hasOwn(LEGACY_BARE,n.name)&&!userFuncs.has(n.name))return LEGACY_BARE[n.name];
  if(n.name==='bar_index')return 'bi';
  if(n.name==='last_bar_index')return '($N-1)';
  if(n.name==='time_close')return '($T[bi]+$R.tf.seconds*1000)';
  if(n.name==='time_tradingday')return '$R.tradingDay($T[bi])';
  if(n.name==='timenow')return 'Date.now()';
  if(n.name==='last_bar_time')return '$T[$N-1]';
  if(CAL.includes(n.name))return `$R.cal.${n.name}($T[bi])`;
  if(userFuncs.has(n.name)){err(n.line,l10n("ui.ee2a36444790",{p0:(n.name)}));return 'NaN';}
  err(n.line,l10n("ui.7a2c9c8959a7",{p0:(n.name)}));return 'NaN';
 }
 function genMember(n){
  const d=dotted(n);
  if(d&&d in CONSTS)return CONSTS[d];
  if(d){
   const root=d.split('.')[0];
   if(!lookup(root)){
    const parts=d.split('.');
    if(enums.has(parts[0])&&parts.length===2&&enums.get(parts[0]).some(f=>f.name===parts[1]))return Q(d);
    if(d in CONSTS)return CONSTS[d];
    if(UNSUP[root]){err(n.line,UNSUP[root]+` (${d})`);return 'NaN';}
    err(n.line,l10n("ui.81fd4cc18158",{p0:(d)}));return 'NaN';
   }
  }
  return `$R.fld(${genExpr(n.obj)},${Q(n.prop)})`;
 }
 function pureGlobal(n){
  switch(n.type){
   case 'Num':case 'Str':case 'Bool':return true;
   case 'Ident':{const v=lookup(n.name);return v?!!v.global:(n.name in SERIES_VARS||n.name==='bar_index');}
   case 'Unary':return pureGlobal(n.arg);
   case 'Binary':return pureGlobal(n.l)&&pureGlobal(n.r);
   case 'Ternary':return pureGlobal(n.cond)&&pureGlobal(n.a)&&pureGlobal(n.b);
   case 'Index':return pureGlobal(n.obj)&&pureGlobal(n.idx);
   case 'Member':{const d=dotted(n);if(d&&d in CONSTS&&!lookup(d.split('.')[0]))return false;return pureGlobal(n.obj);}
   default:return false;
  }
 }
 // Pine v6: a bool is never na (an na bool is false). Variables declared bool (or initialised with a boolean expression) are coerced on declaration, assignment and history reads.
 const isBoolVar=n=>{if(!n||n.type!=='Ident')return false;const v=lookup(n.name);return !!(v&&v.bool);};
 function isBoolExpr(n){
  if(!n)return false;
  if(n.type==='Bool')return true;
  if(n.type==='Unary')return n.op==='not';
  if(n.type==='Binary')return /^(and|or|==|!=|<|>|<=|>=)$/.test(n.op);
  if(n.type==='Ternary')return isBoolExpr(n.a)&&isBoolExpr(n.b);
  if(n.type==='Ident')return isBoolVar(n);
  return false;
 }
 function genIndex(n){
  const o=n.obj,idx=n.idx;
  return o.type==='Ident'&&isBoolVar(o)?`(!!${genIndex0(n)})`:genIndex0(n);
 }
 function genIndex0(n){
  const o=n.obj,idx=n.idx;
  const lit=idx.type==='Num'&&Number.isInteger(idx.v)&&idx.v>=0?idx.v:null;
  const nj=lit===null?genExpr(idx):String(lit);
  if(o.type==='Ident'){
   const v=lookup(o.name);
   if(v){
    if(!v.global){
     if(lit===0)return v.js;
     if(v.lid)return `$R.hl($s.R${v.lid},${nj},${v.js})`;   // function / block local: value at the end of the previous bars
     // parameter: the values the call site passed on earlier bars. They are recorded once per CALL when the function starts (not where p[n] is written), so a p[n] inside an if / else branch
     // that runs only on some bars still sees the value of the previous bar (Pine keeps a parameter's history for every call, not for every evaluation of the expression)
     if(v.param&&curFnHist){let h=curFnHist.get(o.name);if(!h){h={id:nid(),max:0,dyn:false};curFnHist.set(o.name,h);}if(lit!==null)h.max=Math.max(h.max,lit);else h.dyn=true;return `$ta.lagr(${st(h.id)},${nj})`;}
     return `$ta.lagv(${st(nid())},${v.js},${nj})`;
    }
    if(lit===0)return v.js;
    const h='$H_'+v.js;histVars.add(v.js);
    return lit!==null?`(bi>=${lit}?${h}[bi-${lit}]:NaN)`:`$hist(${h},bi,${nj},${v.js})`;
   }
   if(o.name in SERIES_VARS){
    if(lit===0)return SERIES_VARS[o.name]+'[bi]';
    return lit!==null?`(bi>=${lit}?${SERIES_VARS[o.name]}[bi-${lit}]:NaN)`:`$hist(${SERIES_VARS[o.name]},bi,${nj})`;
   }
   if(o.name==='bar_index')return lit!==null?`(bi>=${lit}?bi-${lit}:NaN)`:`(bi-(${nj})>=0?bi-(${nj}):NaN)`;
   if(o.name==='na')return 'NaN';
  }
  // pure expression over global variables / built-in series (udt.field[n], (a+b)[n]): recorded at the end of every bar, so it is right even when this site runs conditionally
  if(secDepth===0&&pureGlobal(o)){
   const key=genExpr(o);let nm=exprHist.get(key);
   if(!nm){nm='$E'+nid();exprHist.set(key,nm);prelude.push(`let ${nm}=NaN;`);exprCommit.push(`${nm}=${key};`);histVars.add(nm);}
   return `$hist($H_${nm},bi,${nj},${key})`;
  }
  // anything else (a call result, an expression, a UDT field ...): its own values of the previous bars, kept per call site
  return `$ta.lagv(${st(nid())},${genExpr(o)},${nj})`;
 }
 // ---- inputs
 let secMute=0,curTop=-1;
 const inputMemo=new Map();   // AST node -> generated JS (a statement regenerated for a request.security context must not add a second input)
 function genInput(kind,node,dn){
  if(inputMemo.has(node))return inputMemo.get(node);
  const r=genInput0(kind,node,dn);inputMemo.set(node,r);return r;
 }
 function genInput0(kind,node,dn){
  const line=node.line,legacy=kind==='legacy';
  let a=resolveArgs(dn,node,INPUT_SIG[kind],line);
  if(kind==='int'||kind==='float'||kind==='string'||kind==='timeframe'||kind==='session'){}
  // options overload for int/float: 3rd positional arg is an array literal
  let opt=null;
  const optVal=i=>{
   let n=i;if(n&&n.type==='Ident'){const g=gdecl.get(n.name);if(g&&g.init&&['Str','Num'].includes(g.init.type))n=g.init;}
   const v=cStr(n)!==undefined?cStr(n):cNum(n);
   return v!==undefined?v:constAst(i);
  };
  const getOpt=n=>n&&n.type==='Tuple'?n.items.map(optVal):null;
  let minv,maxv,stepv,optNode;
  if(kind==='int'||kind==='float'){
   if(a[2]&&a[2].type==='Tuple'){optNode=a[2];a[5]=a[3];a[2]=undefined;a[3]=undefined;}
   minv=cNum(a[2]);maxv=cNum(a[3]);stepv=cNum(a[4]);
  }
  if(kind==='string'||kind==='timeframe'||kind==='session')optNode=a[2];
   if(!optNode&&a.options)optNode=a.options;
  if(legacy){optNode=a[6];minv=cNum(a[3]);maxv=cNum(a[4]);stepv=cNum(a[5]);}
  opt=getOpt(optNode);
  const def=a[0];let type=kind,defJs;
  if(legacy){
   const tn=a[2]&&dotted(a[2]);
   if(tn&&/input\.(\w+)/.test(tn))type=/input\.(\w+)/.exec(tn)[1];
   else if(def&&def.type==='Bool')type='bool';else if(def&&def.type==='Num')type=Number.isInteger(def.v)?'int':'float';
   else if(def&&def.type==='Str')type='string';else if(def&&def.type==='Color')type='color';
   else if(def&&def.type==='Ident'&&def.name in SERIES_VARS)type='source';else type='float';
   if(type==='integer')type='int';
  }
  if(!def){err(line,l10n("ui.dd8b2653de2b",{p0:(dn)}));return 'NaN';}
  if(type==='source'){defJs=Q(def.type==='Ident'&&def.name in SERIES_VARS?def.name:'close');}
  else defJs=genExpr(def);
  let key=declName||cStr(a[1]);declName=null;
  key=String(key||'').replace(/[^A-Za-z0-9_\u0080-￿]+/g,'_').replace(/^_+|_+$/g,'')||('input'+(meta.inputs.length+1));
  let k2=key,c=2;while(usedKeys.has(k2))k2=key+'_'+(c++);key=k2;usedKeys.add(key);
  let defNode=def;if(def.type==='Ident'){const g=gdecl.get(def.name);if(g&&g.init&&['Str','Num','Bool','Color'].includes(g.init.type))defNode=g.init;}
  let dflt=type==='source'?JSON.parse(defJs):evalConst(defNode===def?defJs:genExpr(defNode));
  if((dflt===null||dflt===undefined)&&type!=='source'){const cv=constAst(def);if(cv!==undefined)dflt=cv;}
  const ent={key,type,default:dflt,title:cStr(a[1])||key};
  const tt=kind==='source'||kind==='color'||kind==='bool'?cStr(a[2]):kind==='string'||kind==='timeframe'||kind==='session'?cStr(a[3]):kind==='int'||kind==='float'?cStr(a[5]):cStr(a[7]);
  const grp=cStr(a[kind==='bool'||kind==='color'?4:kind==='source'?4:kind==='string'||kind==='timeframe'||kind==='session'?5:kind==='int'||kind==='float'?7:9]);
  if(tt)ent.tooltip=tt;if(grp)ent.group=grp;
  // 3.2.92: inline= (inputs with the same inline id and group share one settings row); the value is passed on, nothing else changes
  const inl=cStr(a[kind==='bool'||kind==='color'||kind==='source'?3:kind==='string'||kind==='timeframe'||kind==='session'?4:kind==='int'||kind==='float'?6:8]);if(inl)ent.inline=inl;
  if(minv!==undefined)ent.min=minv;if(maxv!==undefined)ent.max=maxv;if(stepv!==undefined)ent.step=stepv;
  if(opt)ent.options=opt;
  meta.inputs.push(ent);
  const ref='$in_'+key.replace(/[^A-Za-z0-9_$]/g,'_');
  prelude.push(`let ${ref};`);
  // input.time / input.price with confirm=true: TradingView asks the user to click the point on the chart; here an unset (or off-chart) default becomes a point on the recent bars
  const anchorKind=(dn==='input.time'||dn==='input.price')&&cBool(a[8])===true?dn.slice(6):null;
  const val=anchorKind?`(${ref}!==undefined?${ref}:(${ref}=$R.inpAnchor(env.inputs,${Q(key)},${defJs},${Q(anchorKind)},${anchorKind==='time'?anchorSeq++:-1})))`
   :`(${ref}!==undefined?${ref}:(${ref}=$R.inp(env.inputs,${Q(key)},${defJs},${Q(type)},${opt?Q(opt):'null'})))`;
  return type==='source'?`$R.ser(${val})[bi]`:val;
 }
 function genEnumInput(node,dn){
  if(inputMemo.has(node))return inputMemo.get(node);
  const r=genEnumInput0(node,dn);inputMemo.set(node,r);return r;
 }
 function genEnumInput0(node,dn){
  const line=node.line,a=resolveArgs(dn,node,'defval,title,options,tooltip,inline,group,confirm,display,active',line);
  const def=a[0],d=def&&dotted(def);
  if(!d){err(line,l10n("ui.3cb0ef12efa7"));return 'NaN';}
  const en=d.split('.')[0],fields=enums.get(en);
  if(!fields){err(line,l10n("ui.da3583dcc713",{p0:(en)}));return 'NaN';}
  let key=declName||cStr(a[1]);declName=null;
  key=String(key||'').replace(/[^A-Za-z0-9_\u0080-\uffff]+/g,'_').replace(/^_+|_+$/g,'')||('input'+(meta.inputs.length+1));
  let k2=key,c=2;while(usedKeys.has(k2))k2=key+'_'+(c++);key=k2;usedKeys.add(key);
  const values=fields.map(f=>en+'.'+f.name),ent={key,type:'string',default:d,title:cStr(a[1])||key,options:fields.map(f=>({label:f.title,value:en+'.'+f.name}))};
  if(cStr(a[5]))ent.group=cStr(a[5]);if(cStr(a[3]))ent.tooltip=cStr(a[3]);
  meta.inputs.push(ent);
  const ref='$in_'+key.replace(/[^A-Za-z0-9_$]/g,'_');
  prelude.push(`const ${ref}=$R.inp(env.inputs,${Q(key)},${Q(d)},"string",${Q(values)});`);
  return ref;
 }
 function genUdtNew(tn,node){
  const u=udts.get(tn),a=resolveArgs(tn+'.new',node,u.fields.map(f=>f.name).join(','),node.line);
  return `$T_${tn}(${trim(Array.from(a,J)).join(',')})`;
 }
 // ---- plot family
 function genOutput(name,node){
  if(name==='fill'){   // gradient overload fill(p1, p2, top_value, bottom_value, top_color, bottom_color[, title ...]): positional values must not be read as colour / title
   const pos=node.args.filter(x=>!x.name).length,G=['plot1','plot2','top_value','bottom_value','top_color','bottom_color','title','editable','fillgaps','display'];
   if(pos>=6||node.args.some(x=>x.name&&/^(top|bottom)_(value|color)$/.test(x.name))){let k=0;node={...node,args:node.args.map(x=>x.name||k>=G.length?x:{...x,name:G[k++]})};}
  }
  const line=node.line,a=resolveArgs(name,node,PLOT_SIG[name],line);
  const fo=i=>a[i]&&a[i].type==='Bool'&&a[i].v===true;   // per-call force_overlay=true (draw on the price chart although the script has its own pane)
  if(a.transp){const at={plot:[2],plotshape:[4],plotchar:[4],bgcolor:[0],barcolor:[0],fill:[2],hline:[2],plotarrow:[2,3],plotcandle:[5]}[name]||[];for(const i of at)a[i]={type:'Call',callee:{type:'Member',obj:{type:'Ident',name:'color',line},prop:'new',line},args:[{name:null,value:a[i]||{type:'Color',v:'#2962ff',line}},{name:null,value:a.transp}],line};}
  const id=nid();
  const optsOf=(pairs)=>'{'+pairs.filter(p=>p[1]!==undefined).map(p=>p[0]+':'+p[1]).join(',')+'}';
  switch(name){
   case 'plot':{
    const h='$pl'+id;prelude.push(`const ${h}=$R.newPlot();`);
    const cst=isConst(a[2]);
    const o=optsOf([['title',a[1]&&J(a[1])],['width',a[3]&&J(a[3])],['style',a[4]&&J(a[4])],['offset',a[7]&&J(a[7])],['display',a[11]&&J(a[11])],['color',cst?J(a[2]):undefined],['fo',fo(14)?'true':undefined]]);
    return `$R.pv(${h},${J(a[0])},${a[2]&&!cst?J(a[2]):'undefined'},${h}.o||(${h}.o=${o}))`;
   }
   case 'hline':{
    const h='$hl'+id;prelude.push(`const ${h}=$R.newHline();`);
    const o=optsOf([['title',a[1]&&J(a[1])],['color',a[2]&&J(a[2])],['style',a[3]&&J(a[3])],['width',a[4]&&J(a[4])]]);
    return `(${h}.price=${J(a[0])},${h}.o||(${h}.o=${o}),${h})`;
   }
   case 'fill':{
    const h='$fl'+id;prelude.push(`const ${h}=$R.newFill();`);
    const fo=a[7]?`{display:${J(a[7])}}`:'undefined';
    // a numeric 4th positional argument is the v4-style transp (v6 would reject a number as title); v4 scripts default to transparency 90
    const trn=oldVer?'90':'undefined',tt=a[3]?J(a[3]):'undefined';
    if(a[8]||a[9]||a[10]||a[11])return `$R.fillv(${h},${J(a[0])},${J(a[1])},undefined,${fo},{tv:${J(a[8])},bv:${J(a[9])},tc:${J(a[10])},bc:${J(a[11])}})`;
    return `$R.fillv(${h},${J(a[0])},${J(a[1])},${a[2]?J(a[2]):'undefined'},${fo},undefined,${tt},${trn})`;
   }
   case 'plotshape':case 'plotchar':{
    const h='$mk'+id;prelude.push(`const ${h}=$R.newMark();`);
    const ch=name==='plotchar'?(a[2]?J(a[2]):'"●"'):null;
    const o=optsOf([['position',a[3]?J(a[3]):'"above"'],['size',a[9]&&dotted(a[9])!=='size.auto'?J(a[9]):'"auto"'],['fo',fo(14)?'true':undefined],['text',cStr(a[6])!==undefined?Q(cStr(a[6])):undefined],
     name==='plotchar'?['chr',ch]:['shape',a[2]?J(a[2]):'"xcross"'],name==='plotchar'?['shape',`(${ch}==="●"?"circle":"char")`]:undefined].filter(Boolean));
    const tx=a[6]&&cStr(a[6])===undefined?J(a[6]):'undefined';
    return `($S=${J(a[0])},$S&&$S===$S?(${h}.o||(${h}.o=${o}),$R.madd(${h},$S,${a[4]?J(a[4]):'"#2962ff"'},${tx},${a[7]?J(a[7]):'undefined'},${a[5]?J(a[5]):'0'})):0)`;
   }
   case 'plotarrow':{
    const hu='$mk'+id+'u',hd='$mk'+id+'d';
    prelude.push(`const ${hu}=$R.newMark(),${hd}=$R.newMark();${hu}.o={shape:"arrowup",position:"below",size:"small"};${hd}.o={shape:"arrowdown",position:"above",size:"small"};`);
    return `($S=${J(a[0])},$S>0?$R.madd(${hu},$S,${a[2]?J(a[2]):'"#4caf50"'}):$S<0?$R.madd(${hd},$S,${a[3]?J(a[3]):'"#ff5252"'}):0)`;
   }
   case 'bgcolor':case 'barcolor':{
    const h='$bg'+id;prelude.push(`const ${h}=$R.${name==='bgcolor'?'newBg':'newBar'}();`);
    return `$R.bgv(${h},${J(a[0])},${name==='bgcolor'&&oldVer?'90':'undefined'},${name==='bgcolor'&&fo(6)?'true':'undefined'})`;
   }
   case 'plotcandle':case 'plotbar':{
    const h='$cd'+id;prelude.push(`const ${h}=$R.newCandle(${Q(name)});`);
    const opt=optsOf([['title',a[4]&&J(a[4])],['fo',name==='plotcandle'&&fo(13)||name==='plotbar'&&fo(11)?'true':undefined]]),candle=name==='plotcandle';
    return `$R.cdv(${h},${J(a[0])},${J(a[1])},${J(a[2])},${J(a[3])},${a[5]?J(a[5]):'undefined'},${candle&&a[6]?J(a[6]):'undefined'},${candle&&a[9]?J(a[9]):'undefined'},${opt})`;
   }
   case 'alertcondition':{
    const h='$al'+id;prelude.push(`const ${h}=$R.newAlert();`);
    return `(${h}.o||(${h}.o=${optsOf([['title',a[1]&&J(a[1])],['message',a[2]&&J(a[2])]])}),${h}.s[bi]=!!(${J(a[0])}))`;
   }
  }
 }
 // ---- request.security: the expression becomes a function of a sub-runtime that runs over the other symbol/timeframe's bars
 function genSecurity(node,lower){
  const line=node.line,a=resolveArgs('request.security',node,SIG['request.security'],line);
  if(!a[0]||!a[1]||!a[2]){err(line,l10n("ui.5d17468dc621"));return 'NaN';}
  const fname='$sec'+nid(),outerHist=new Set(histVars);histVars.clear();let usesLocals=false;secDepth++;
  const statefulOf=name=>{const g=gdecl.get(name);return !!g&&(assignedNames.has(name)||(!!g.names&&g.names.some(n=>assignedNames.has(n)))||(g.kind==='var'&&!g.inputLike));};
  const reachesState=()=>{
   const q=[],sn=new Set();walk(a[2],x=>{if(x.type==='Ident')q.push(x.name);});
   while(q.length){
    const nm=q.pop();if(sn.has(nm))continue;sn.add(nm);
    if(userFuncs.has(nm)&&!lookup(nm))continue;
    const v=lookup(nm);if(!v||!v.global)continue;
    const g=gdecl.get(nm);if(!g)continue;
    if(statefulOf(nm))return true;
    if(g.inputLike)continue;
    walk(g.init,x=>{if(x.type==='Ident')q.push(x.name);});
   }
   return false;
  };
  // Variables that change (var / :=) cannot be recomputed from their declaration alone. The statements that declare or assign them
  // (and everything those statements read) are regenerated inside the sub-runtime and run on every bar of the other timeframe, in source order:
  // statements before the request.security() call run before the expression, the ones after it run after it.
  const stateStmts=(pre,post,declNames)=>{
   const MUT=/^(push|pop|shift|unshift|insert|remove|clear|set|fill|sort|reverse|put|put_all|add_row|add_col|remove_row|remove_col|swap_rows|swap_columns|concat|truncate|delete|set_\w+)$/;
   const cand=nm=>{const v=scopes[0].get(nm);return !!v&&v.global&&!(userFuncs.has(nm)&&!lookup(nm))&&gdecl.has(nm);};
   const writes=s=>{const w=new Set();walk(s,x=>{
    if(x.type==='Decl')w.add(x.name);else if(x.type==='TupleDecl')x.names.forEach(n=>w.add(n));else if(x.type==='Assign')w.add(x.name);
    else if(x.type==='FieldAssign'&&x.target&&x.target.obj&&x.target.obj.type==='Ident')w.add(x.target.obj.name);
    else if(x.type==='Call'&&x.callee.type==='Member'&&MUT.test(x.callee.prop)){if(x.callee.obj.type==='Ident')w.add(x.callee.obj.name);const f0=x.args[0]&&x.args[0].value;if(f0&&f0.type==='Ident')w.add(f0.name);}
   });return w;};
   const hasSecurity=s=>{let h=false;walk(s,x=>{if(x.type==='Call'){const d=dotted(x.callee);if(d==='request.security'||d==='request.security_lower_tf'||d==='security')h=true;}});return h;};
   const C=new Set(),sel=new Set();
   walk(a[2],x=>{if(x.type==='Ident'&&cand(x.name))C.add(x.name);});
   for(let changed=true;changed;){
    changed=false;
    ast.body.forEach((s,i)=>{
     if(sel.has(i)||i===curTop||s.type==='FuncDef'||s.type==='TypeDef'||s.type==='EnumDef'||s.type==='Import'||hasSecurity(s))return;
     const w=writes(s);if(![...w].some(n=>C.has(n)))return;
     sel.add(i);changed=true;
     walk(s,x=>{if(x.type==='Ident'&&cand(x.name))C.add(x.name);});
    });
   }
   const savedScopes=scopes.splice(1),savedFD=funcDepth,s0=scopes[0],clone=new Map(s0),savedLine=curLine;
   const order=[...sel].sort((x,y)=>x-y);
   for(const i of order){const s=ast.body[i];if(s.type==='Decl'){clone.delete(s.name);declNames.add(s.name);}else if(s.type==='TupleDecl')s.names.forEach(n=>{clone.delete(n);declNames.add(n);});}
   scopes[0]=clone;funcDepth=0;secMute++;
   try{for(const i of order){const out=[];genStmt(ast.body[i],out,null);(i<curTop?pre:post).push(out.join(''));}}
   finally{secMute--;funcDepth=savedFD;scopes[0]=s0;scopes.push(...savedScopes);curLine=savedLine;}
  };
  const stMode=funcDepth===0&&reachesState(),preStmts=[],postStmts=[],stDecl=new Set();
  const depLines=[],localDecl=new Set(),seen=new Set(),fseen=new Set(),fdefs=[];
  const needFunc=name=>{
   if(fseen.has(name)||!funcText.has(name))return;fseen.add(name);
   const txt=funcText.get(name);fdefs.push(txt);
   for(const m of txt.matchAll(/\bf_(\w+)\(/g))needFunc(m[1]);
   // a global SERIES value the function reads (e.g. src = input.source(close), or close-derived variables) must be recomputed inside the sub-runtime on its own bars:
   // read from the outer script it would be frozen at the value of the first chart bar. Constants (inputs) and stateful globals keep being read from the outer script.
   const fa=funcAst.get(name);
   if(fa){
    const own=new Set((fa.params||[]).map(p=>p.name));
    walk(fa.body,x=>{if(x.type==='Decl')own.add(x.name);else if(x.type==='TupleDecl')x.names.forEach(n=>own.add(n));else if(x.type==='For'||x.type==='ForIn'){if(x.name)own.add(x.name);if(x.names)x.names.forEach(n=>own.add(n));if(x.key)own.add(x.key);if(x.val)own.add(x.val);}});
    walk(fa.body,x=>{if(x.type!=='Ident'||own.has(x.name))return;const v=scopes[0].get(x.name),g=gdecl.get(x.name);
     if(v&&v.global&&g&&g.kind==='plain'&&!g.names&&!g.inputLike&&!assignedNames.has(x.name)&&!(userFuncs.has(x.name)&&!lookup(x.name)))resolve(x.name);});
   }
  };
  const resolve=(name)=>{
   if(seen.has(name))return;seen.add(name);
   if(userFuncs.has(name)&&!lookup(name)){needFunc(name);return;}
   const v=lookup(name);if(!v)return;
   if(!v.global){usesLocals=true;return;}
   const g=gdecl.get(name);
   if(!g){err(line,l10n("ui.5deb37558f34")+name+l10n("ui.34c5c867b4b8"));return;}
   const stateful=g.kind==='var'||assignedNames.has(name)||(g.names&&g.names.some(n=>assignedNames.has(n)));
   if(g.inputLike&&!stateful)return; // constant for the whole run: read the outer variable
   if(stateful){
    err(line,l10n("ui.8b788ac3e7d5")+name+l10n("ui.4153cb46f8c6"));return;}
   walk(g.init,x=>{if(x.type==='Ident')resolve(x.name);});
   for(const n of g.names||[name])seen.add(n);
   const init=genExpr(g.init);
   if(g.names){g.names.forEach(n=>localDecl.add('v_'+n));depLines.push('['+g.names.map(n=>'v_'+n).join(',')+']='+init+';');}
   else{localDecl.add('v_'+name);depLines.push('v_'+name+'='+init+';');}
  };
  if(stMode)stateStmts(preStmts,postStmts,stDecl);
  else walk(a[2],x=>{if(x.type==='Ident')resolve(x.name);});
  stDecl.forEach(n=>localDecl.add('v_'+n));
  const expr=genExpr(a[2]);secDepth--;
  for(const m of (expr+preStmts.join('')+postStmts.join('')).matchAll(/\bf_(\w+)\(/g))needFunc(m[1]);
  const hv=[...histVars];histVars.clear();outerHist.forEach(x=>histVars.add(x));
  const text=[
   `function ${fname}($R){`,
   'const $N=$R.N,$O=$R.O,$H=$R.H,$LO=$R.L,$C=$R.C,$V=$R.V,$T=$R.T,$HL2=$R.HL2,$HLC3=$R.HLC3,$OHLC4=$R.OHLC4,$HLCC4=$R.HLCC4;',
   RT_ALIAS,
   'let bi=0,$first=0,$LN=0,$it=0,$S;const $s=[];',
   ...hv.map(j=>`const $H_${j}=new Array($N).fill(NaN);`),
   ...[...localDecl].map(j=>`let ${j}=NaN;`),
   ...fdefs,
   `return function(b){bi=b;$R.b(b);${depLines.join('')}${preStmts.join('')}const $r=${expr};${postStmts.join('')}${hv.map(j=>`$H_${j}[bi]=${j};`).join('')}return $r;};`,
   '}'
  ].join('\n');
  if(!usesLocals)funcs.push(text);
  const secFn=usesLocals?'('+text+')':fname;
  const tupleOf=n=>{if(!n)return 0;if(n.type==='Tuple')return n.items.length;if(n.type==='Call'&&n.callee.type==='Ident'&&funcAst.has(n.callee.name)){const b=funcAst.get(n.callee.name).body,t=b[b.length-1];return t&&t.type==='ExprStmt'?tupleOf(t.expr):0;}return 0;};
  const arity=tupleOf(a[2]);
  if(lower)return `$request.security_lower_tf(${[st(nid()),J(a[0]),J(a[1]),secFn,arity].join(',')})`;
  return `$request.security(${[st(nid()),J(a[0]),J(a[1]),secFn,a[3]?J(a[3]):'false',a[4]?J(a[4]):'false','false',arity].join(',')})`;
 }
 // ---- calls
 function userCall(f,node){
  let ovl=null;
  if(f.alts){const n=node.args.length,fit=f.alts.filter(x=>x.params.length>=n&&x.params.filter(p=>!p.def).length<=n),exact=fit.filter(x=>x.params.length===n);const cand=exact.length?exact:fit;if(cand.length>1)ovl=cand;f=cand[0]||f;}
  const names=f.params.map(p=>p.name),args=new Array(names.length).fill(undefined);let pos=0;
  for(const a of node.args){
   if(a.name){const k=names.indexOf(a.name);if(k<0)err(node.line,l10n("ui.00cc4d8949a8",{p0:(f.name),p1:(a.name)}));else args[k]=a.value;}
   else args[pos++]=a.value;
  }
  if(pos>names.length)err(node.line,l10n("ui.fb84074dc516",{p0:(f.name)}));
  if(ovl&&!node.args.some(a=>a.name))return `$R.ov([${ovl.map(x=>`[${Q(x.params.map(p=>normType(p.typ||'')))},${x.js}]`).join(',')}],${st(nid())},[${args.map(J).join(',')}])`;
  return `${f.js}(${[st(nid()),...trim(args.map(J))].join(',')})`;
 }
 function genCall(node){
  const c=node.callee,line=node.line;
  let dn=dotted(c);
  if(dn&&importAlias&&dn.startsWith(importAlias+'.')&&!lookup(importAlias))dn='ta.'+dn.slice(importAlias.length+1);
  if(secMute&&dn&&/^(plot|plotshape|plotchar|plotarrow|plotcandle|plotbar|hline|fill|bgcolor|barcolor|alertcondition|alert|strategy\..+|(label|line|box|table|linefill|polyline)\.(new|delete)|request\.security(_lower_tf)?)$/.test(dn))return 'NaN';   // nothing is drawn / traded in the other timeframe's context
  if(dn==='label.new'||dn==='line.new'||dn==='box.new'){
   const fo=node.args.find(x=>x.name==='force_overlay');if(fo&&fo.value&&fo.value.type==='Bool'&&fo.value.v===true)meta.forceOverlay=true;
   const pos=node.args.filter(x=>!x.name).map(x=>J(x.value)),named=node.args.filter(x=>x.name).map(x=>`${Q(x.name)}:${J(x.value)}`);
   return `$R.newx(${Q(dn.split('.')[0])},[${pos.join(',')}],{${named.join(',')}})`;
  }
  if(dn&&dn.endsWith('.new')&&udts.has(dn.slice(0,-4)))return genUdtNew(dn.slice(0,-4),node);
  if(dn&&dn.endsWith('.copy')&&udts.has(dn.slice(0,-5))&&!lookup(dn.slice(0,-5)))return `$R.copyObj(${J(node.args[0]&&node.args[0].value)})`;
  if(c.type==='Ident'){
   if(userFuncs.has(c.name))return userCall(userFuncs.get(c.name),node);
   if(lookup(c.name)&&!BUILTIN_CALLS.has(c.name)&&!LEGACY[c.name]){err(line,l10n("ui.66a904c419b3",{p0:(c.name)}));return 'NaN';}
  }else if(c.type==='Member'){
   const root=dn&&dn.split('.')[0];
   if(dn&&/^(line|box|label|linefill|polyline|table)\.all\.\w+$/.test(dn)){const args=node.args.map(x=>genExpr(x.value));return `$mc2(${[Q(c.prop),st(nid()),genExpr(c.obj),...args].join(',')})`;}
   const builtinFn=dn&&(()=>{const pp=dn.split('.');if(pp.length===2&&RT_NS.has(pp[0])){const r=rtInfo()[pp[0]];return !!(r&&typeof r[pp[1]]==='function');}return /^(input|strategy|chart\.point)\./.test(dn)||['ta.requestUpAndDownVolume','timeframe.change','timeframe.in_seconds','timeframe.from_seconds','request.security_lower_tf','math.sum'].includes(dn);})();
   if(!dn||(lookup(root)&&!builtinFn)||(!builtinFn&&dn.split('.').length===2&&root in SERIES_VARS&&userFuncs.has(c.prop))){ // method-call syntax on a value (also on a built-in series: close.myMethod())
    let args=node.args.map(x=>genExpr(x.value));
    // named arguments on the method form (tb.cell(0, 0, bgcolor = c, width = 3)) were applied by position; place them by the name the matching table / line / label / box function declares (its first parameter is the object itself)
    if(node.args.some(x=>x.name)){
     const nm=node.args.filter(x=>x.name).map(x=>x.name);
     for(const ns of ['table','line','label','box','linefill','polyline']){const sg=SIG[ns+'.'+c.prop];if(!sg)continue;const names=sg.split(',').slice(1);if(!nm.every(n=>names.includes(n)))continue;
      const out=[];let p=0;for(const x of node.args){if(x.name)out[names.indexOf(x.name)]=genExpr(x.value);else out[p++]=genExpr(x.value);}
      args=Array.from(out,v=>v===undefined?'undefined':v);break;}
    }
    return `$mc2(${[Q(c.prop),st(nid()),genExpr(c.obj),...args].join(',')})`;
   }
  }else{err(line,l10n("ui.1ecf5ec230c6"));return 'NaN';}
  if(!dn){err(line,l10n("ui.1ecf5ec230c6"));return 'NaN';}
  const root=dn.split('.')[0];
  if(UNSUP[root]&&!(root==='log'&&false)){err(line,UNSUP[root]+` (${dn})`);return 'NaN';}
  if(!dn.includes('.')&&LEGACY[dn])dn=LEGACY[dn];
  // ---- special forms
  switch(dn){
   case 'label':case 'line':case 'box':case 'table':case 'linefill':case 'polyline':return node.args.length?J(node.args[0].value):'NaN';
   case 'max_bars_back':return '0';
   case 'syminfo.ticker':return `$R.tickerPart(${node.args.length?J(node.args[0].value):'$R.sym.ticker'})`;
   case 'syminfo.tickerid':return node.args.length?J(node.args[0].value):'$R.sym.tickerid';
   case 'syminfo.prefix':return `$R.symPrefix(${node.args.length?J(node.args[0].value):'$R.sym.tickerid'})`;
   case 'time_close':{const a=resolveArgs(dn,node,'timeframe,session,timezone',line);return `$R.timeCloseFn(${trim([a[0],a[1],a[2]].map(J)).join(',')})`;}
   case 'indicator':case 'study':case 'library':{
    if(dn==='library')warn(line,l10n("ui.4ef692ed9523"));
    const a=resolveArgs(dn,node,PLOT_SIG.indicator,line);
    if(indicatorSeen)warn(line,l10n("ui.d3a712c25c66"));
    else{
     indicatorSeen=true;
     meta.name=cStr(a[0])||meta.name;meta.shortName=cStr(a[1])||meta.name;meta.overlay=cBool(a[2])===true;
     meta.scaleNone=!!a[5]&&(dotted(a[5])==='scale.none'||cStr(a[5])==='none');   // indicator(..., scale = scale.none): its drawings live on their own scale that fits them (not on the price scale)
     const mx=(n,d)=>Math.max(1,Math.min(500,cNum(n)||d));
     meta.maxBoxes=mx(a[12],50);meta.maxLines=mx(a[10],50);meta.maxLabels=mx(a[11],50);
    }
    return '0';
   }
   case 'strategy':{
    const a=resolveArgs(dn,node,STRATEGY_SIG,line);
    if(indicatorSeen)warn(line,l10n("ui.77089a65223c"));
    else{
     indicatorSeen=true;meta.kind='strategy';
     meta.name=cStr(a[0])||meta.name;meta.shortName=cStr(a[1])||meta.name;meta.overlay=cBool(a[2])===true;
     const mx=(n,d)=>Math.max(1,Math.min(500,cNum(n)||d));
     meta.maxBoxes=mx(a[25],50);meta.maxLines=mx(a[23],50);meta.maxLabels=mx(a[24],50);
     if(!meta.overlay)warn(line,l10n("ui.c29ed733aba3"));
     const o=[['title',a[0]],['pyramiding',a[6]],['default_qty_type',a[11]],['default_qty_value',a[12]],['initial_capital',a[13]],['currency',a[14]],['slippage',a[15]],['commission_type',a[16]],['commission_value',a[17]],['process_orders_on_close',a[18]]].filter(x=>x[1]).map(x=>x[0]+':'+J(x[1])).join(',');
     return '(bi===$first?$R.stratInit({'+o+'}):0)';
    }
    return '0';
   }
   case 'request.security':return genSecurity(node);
   case 'iff':{const a=node.args;if(a.length<3){err(line,l10n("ui.88cf5e8cb840"));return 'NaN';}return `(${J(a[0].value)}?${J(a[1].value)}:${J(a[2].value)})`;}
   case 'ta.requestUpAndDownVolume':{
    const a=resolveArgs(dn,node,'timeframe,ignore_invalid_symbol',line);
    return `$request.updown(${[st(nid()),a[0]?J(a[0]):'undefined'].join(',')})`;
   }
   case 'request.security_lower_tf':return genSecurity(node,true);
   case 'request.dividends':case 'request.earnings':case 'request.splits':case 'request.financial':case 'request.economic':case 'request.quandl':case 'request.seed':
    warn(line,dn+l10n("ui.4956175a2d92"));return 'NaN';
   case 'plot':case 'plotshape':case 'plotchar':case 'plotarrow':case 'hline':case 'fill':case 'bgcolor':case 'barcolor':case 'alertcondition':case 'plotcandle':case 'plotbar':
    return genOutput(dn,node);
   case 'alert':warn(line,l10n("ui.ad6202b189c0"));return '0';
   case 'input':return genInput('legacy',node,dn);
   case 'na':{const a=node.args;if(a.length&&isBoolVar(a[0].value))return 'false';   // v6: a bool is never na
    return a.length?`$isna(${J(a[0].value)})`:'NaN';}
   case 'nz':{const a=node.args;return `$nz(${trim(a.map(x=>J(x.value))).join(',')})`;}
   case 'int':return `Math.trunc(${J(node.args[0]&&node.args[0].value)})`;
   case 'float':return `(${J(node.args[0]&&node.args[0].value)})`;
   case 'bool':return `(!!(${J(node.args[0]&&node.args[0].value)}))`;
   case 'string':return `$R.fmtNum(${J(node.args[0]&&node.args[0].value)})`;
   case 'color':return `(${J(node.args[0]&&node.args[0].value)})`;
   case 'time':{const a=resolveArgs(dn,node,SIG.time,line);return `$R.timeFn(${trim([a[0],a[1],a[2],a[3]].map(J)).join(',')})`;}
   case 'timestamp':return `$R.timestamp(${node.args.map(x=>J(x.value)).join(',')})`;
   case 'year':case 'month':case 'dayofmonth':case 'dayofweek':case 'hour':case 'minute':case 'second':case 'weekofyear':
    return `$R.cal.${dn}(${node.args.length?trim(node.args.map(x=>J(x.value))).join(','):'$T[bi]'})`;
   case 'timeframe.change':return `$R.tfChange(${st(nid())},${node.args[0]?J(node.args[0].value):'""'})`;
   case 'timeframe.in_seconds':return `$R.tfSec(${node.args[0]?J(node.args[0].value):'""'})`;
   case 'timeframe.from_seconds':return `$R.tfFromSec(${J(node.args[0]&&node.args[0].value)})`;
  }
  if(dn.startsWith('input.')){
   const k=dn.slice(6);
   if(k==='enum')return genEnumInput(node,dn);
   if(INPUT_ALIAS[k])return genInput(INPUT_ALIAS[k],node,dn);
   if(INPUT_SIG[k]&&k!=='legacy')return genInput(k,node,dn);
   err(line,l10n("ui.90bd9cc3883c",{p0:(dn)}));return 'NaN';
  }
  const sm=/^strategy\.(opentrades|closedtrades)\.(\w+)$/.exec(dn);
  if(sm){
   const fn=(sm[1]==='opentrades'?'ot_':'ct_')+sm[2];
   if(typeof rtInfo().strategy[fn]!=='function'){err(line,l10n("ui.1863c9040c00",{p0:(dn)}));return 'NaN';}
   return `$strategy.${fn}(${trim(node.args.map(x=>J(x.value))).join(',')})`;
  }
  if(dn.startsWith('strategy.risk.'))return '0';
  if(dn.startsWith('chart.point.')){
   const fn=dn.slice(12);
   if(typeof rtInfo().point[fn]!=='function'){err(line,l10n("ui.1863c9040c00",{p0:(dn)}));return 'NaN';}
   return `$point.${fn}(${trim(node.args.map(x=>J(x.value))).join(',')})`;
  }
  const parts=dn.split('.');
  if(parts.length===2&&(RT_NS.has(parts[0])||dn==='math.sum')){
   let ns=parts[0],fn=parts[1];
   if(dn==='math.sum'){ns='ta';fn='sum';}
   const rt=rtInfo();
   if(!rt[ns]||typeof rt[ns][fn]!=='function'){err(line,l10n("ui.1863c9040c00",{p0:(dn)}));return 'NaN';}
   let sig=SIG[dn];
   if(!sig&&ns==='ta')sig='source,length,a3,a4';
   let a=resolveArgs(dn,node,sig,line);
   if(ns==='ta'){
    const defsrc={highest:'$H',highestbars:'$H',lowest:'$LO',lowestbars:'$LO'}[fn];
    if(defsrc&&a.length===1&&node.args[0].name==null){a=[undefined,a[0]];var pre=[defsrc+'[bi]'];}
    if((fn==='pivothigh'||fn==='pivotlow')&&a.length===2){a=[undefined,a[0],a[1]];var pre=[(fn==='pivothigh'?'$H':'$LO')+'[bi]'];}
    if(fn==='atr'||fn==='tr'){
     if(fn==='tr')return `$ta.tr(${a[0]?J(a[0]):'false'})`;
    }
    if(fn==='supertrend'){}
    const args=Array.from(a,J);if(pre&&args[0]==='undefined')args[0]=pre[0];
    const taJs=`$ta.${fn}(${[st(nid()),...trim(args)].join(',')})`;
    // inside the right operand of and / or the call is evaluated BEFORE the condition (see genExpr 'and'): a ta.* function must run on every bar to keep its window / state
    if(taHoist){const t='$h'+nid();taHoist.push([t,taJs]);prelude.push(`let ${t}=NaN;`);return t;}
    return taJs;
   }
   if(ns==='strategy'){const wi=sig?sig.split(',').indexOf('when'):-1;if(wi>=0&&a[wi]){const args=Array.from(a,J);args[wi]='undefined';return `(${J(a[wi])}?$strategy.${fn}(${trim(args).join(',')}):0)`;}}
   return `$${ns}.${fn}(${trim(Array.from(a,J)).join(',')})`;
  }
  if(UNSUP[root])err(line,UNSUP[root]);
  else err(line,l10n("ui.d51bd6c51c55",{p0:(dn)}));
  return 'NaN';
 }
 // ---- expressions
 function genExpr(n){
  switch(n.type){
   case 'Num':return String(n.v);
   case 'Str':return Q(n.v);
   case 'Bool':return String(n.v);
   case 'Color':return Q(n.v);
   case 'Ident':return genIdent(n);
   case 'Unary':{const a=genExpr(n.arg);return n.op==='not'?`(!${a})`:`(${n.op}${a})`;}
   case 'Binary':{
    const lazy=n.op==='and'||n.op==='or',outerHoist=taHoist,mine=lazy&&!outerHoist?[]:null;
    const l=genExpr(n.l);
    // Pine v6 evaluates `a and b` lazily, but the ta.* functions in b still have to see every bar (TradingView computes them from the series history, e.g. ta.highest(length)): they are evaluated first
    if(mine)taHoist=mine;
    let r;try{r=genExpr(n.r);}finally{if(mine)taHoist=null;}
    const pre=mine&&mine.length?mine.map(x=>`${x[0]}=${x[1]}`).join(',')+',':'';
    switch(n.op){
     case 'and':return `(${pre}!!${l}&&!!${r})`;
     case 'or':return `(${pre}!!${l}||!!${r})`;
     case '==':return `(${l}===${r})`;
     case '!=':return `$ne(${l},${r})`;
     case '/':return `$R.div(${l},${r})`;
     case '%':return `$R.mod(${l},${r})`;
     default:return `(${l}${n.op}${r})`;
    }
   }
   case 'Ternary':return `(${genExpr(n.cond)}?${genExpr(n.a)}:${genExpr(n.b)})`;
   case 'Index':return genIndex(n);
   case 'Member':return genMember(n);
   case 'Call':return genCall(n);
   case 'Tuple':return `[${n.items.map(genExpr).join(',')}]`;
   case 'If':case 'Switch':case 'For':case 'ForIn':case 'While':{
    const out=[],sv=taHoist;taHoist=null;try{genStmt(n,out,'ret');}finally{taHoist=sv;}   // statements inside keep their own (conditional) evaluation
    return `(()=>{${out.join('\n')}})()`;
   }
  }
  err(n.line,l10n("ui.e5444d4eb3fe")+n.type);return 'NaN';
 }
 // ---- statements
 const tailOf=(tail,v)=>tail==='ret'?`return ${v};`:`${tail.set}=${v};`;
 function genBlock(stmts,out,tail){
  scopes.push(new Map());
  stmts.forEach((s,i)=>genStmt(s,out,i===stmts.length-1?tail:null));
  scopes.pop();
 }
 const isGlobalScope=()=>funcDepth===0&&scopes.length===1;
 function genStmt(s,out,tail){
  curLine=s.line;
  if(s.line)out.push(`$LN=${s.line};`);
  switch(s.type){
   case 'TypeDef':{
    if(udts.has(s.name)){err(s.line,l10n("ui.51b220f8d585",{p0:(s.name)}));return;}
    udts.set(s.name,s);
    const defs=s.fields.map(f=>{const dflt=f.def?genExpr(f.def):/^bool$/.test(f.typ)?'false':'NaN';return `${Q(f.name)}:a_${f.name}===undefined?${dflt}:a_${f.name}`;});
    funcs.push(`function $T_${s.name}(${s.fields.map(f=>'a_'+f.name).join(',')}){return {_t:${Q(s.name)},${defs.join(',')}};}`);
    return;
   }
   case 'EnumDef':enums.set(s.name,s.fields);return;
   case 'FieldAssign':{
    const o=genExpr(s.target.obj),k=Q(s.target.prop),val=genExpr(s.value);
    const e=s.op===':='?`$R.setf(${o},${k},${val})`:`$R.setf(${o},${k},$R.fld(${o},${k})${s.op[0]}(${val}))`;
    out.push(tail?tailOf(tail,e):e+';');return;
   }
   case 'Import':{
    if(s.alias)importAlias=s.alias;
    warn(s.line,l10n("ui.29b5c5a04364",{p0:(s.lib)}));
    return;
   }
   case 'Decl':{
    const isVar=s.kind==='var'||s.kind==='varip';
    declName=s.name;let init=genExpr(s.init);declName=null;
    const isB=(s.typ&&normType(s.typ)==='bool'&&!/[\[<]/.test(String(s.typ)))||(!s.typ&&isBoolExpr(s.init));
    if(isB&&!isBoolExpr(s.init))init=`(!!${init})`;
    // a collection declared with its type and set to na (`array<float> a = na`, `float[] b = na`) is an empty collection: methods on it work
    if(s.typ&&s.init.type==='Ident'&&s.init.name==='na'&&!lookup('na')){const ct=normType(s.typ);if(ct==='array')init='$array.nav()';else if(ct==='map')init='$map.new()';else if(ct==='matrix')init='$matrix.new(0,0)';}
    const scope=scopes[scopes.length-1];
    if(scope.has(s.name)&&isGlobalScope()&&s.name!=='_'){err(s.line,l10n("ui.aab65767173e",{p0:(s.name)}));}
    if(isGlobalScope()){
     const js='v_'+s.name;if(!declaredGlobals.has(js)){declaredGlobals.add(js);globals.push(`let ${js}=NaN;`);}scope.set(s.name,{js,global:true,bool:isB});gdecl.set(s.name,{init:s.init,kind:isVar?'var':'plain',inputLike:isInputInit(s.init)});
     out.push(isVar?`if(bi===$first){${js}=${init};}`:`${js}=${init};`);
     if(tail)out.push(tailOf(tail,js));
    }else if(isVar){
     const id=nid(),js=`$s.v${id}`,lid=allIdx.has(s.name)?id:0;scope.set(s.name,{js,global:false,lid,bool:isB});
     if(lid)out.push(`$R.hpush($s,${lid});`);
     out.push(`if(!$s.i${id}){$s.i${id}=1;${js}=${init};}`);
     if(lid)out.push(`$s.C${lid}=${js};`);
     if(tail)out.push(tailOf(tail,js));
    }else{
     const id=nid(),js=`v_${s.name}$${id}`,lid=allIdx.has(s.name)?id:0;scope.set(s.name,{js,global:false,lid,bool:isB});
     if(lid)out.push(`$R.hpush($s,${lid});`);
     out.push(`let ${js}=${init};`);
     if(lid)out.push(`$s.C${lid}=${js};`);
     if(tail)out.push(tailOf(tail,js));
    }
    return;
   }
   case 'TupleDecl':{
    const init=genExpr(s.init),scope=scopes[scopes.length-1];
    if(isGlobalScope()){
     const js=s.names.map(n=>'v_'+n);js.forEach(j=>{if(!declaredGlobals.has(j)){declaredGlobals.add(j);globals.push(`let ${j}=NaN;`);}});
     s.names.forEach((n,i)=>{scope.set(n,{js:js[i],global:true});gdecl.set(n,{init:s.init,kind:'tuple',names:s.names,inputLike:false});});
     out.push(`[${js.join(',')}]=$R.tup(${init},${js.length});`);
    }else{
     const ids=s.names.map(()=>nid()),js=s.names.map((n,i)=>`v_${n}$${ids[i]}`);s.names.forEach((n,i)=>scope.set(n,{js:js[i],global:false,lid:allIdx.has(n)?ids[i]:0}));
     s.names.forEach((n,i)=>{if(allIdx.has(n))out.push(`$R.hpush($s,${ids[i]});`);});
     out.push(`let [${js.join(',')}]=$R.tup(${init},${js.length});`);
     s.names.forEach((n,i)=>{if(allIdx.has(n))out.push(`$s.C${ids[i]}=${js[i]};`);});
    }
    return;
   }
   case 'Assign':{
    const v=lookup(s.name);
    if(!v){err(s.line,l10n("ui.1768c70a9e61",{p0:(s.name)}));return;}
    let val=genExpr(s.value);
    if(v.bool&&s.op===':='&&!isBoolExpr(s.value))val=`(!!${val})`;   // v6: an na assigned to a bool is false
    out.push(s.op===':='?`${v.js}=${val};`:`${v.js}=${v.js}${s.op[0]}(${val});`);
    if(v.lid)out.push(`$s.C${v.lid}=${v.js};`);
    if(tail)out.push(tailOf(tail,v.js));
    return;
   }
   case 'ExprStmt':{
    const e=genExpr(s.expr);
    out.push(tail?tailOf(tail,e):e+';');
    return;
   }
   case 'If':{
    out.push(`if(${genExpr(s.cond)}){`);genBlock(s.then,out,tail);
    if(s.else){out.push('}else{');genBlock(s.else,out,tail);}
    out.push('}');
    return;
   }
   case 'Switch':{
    const id=nid(),sw=`$sw${id}`;
    out.push('{');
    if(s.subject)out.push(`const ${sw}=${genExpr(s.subject)};`);
    s.cases.forEach((c,i)=>{
     const t=genExpr(c.test);
     out.push(`${i?'else ':''}if(${s.subject?`${sw}===${t}`:t}){`);genBlock(c.body,out,tail);out.push('}');
    });
    if(s.default){out.push(s.cases.length?'else{':'{');genBlock(s.default,out,tail);out.push('}');}
    out.push('}');
    return;
   }
   case 'For':case 'ForIn':case 'While':{
    const id=nid();let rv=null;
    out.push('{');
    let inner=null;
    if(tail){rv=`$rv${id}`;out.push(`let ${rv}=NaN;`);inner={set:rv};}
    scopes.push(new Map());
    if(s.type==='For'){
     const f=`$f${id}`,t=`$t${id}`,b=`$b${id}`,jv=`v_${s.name}$${nid()}`;
     out.push(`const ${f}=${genExpr(s.from)},${t}=${genExpr(s.to)},${b}=${s.by?`(${f}<=${t}?1:-1)*Math.abs(${genExpr(s.by)})`:`(${f}<=${t}?1:-1)`};`);
     out.push(l10n("ui.5f78bfbc4bc1",{p0:(b)}));
     scopes[scopes.length-1].set(s.name,{js:jv,global:false});
     out.push(`for(let ${jv}=${f};${b}>0?${jv}<=${t}:${jv}>=${t};${jv}+=${b}){`);
    }else if(s.type==='ForIn'){
     const a=`$a${id}`,k=`$k${id}`,e=`$e${id}`;
     out.push(`const ${a}=${genExpr(s.iter)};`);
     // for [key, value] in map walks the entries in insertion order; for [index, element] in array / for element in array walk the array
     out.push(`const ${e}=(${a}&&${a}._t==='map')?[...${a}.m.entries()]:null;`);
     out.push(`for(let ${k}=0;${k}<(${e}?${e}.length:${a}.length);${k}++){`);
     const names=s.names,sc=scopes[scopes.length-1];
     if(names.length===2){
      const ji=`v_${names[0]}${nid()}`,jx=`v_${names[1]}${nid()}`;sc.set(names[0],{js:ji,global:false});sc.set(names[1],{js:jx,global:false});
      out.push(`const ${ji}=${e}?${e}[${k}][0]:${k},${jx}=${e}?${e}[${k}][1]:${a}[${k}];`);
     }else{const jx=`v_${names[0]}$${nid()}`;sc.set(names[0],{js:jx,global:false});out.push(`const ${jx}=${a}[${k}];`);}
    }else{
     out.push(`while(${genExpr(s.cond)}){`);
     out.push(l10n("ui.419ffa9d3bc0"));
    }
    genBlock(s.body,out,inner);
    scopes.pop();
    out.push('}');
    if(tail)out.push(tailOf(tail,rv));
    out.push('}');
    return;
   }
   case 'Break':out.push('break;');return;
   case 'Continue':out.push('continue;');return;
   case 'FuncDef':{
    if(funcDepth>0||scopes.length>1){err(s.line,l10n("ui.9643c7e23597"));return;}
    funcAst.set(s.name,s);
    const prior=userFuncs.get(s.name),overload=!s.isMethod&&prior&&!prior.isMethod;
    const f={name:s.name,js:'f_'+s.name+(s.isMethod?'$m'+(methodSeq++):overload?'$o'+(methodSeq++):''),params:s.params,isMethod:!!s.isMethod};
    if(overload)(prior.alts||(prior.alts=[prior])).push(f);
    else if(!s.isMethod||!prior)userFuncs.set(s.name,f);
    funcDepth++;scopes.push(new Map());
    const pj=s.params.map(p=>{const js='v_'+p.name;scopes[scopes.length-1].set(p.name,{js,global:false,param:true});return p;});
    const plist=pj.map(p=>'v_'+p.name+(p.def?'='+genExpr(p.def):''));
    const body=[],outerFnHist=curFnHist;curFnHist=new Map();genBlock(s.body,body,'ret');
    // record the history of the parameters read as p[n] at every call (n = the largest literal lag, 4096 when the lag is computed)
    body.unshift(...[...curFnHist].map(([pn,h])=>`$ta.lagv(${st(h.id)},v_${pn},${h.dyn?4096:h.max});`));curFnHist=outerFnHist;
    scopes.pop();funcDepth--;
    const ftxt=`function ${f.js}($s${plist.length?','+plist.join(','):''}){\n${body.join('\n')}\n}`;funcs.push(ftxt);funcText.set(s.name,ftxt);
    if(s.isMethod){const t0=(s.params[0]&&s.params[0].typ)||'';if(!t0)err(s.line,l10n("ui.e21ac3e25e12"));else{const em=/^(?:array<(.+)>|(.+)\[\])$/.exec(t0.trim());methodRegs.push(`$R.defMethod(${Q(normType(t0))},${Q(s.methodName||s.name)},${f.js},${Q(em?normType(em[1]||em[2]):'')},${s.params.slice(1).filter(p=>!p.def).length},${s.params.length-1});`);};}
    return;
   }
  }
  err(s.line,l10n("ui.816aea8c9cf7")+s.type);
 }
 const body=[];
 ast.body.forEach((s,i)=>{curTop=i;genStmt(s,body,null);});curTop=-1;
 if(!indicatorSeen)warn(0,l10n("ui.1e0adea375e1"));
 if(diags.length)return {diagnostics:diags};
 const hv=[...histVars];
 const commit=exprCommit.join('')+hv.map(j=>`$H_${j}[bi]=${j};`).join('');
 const lines=[
  '"use strict";',
  RT_TEXT(),
  `const $createRuntime=(${createRuntime.toString()});`,
  'const $R=$createRuntime(env);',
  'const $N=$R.N,$O=$R.O,$H=$R.H,$LO=$R.L,$C=$R.C,$V=$R.V,$T=$R.T,$HL2=$R.HL2,$HLC3=$R.HLC3,$OHLC4=$R.OHLC4,$HLCC4=$R.HLCC4;',
  RT_ALIAS,
  'let bi=0,$first=0,$LN=0,$it=0,$S;',
  'const $s=[];',
  ...hv.map(j=>`const $H_${j}=new Array($N).fill(NaN);`),
  ...prelude,
  ...globals,
  ...funcs,
  ...methodRegs,
  `$R.cfg.anchors=${anchorSeq};$R.cfg.box=${meta.maxBoxes};$R.cfg.line=${meta.maxLines};$R.cfg.label=${meta.maxLabels};`,
  `$first=${maxBars>0?`Math.max(0,$N-${maxBars|0})`:'0'};`,
  'try{',
  'for(bi=$first;bi<$N;bi++){',
  '$R.b(bi);$it=0;',
  body.join('\n'),
  commit,
  '$R.endBar(bi);',
  '}',
  '}catch(e){if($R.halt(e,'+Q({name:meta.name,shortName:meta.shortName,overlay:meta.overlay})+',$LN))return;throw $R.wrapErr(e,$LN);}',
  `$R.finish(${Q({name:meta.name,shortName:meta.shortName,overlay:meta.overlay,maxBoxes:meta.maxBoxes,maxLines:meta.maxLines,maxLabels:meta.maxLabels})});`
 ];
 return {js:lines.join('\n'),meta};
}

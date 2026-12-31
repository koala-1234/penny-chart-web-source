// Executable parts: top-level Pine statements with conservative dependency closure.
// Stateful blocks and functions stay atomic so historical values and updates retain source order.
import {t as l10n} from '../i18n.mjs';
const dotted=n=>n?.type==='Ident'?n.name:n?.type==='Member'?[dotted(n.obj),n.prop].filter(Boolean).join('.'):'';
function walk(n,fn){if(!n||typeof n!=='object')return;if(Array.isArray(n)){for(const x of n)walk(x,fn);return;}fn(n);for(const [k,v] of Object.entries(n))if(k!=='type')walk(v,fn);}
const OUTPUT=/^(?:(?:plot(?:shape|char|arrow|bar|candle)?|hline|fill|bgcolor|barcolor|alertcondition)$|(?:line|box|label|table|polyline|strategy)\.)/;
const HEADER=/^(indicator|strategy|library)$/;
export function statementParts(ast){
 const nodes=ast.body.map((stmt,index)=>{const reads=new Set(),writes=new Set(),calls=[];
 function defs(n){if(!n||typeof n!=='object')return;if(Array.isArray(n)){for(const x of n)defs(x);return;}if(n.type==='FuncDef'){writes.add(n.name);return;}if(['Decl','Assign'].includes(n.type))writes.add(n.name);if(n.type==='TupleDecl')for(const x of n.names)writes.add(x);for(const v of Object.values(n))defs(v);}
 defs(stmt);walk(stmt,n=>{if(n.type==='Ident'||n.type==='Assign')reads.add(n.name);if(n.type==='Call'){const name=dotted(n.callee);calls.push({name,node:n});if(/^(array|map|matrix)\.(?:push|pop|shift|unshift|set|remove|clear|insert|sort|reverse|fill|put|add)/.test(name)){const first=n.args?.[0]?.value;if(first?.type==='Ident')writes.add(first.name);}}});
 const sideEffect=calls.some(c=>!OUTPUT.test(c.name)&&!HEADER.test(c.name)&&!/^input(?:\.|$)/.test(c.name)&&!/^(?:ta|math|str|color|timeframe|request)\./.test(c.name)&&!['na','nz','fixnan','timestamp','time','time_close','dayofmonth','dayofweek','month','year','hour','minute','second','float','int','bool','string'].includes(c.name));
 const header=calls.find(c=>HEADER.test(c.name)),output=calls.find(c=>OUTPUT.test(c.name)),input=calls.find(c=>/^input(?:\.|$)/.test(c.name));
 const title=output?.node.args?.find(a=>a.name==='title')?.value||output?.node.args?.[1]?.value;
 const kind=header?l10n('pparts.kindSetup'):stmt.type==='FuncDef'?l10n('pparts.kindFunc'):output?l10n('pparts.kindOutput'):input?l10n('pparts.kindInput'):['If','For','ForIn','While','Switch','Assign'].includes(stmt.type)?l10n('pparts.kindState'):l10n('pparts.kindCalc');
 const label=header?.name||[...writes].join(' · ')||(title?.type==='Str'?title.v:null)||output?.name||stmt.type;
 return {id:'p'+index,index,line:stmt.line||output?.node.line||input?.node.line||0,kind,label,calls:[...new Set(calls.map(c=>c.name))],reads:[...reads],writes:[...writes],mandatory:!!header||!!input||(!output&&sideEffect),dependencies:[]};});
 const owners=new Map();for(const p of nodes)for(const name of p.writes){if(!owners.has(name))owners.set(name,[]);owners.get(name).push(p.id);}
 for(const p of nodes)p.dependencies=[...new Set(p.reads.flatMap(n=>owners.get(n)||[]))].filter(id=>id!==p.id);
 return nodes;
}
export function resolveParts(parts,ids){const wanted=new Set(ids??parts.map(p=>p.id)),by=new Map(parts.map(p=>[p.id,p]));for(const p of parts)if(p.mandatory)wanted.add(p.id);
 const visit=id=>{const p=by.get(id);if(!p)throw Error(l10n('pparts.missing')+id);for(const dep of p.dependencies)if(!wanted.has(dep)){wanted.add(dep);visit(dep);}};
 for(const id of [...wanted])visit(id);return wanted;
}
export function selectPartStatements(ast,ids){if(ids==null)return ast;const parts=statementParts(ast),selected=resolveParts(parts,ids);return {...ast,body:ast.body.filter((_,i)=>selected.has('p'+i))};}

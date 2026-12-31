// 3.3.7 (user): Market Compass filter. Sectors on/off, stocks on/off inside each sector, and extra stocks.
// One saved value (localStorage) shared by the compass window, the main window and the options tab. Every compass
// calculation gets its packs through filterCompassContext (toss-feed call('compassContext')), so the verdict, breadth,
// heatmap and the saved snapshots all use the same stock list. Indices (SPY, QQQ, IWM) are never filtered.
// Korean packs are left as they are (no sector table for them).
import {sp500Info,SECTOR_NAMES} from './sp500-sectors.mjs';
export const FILTER_KEY='desktop.compass.filters.v1';
export const OTHER_SECTOR='XX';
export const FILTER_PACKS=['sp500','nasdaq100','dow30'];
export const SECTOR_CODES=[...Object.keys(SECTOR_NAMES),OTHER_SECTOR];
export const MAX_ADDED=50;
const SNAPSHOT_PREFIX='desktop.compass.marketSnapshot.v1.',DASHBOARD_KEY='desktop.compass.dashboard.v1';
const symbols=a=>[...new Set((Array.isArray(a)?a:[]).map(s=>String(s||'').trim().toUpperCase()).filter(s=>/^[A-Z][A-Z0-9.-]{0,19}$/.test(s)))].sort();
export const MAX_ROTATION=10;
export function normalizeFilter(f){return {version:1,rotation:symbols(f?.rotation).filter(s=>s!=='SPY').slice(0,MAX_ROTATION),sectorsOff:[...new Set((Array.isArray(f?.sectorsOff)?f.sectorsOff:[]).filter(s=>SECTOR_CODES.includes(s)))].sort(),off:symbols(f?.off),add:symbols(f?.add).slice(0,MAX_ADDED)};}
export function readCompassFilter(storage=globalThis.localStorage){try{return normalizeFilter(JSON.parse(storage?.getItem(FILTER_KEY)||'null'));}catch{return normalizeFilter(null);}}
// '' = no filter (results identical to an unfiltered compass)
export function filterKeyOf(f){const n=normalizeFilter(f);return n.sectorsOff.length||n.off.length||n.add.length?JSON.stringify([n.sectorsOff,n.off,n.add]):'';}
export const sectorOf=s=>sp500Info(s)?.sector||OTHER_SECTOR;
export const sectorName=(code,lang='ko')=>code===OTHER_SECTOR?(lang==='en'?'Unclassified':'미분류'):(SECTOR_NAMES[code]?.[lang==='en'?1:0]||code);
export function filterUniverse(pack,f){
 if(!pack||!FILTER_PACKS.includes(pack.id)||!Array.isArray(pack.symbols))return pack;
 const n=normalizeFilter(f),key=filterKeyOf(n);if(!key)return pack;
 const offSector=new Set(n.sectorsOff),off=new Set(n.off),on=s=>!off.has(s)&&!offSector.has(sectorOf(s));
 const kept=pack.symbols.filter(on),have=new Set(kept),added=n.add.filter(s=>!have.has(s)&&on(s));
 return {...pack,symbols:[...kept,...added],filter:{key,removed:pack.symbols.length-kept.length,added:added.length,sectorsOff:n.sectorsOff.length}};
}
export function filterCompassContext(ctx,storage=globalThis.localStorage){if(!ctx||!Array.isArray(ctx.packs))return ctx;const f=readCompassFilter(storage);if(!filterKeyOf(f))return ctx;return {...ctx,packs:ctx.packs.map(p=>filterUniverse(p,f))};}
// Saved verdicts and the dashboard were made from the old stock list: drop them so the compass computes again when it opens.
export function clearCompassResults(storage=globalThis.localStorage){try{const keys=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k&&(k.startsWith(SNAPSHOT_PREFIX)||k===DASHBOARD_KEY))keys.push(k);}for(const k of keys)storage.removeItem(k);return keys.length;}catch{return 0;}}
// whole saved value (stock list + rotation extras); filterKeyOf is only the part that changes the verdict
// 3.3.9 (user): the compass window's pack list also offers each S&P 500 sector on its own (stocks from the S&P 500 pack,
// after the 거르기 filter). Unclassified stocks are left out. The packs carry `group` so the list shows them under one heading.
export function withSectorPacks(packs,lang='ko'){const sp=(packs||[]).find(p=>p.id==='sp500');if(!sp)return packs||[];const by=new Map();for(const s of sp.symbols||[]){const c=sectorOf(s);if(c===OTHER_SECTOR)continue;if(!by.has(c))by.set(c,[]);by.get(c).push(s);}
 const group=lang==='en'?'S&P 500 sectors':'S&P 500 섹터',out=[...packs];for(const code of SECTOR_CODES){const list=by.get(code);if(list?.length)out.push({id:'sp500-'+code,name:sectorName(code,lang)+' · '+list.length,asOf:sp.asOf,symbols:list,sector:code,group});}return out;}
export const filterStateOf=f=>{const n=normalizeFilter(f);return filterKeyOf(n)||n.rotation.length?JSON.stringify(n):'';};
export function saveCompassFilter(f,storage=globalThis.localStorage){const n=normalizeFilter(f),old=readCompassFilter(storage),state=filterStateOf(n);try{if(state)storage.setItem(FILTER_KEY,JSON.stringify(n));else storage.removeItem(FILTER_KEY);}catch{return {changed:false,filter:n};}
 const verdict=filterKeyOf(old)!==filterKeyOf(n),changed=filterStateOf(old)!==state;if(verdict)clearCompassResults(storage);if(changed)try{globalThis.dispatchEvent?.(new CustomEvent('compass-filter',{detail:n}));}catch{}return {changed,verdict,filter:n};}
// Short line for the compass header / AI summary: "섹터 2개 끔 · 종목 5개 뺌 · 3개 추가"
export function filterSummary(f,lang='ko'){const n=normalizeFilter(f);if(!filterStateOf(n))return '';const en=lang==='en',parts=[];
 if(n.sectorsOff.length)parts.push(en?`${n.sectorsOff.length} sector(s) off`:`섹터 ${n.sectorsOff.length}개 끔`);
 if(n.off.length)parts.push(en?`${n.off.length} stock(s) off`:`종목 ${n.off.length}개 끔`);
 if(n.add.length)parts.push(en?`${n.add.length} added`:`${n.add.length}개 추가`);
 if(n.rotation.length)parts.push(en?`rotation +${n.rotation.length}`:`섹터 흐름 +${n.rotation.length}`);return parts.join(' · ');}
// Calls on 'compass-filter' (this window) and on the storage event (other windows).
export function onCompassFilterChange(fn){const own=e=>fn(e.detail),other=e=>{if(e.key===FILTER_KEY)fn(readCompassFilter());};globalThis.addEventListener?.('compass-filter',own);globalThis.addEventListener?.('storage',other);return ()=>{globalThis.removeEventListener?.('compass-filter',own);globalThis.removeEventListener?.('storage',other);};}

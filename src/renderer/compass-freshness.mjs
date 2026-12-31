import {marketBars} from './market-regime.mjs';
import {t as l10n} from './i18n.mjs';
export function compassFreshness({asOf,rows=[],before,historical=false,saved=false}){const latest=marketBars(rows,{before}).at(-1)?.date||null,behind=!!asOf&&!!latest&&asOf<latest;let note='';
 if(behind)note=l10n(historical?'cmpF.past':'cmpF.behind')+l10n('cmpF.detail',{asOf,latest});
 else if(historical&&asOf)note=l10n('cmpF.histNote',{asOf});
 else if(saved&&asOf)note=l10n('cmpF.savedNote',{asOf});
 return {latest,behind,note};}
export function sentimentReference(f,asOf){const date=f?.date||null;return {date,mismatch:!!asOf&&date!==asOf,note:(date||l10n('cmpF.noDate'))+(asOf&&date!==asOf?l10n('cmpF.mismatch',{asOf}):'')+l10n('cmpF.notIn')};}

export const selectedCompassDate=detail=>detail?.historical&&/^\d{4}-\d{2}-\d{2}$/.test(detail.date||'')?detail.date:null;

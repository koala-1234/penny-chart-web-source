import {t as l10n} from "./i18n.mjs";
export const PANEL_NAMES={compass:l10n('subtab.short.compass'),watch:l10n('subtab.short.watch'),order:l10n('subtab.short.order'),ai:l10n('subtab.short.ai'),news:l10n('subtab.short.news'),account:l10n('subtab.short.account'),layers:l10n('subtab.short.layers'),flow:l10n('subtab.short.flow'),script:l10n('subtab.short.script'),backtest:l10n('subtab.short.backtest'),screenResults:l10n('subtab.short.screenResults'),company:l10n('subtab.short.company'),macro:l10n('subtab.short.macro'),alerts:l10n('subtab.short.alerts'),objects:l10n('subtab.short.objects'),data:l10n('subtab.short.data'),verdict:l10n('subtab.short.verdict'),coinflow:l10n('subtab.short.coinflow'),social:l10n('subtab.short.social'),insight:l10n('subtab.short.insight')};
const TICKER_LABELS={ES:l10n('macro.ES'),NQ:l10n('macro.NQ'),RTY:l10n('macro.RTY'),YM:l10n('macro.YM'),DXY:l10n('macro.DXY'),USDKRW:l10n('macro.USDKRW'),USDJPY:l10n('macro.USDJPY'),US2Y:l10n('macro.US2Y'),US10Y2Y:l10n('macro.US10Y2Y'),NATGAS:l10n('macro.NATGAS'),BTC:l10n('macro.BTC'),ETH:l10n('macro.ETH'),VIX:'VIX',GOLD:l10n("ui.e5e0a9b4e66a"),SILVER:l10n("ui.ca0e522cf908"),COPPER:l10n("ui.7ef8c9f81479"),OIL:l10n("ui.d0b2311cb4f3"),BRENT:l10n("ui.16da708d55f1"),US5Y:l10n("ui.d1f5e0964200"),US10Y:l10n("ui.457b7477e7b4"),US30Y:l10n("ui.c5003413ff2a"),JP5Y:l10n("ui.ed78802e6832"),JP10Y:l10n("ui.4dcf7580e9bb"),JP30Y:l10n("ui.299ec3c952d3"),KR5Y:l10n("ui.9cb1edfaab6d"),KR10Y:l10n("ui.5ead5b2458e5"),KR30Y:l10n("ui.f31498b13c42")};
// 주요지표모음 order: index futures · FX · rates · commodities · crypto
const TICKER_ORDER=['ES','NQ','RTY','YM','VIX','DXY','USDKRW','USDJPY','US2Y','US5Y','US10Y','US30Y','US10Y2Y','JP5Y','JP10Y','JP30Y','KR5Y','KR10Y','KR30Y','GOLD','SILVER','COPPER','OIL','BRENT','NATGAS','BTC','ETH'];
export const TICKER_NAMES=Object.fromEntries(TICKER_ORDER.map(id=>[id,TICKER_LABELS[id]]));
// Options tab "가격 표시": ticker prices only. Toolbar icons and sub-tabs (show / hide / order) live in the toolbar editor.
// The section is built once; 종합 패널 설정 puts it under 주요지표모음 in the head / bottom settings on the right.
export let indicatorsSection=null;
export function initPresentationOptions(panel){
 const section=document.createElement('section');section.className='op-sec indicators-options';indicatorsSection=section;
 section.innerHTML=`<h3>${l10n("ui.f5cd6a1797a1")}</h3><p class="hint">${l10n("ui.26d2d57579bb")} <button type="button" id="openToolbarEditor" class="link">${l10n("ui.6ba26e279407")}</button>${l10n("ui.162a1ed0b6cc")}</p><label class="check"><input id="bottomTicker" type="checkbox">${l10n("ui.19228cafa20a")}</label><label class="check"><input id="topTicker" type="checkbox">${l10n("ui.76019fcf2116")}</label><label class="check"><input id="marquee" type="checkbox">${l10n("ui.2c7e1d188e71")}</label><h4>${l10n("ui.69a6b17b1689")}</h4><div id="tickerChoices" class="setting-check-grid"></div><p class="hint">${l10n("ui.8f2da2d6c3f5")}</p><button id="savePresentation">${l10n("ui.579f53f583d7")}</button><p id="presentationResult" role="status"></p>`;
 panel?.append(section);
 section.querySelector('p.hint').textContent=l10n('options.indicatorsHelp');/* legacy link removed from hint */
 const legacyLink=section.querySelector('#openToolbarEditor');if(legacyLink)legacyLink.onclick=()=>{document.querySelector('#optionsDialog')?.close?.();void window.shelfEditor?.open('right');};
 let current;const $=id=>section.querySelector('#'+id);
 async function load(){const r=await window.tossDesk.presentationGet();if(!r.ok)return;current=r.data;for(const k of ['bottomTicker','topTicker','marquee'])$(k).checked=current[k];$('tickerChoices').replaceChildren();for(const [id,name]of Object.entries(TICKER_NAMES)){const label=document.createElement('label');label.className='check';const input=document.createElement('input');input.type='checkbox';input.value=id;input.checked=current.tickers.includes(id);label.append(input,name);$('tickerChoices').append(label);}}
 $('savePresentation').onclick=async()=>{const r=await window.tossDesk.presentationSave({...Object.fromEntries(['bottomTicker','topTicker','marquee'].map(k=>[k,$(k).checked])),tickers:[...section.querySelectorAll('#tickerChoices input:checked')].map(i=>i.value)});$('presentationResult').textContent=r.ok?l10n("ui.dec554c211bf"):r.error.message;};
 section.reload=load;document.addEventListener('options:tab',e=>{if(e.detail==='toolbars')void load();});void load();
}

// public build: no 해설 (Insight) tab
delete PANEL_NAMES.insight;

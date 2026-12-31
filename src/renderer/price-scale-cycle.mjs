import {t} from './i18n.mjs';
export const PRICE_SCALE_MODES=['linear','logarithmic','percentage','indexed-to-100'];
export function nextPriceScaleMode(mode){return PRICE_SCALE_MODES[(PRICE_SCALE_MODES.indexOf(mode)+1)%PRICE_SCALE_MODES.length];}
export function priceScaleLabel(mode){return t('priceScale.'+(PRICE_SCALE_MODES.includes(mode)?mode:'linear'));}

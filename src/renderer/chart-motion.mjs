// 4.0.10: 차트 표시 옵션 › 차트 움직임 - the motion the patched openalgo-charts adds (PennyMotion, like funnest-charts):
// a mouse drag let go while moving glides on, a live price slides to the new close (0.26 s), a newly loaded chart draws in
// from the left (0.75 s, off by default), a price axis left off auto fits again when moving through time leaves the candles squeezed or off screen. The others are on by default; every chart window follows the switch (storage event).
import {chartMotion} from './vendor/openalgo-charts.mjs';

const KEY='desktop.chart.motion.v1';
export const MOTION_KINDS=['mouseInertia','priceTween','drawIn','autoFit'];
// draw-in is off by default (4.0.10 user: a new chart should show at once; the cache loads in ~20 ms and the 0.75 s draw-in made it
// feel slow, the newest candles on the right coming last). Once, a saved "on" from before this change is turned off too.
const DEFAULTS={mouseInertia:true,priceTween:true,drawIn:false,autoFit:true},MIGRATED='desktop.chart.motion.drawInOff.v1';
try{if(!localStorage.getItem(MIGRATED)){localStorage.setItem(MIGRATED,'1');const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&v.drawIn!==false){v.drawIn=false;localStorage.setItem(KEY,JSON.stringify(v));}}}catch{}
const read=()=>{let v={};try{v=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{}return Object.fromEntries(MOTION_KINDS.map(k=>[k,typeof v[k]==='boolean'?v[k]:DEFAULTS[k]]));};
const apply=v=>{for(const k of MOTION_KINDS)chartMotion[k]=v[k];};
apply(read());
addEventListener('storage',e=>{if(e.key===KEY)apply(read());});
export const chartMotionSettings=read;
export function saveChartMotion(next){const v={...read(),...next};try{localStorage.setItem(KEY,JSON.stringify(v));}catch{}apply(v);}
// 4.0.10: 민감도 - how far a mouse drag (and its glide) and a wheel step move the chart, x0.6 / x1 / x1.5 / x2.2.
// Stored apart from the switches above; every chart window follows (storage event).
const SPEED_KEY='desktop.chart.speed.v1';
export const SPEED_KINDS=['dragSpeed','wheelSpeed'];
export const SPEED_STEPS=[0.6,1,1.5,2.2];
const readSpeed=()=>{let v={};try{v=JSON.parse(localStorage.getItem(SPEED_KEY)||'{}')||{};}catch{}return Object.fromEntries(SPEED_KINDS.map(k=>[k,SPEED_STEPS.includes(v[k])?v[k]:1]));};
const applySpeed=v=>{for(const k of SPEED_KINDS)chartMotion[k]=v[k];};
applySpeed(readSpeed());
addEventListener('storage',e=>{if(e.key===SPEED_KEY)applySpeed(readSpeed());});
export const chartSpeedSettings=readSpeed;
export function saveChartSpeed(next){const v={...readSpeed(),...next};try{localStorage.setItem(SPEED_KEY,JSON.stringify(v));}catch{}applySpeed(v);}

import {boot} from "./i18n.mjs";
await boot();
await import("./help-chat.mjs");

if(window.ready!==window.__localeGate?.promise)await window.ready;window.__localeGate?.resolve();

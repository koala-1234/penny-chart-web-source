import "./embed-bridge.mjs"; // first: in the main window's tab it borrows that window's API
import {boot} from "./i18n.mjs";
await boot();
await import("./compass-window.mjs");

if(window.ready!==window.__localeGate?.promise)await window.ready;window.__localeGate?.resolve();

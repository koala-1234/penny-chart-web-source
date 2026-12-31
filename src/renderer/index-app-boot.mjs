// settings bundle import: localStorage it brought is written before anything reads it (bundle-files.cjs keeps it until this start)
window.__bundleStorage=(async()=>{try{const r=await window.tossDesk?.bundlePendingStorage?.();if(r?.ok&&r.data)for(const [k,v] of Object.entries(r.data))localStorage.setItem(k,v);}catch{}})();
await window.__bundleStorage;
// (i18n is imported after it: it reads the language key when it loads)
const {boot,applyStartMode}=await import("./i18n.mjs");
await boot();
await import("./app.mjs");

if(window.ready!==window.__localeGate?.promise)await window.ready;await applyStartMode();window.__localeGate?.resolve();

await window.__bundleStorage; // index-app-boot.mjs restores an imported settings bundle first
const {boot}=await import("./i18n.mjs");
await boot();
await import("./lan-sync.mjs");
await import("./account-sync.mjs");

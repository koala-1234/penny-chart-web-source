// The page's settings as one document: used for saving to an account and for the backup file.
// The app keeps charts, drawings, indicators, the watch list and settings in localStorage. Candles and API keys are kept elsewhere
// (IndexedDB), so they are never part of it. Questions to the AI go into the backup file only, not to the server.
export const META = 'penny.web.account', SYNC = 'penny.web.sync.v1'; // SYNC: member-sync.mjs. Saved with the account's view, not in a backup file
const MAX_RAW = 8_000_000, kept = k => k !== META && k !== 'penny.web.device', talk = k => k.startsWith('desktop.ai.history');
export const snapshot = (withTalks = false) => JSON.stringify(Object.keys(localStorage).filter(k => kept(k) && (withTalks ? k !== SYNC : !talk(k))).sort().map(k => [k, localStorage.getItem(k)]));
const bytesOf = stream => new Response(stream).arrayBuffer().then(b => new Uint8Array(b));
export async function pack(text) { const b = await bytesOf(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return { format: 1, app: window.pennyWeb.version, gzip: btoa(s) }; }
export async function unpack(data) {
  if (data?.format !== 1 || typeof data.gzip !== 'string') throw new Error('unknown format');
  const text = new TextDecoder().decode(await bytesOf(new Blob([Uint8Array.from(atob(data.gzip), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))));
  const rows = JSON.parse(text);
  if (text.length > MAX_RAW || !Array.isArray(rows) || rows.some(r => !Array.isArray(r) || typeof r[0] !== 'string' || typeof r[1] !== 'string')) throw new Error('unknown format');
  return JSON.stringify(rows.filter(r => kept(r[0])));
}

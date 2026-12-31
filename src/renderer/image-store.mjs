// Picture storage shared by the chart images and the watermarks: blobs live in IndexedDB (too big for localStorage), settings elsewhere.
const DB_NAME = 'penny-chart-images';
const dbp = () => new Promise((res, rej) => { const r = indexedDB.open(DB_NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const putBlob = async (id, blob) => { const db = await dbp(); return new Promise((res, rej) => { const tx = db.transaction('blobs', 'readwrite'); tx.objectStore('blobs').put({ id, blob }); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); };
export const getBlob = async id => { const db = await dbp(); return new Promise((res, rej) => { const q = db.transaction('blobs').objectStore('blobs').get(id); q.onsuccess = () => res(q.result?.blob || null); q.onerror = () => rej(q.error); }); };
export const delBlob = async id => { const db = await dbp(); return new Promise(res => { const tx = db.transaction('blobs', 'readwrite'); tx.objectStore('blobs').delete(id); tx.oncomplete = () => res(); tx.onerror = () => res(); }); };

// Keep the original file bytes and dimensions; display sizing never resamples storage.
export async function prepare(file) {
 const bmp=await createImageBitmap(file);
 try { return {blob:file,width:bmp.width,height:bmp.height}; }
 finally { bmp.close(); }
}
// `doc`: the window the user clicked in (a settings window can be its own OS window; the file box only opens from the window that got the click)
export const pickFile = (doc = document) => new Promise(res => { const i = doc.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => res(i.files?.[0] || null); i.addEventListener('cancel', () => res(null)); i.click(); });

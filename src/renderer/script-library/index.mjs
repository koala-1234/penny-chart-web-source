// The user's own indicator files (local folder). No indicators ship with the program.
const local=await window.tossDesk?.localIndicatorLibrary?.();
export const LIB_SOURCES={...(local?.ok?local.data.sources:{})};
export const LIBRARY=[...(local?.ok?local.data.items:[])];
export async function loadLibraryCode(id){const r=await window.tossDesk.localIndicatorCode(id);if(!r.ok)throw Error(r.error.message);return r.data.code;}
export {LIB_NEEDS,NEED_LABELS} from './needs.mjs';

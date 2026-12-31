// Kept for the existing import in options-tabs.mjs: all pop-out logic (options dialog, every other dialog, the chart engine's dialogs) lives in popout.mjs.
import { installPopouts } from './popout.mjs';
export function initOptionsWindow() { installPopouts(); }

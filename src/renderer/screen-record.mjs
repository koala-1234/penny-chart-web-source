import {t as l10n} from "./i18n.mjs";
// Screen recording ("녹화하기" in the camera menu, or the screenRecord shelf icon): records the capture range chosen in the
// camera menu - the selected chart or the whole Penny Chart window, the same range the pictures use - and saves it to the
// folder chosen in Options > 데이터. The page captures itself (record-video.cjs hands it its own frame), so the taskbar and
// other programs never show. Frames keep the screen's real pixels (high-DPI included); every frame is cropped to the range
// on a canvas of the size the range had at the start.
// While recording the camera icon turns red with the running time; clicking it (or the menu item) stops and saves.
export function initScreenRecord() {
  if (window.screenRecord) return;
  const $ = s => document.querySelector(s);
  let starting = false, rec = null, stream = null, video = null, canvas = null, draw = 0, file = null, write = null, failed = '', started = 0, timer = 0, name = 'chart', ext = 'webm';
  const toast = (text, action, ms = 4200) => {
    let t = $('#recordToast');
    if (!t) { t = document.createElement('div'); t.id = 'recordToast'; document.body.append(t); }
    t.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }));
    if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label; b.onclick = () => { action.run(); t.classList.remove('on'); }; t.append(b); }
    t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), action ? 7000 : ms);
  };
  const time = () => { const s = Math.floor((Date.now() - started) / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const recording = () => rec?.state === 'recording';
  function paint() {
    const on = recording(), label = on ? l10n('record.stop') + ' · ' + time() : l10n("ui.187958628543");
    for (const icon of document.querySelectorAll('[data-shelf-action=screenRecord]')) { icon.classList.toggle('recording', on); icon.setAttribute('aria-pressed', String(on)); icon.title = label; }
    const cam = $('#headerCamera');
    if (cam) { cam.classList.toggle('recording', on); if (on) { cam.dataset.time = time(); cam.title = l10n('record.stopHint'); } else if (cam.dataset.time) { delete cam.dataset.time; window.dispatchEvent(new Event('camera:mode')); } }
  }
  // MP4 (H.264) when this Chromium can write it, WebM otherwise - see the camera menu note in CHANGES.
  // Level 5.1 (avc1.640033) takes frames up to 4096 x 2304, so a 4K window is kept at full size; 4.0 is the fallback.
  const pick = () => [['video/mp4;codecs=avc1.640033', 'mp4'], ['video/mp4;codecs=avc1.640028', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm;codecs=vp8', 'webm'], ['video/webm', 'webm']].find(([m]) => MediaRecorder.isTypeSupported(m)) || ['video/webm', 'webm'];
  async function start(e) {
    const scope = e?.shiftKey ? 'window' : (window.chartCapture?.scope || 'chart');
    const el = scope === 'window' ? null : window.chartCapture?.target?.(scope);
    const rect = () => el && el.isConnected ? el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const box = rect();
    if (box.width < 8 || box.height < 8) { toast(l10n("ui.d36745ad2bbf")); return; }
    try {
      // ask for the window's real pixels (on a 4K screen with 125% scaling that is 3840 x 2100, not the CSS size)
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: Math.round(innerWidth * (devicePixelRatio || 1)) }, height: { ideal: Math.round(innerHeight * (devicePixelRatio || 1)) } }, audio: false, preferCurrentTab: true });   // WebView2 (host.rs --auto-accept-this-tab-capture): this page, no picker; Electron answers in record-video.cjs
    } catch (err) { toast(l10n("ui.1c86d4144d3c") + (err?.message || err)); return; }
    video = document.createElement('video'); video.muted = true; video.srcObject = stream;
    try { await video.play(); } catch {}
    if (!video.videoWidth) await new Promise(res => video.addEventListener('loadedmetadata', res, { once: true }));
    // the video keeps the range's real pixels (a 4K screen records in 4K); only a range larger than 4096 x 2304, the most
    // H.264 level 5.1 takes, is scaled down
    const fit = Math.min(devicePixelRatio || 1, 4096 / box.width, 2304 / box.height);
    canvas = document.createElement('canvas');
    // in the page, nearly invisible: a canvas outside the document stops delivering frames in detached WebView2 windows, which cut the end off
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01;pointer-events:none'; document.body.append(canvas);
    canvas.width = Math.max(16, Math.round(box.width * fit / 2) * 2); canvas.height = Math.max(16, Math.round(box.height * fit / 2) * 2);
    const ctx = canvas.getContext('2d', { alpha: false });
    // the captured page is the viewport; its pixel size settles only after the first frames, so the scale is read on every
    // frame. A range that changed size while recording is fitted into the canvas without stretching.
    const frame = () => { const vw = video?.videoWidth, vh = video?.videoHeight; if (!vw) return; const sx = vw / innerWidth, sy = vh / innerHeight, r = rect();
      const k = Math.min(canvas.width / r.width, canvas.height / r.height), w = r.width * k, h = r.height * k;
      if (w < canvas.width - 1 || h < canvas.height - 1) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(video, r.left * sx, r.top * sy, r.width * sx, r.height * sy, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h); };
    frame(); draw = setInterval(frame, 1000 / 30);   // a timer, so it keeps going while the window is behind others
    const [mime, kind] = pick(); ext = kind; name = scope === 'window' ? 'app' : (window.chartCapture?.name?.() || 'chart');
    // each second's piece goes straight to the file (in order), so a long recording does not pile up in memory
    file = await window.tossDesk.saveRecording({ stage: 'open', name, ext });
    if (!file?.ok) { stream.getTracks().forEach(t => t.stop()); stream = null; clearInterval(draw); canvas.remove(); toast(l10n("ui.1c86d4144d3c") + (file?.error || '')); file = null; return; }
    write = Promise.resolve(); failed = '';
    rec = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: Math.round(Math.min(40e6, Math.max(8e6, canvas.width * canvas.height * 30 * 0.1))) });// about 0.1 bit per pixel: sharp text on a 4K window (~24 Mbps)
    rec.ondataavailable = ev => { if (!ev.data?.size) return; const blob = ev.data; write = write.then(async () => { const r = await window.tossDesk.saveRecording({ stage: 'chunk', id: file.id, bytes: new Uint8Array(await blob.arrayBuffer()) }); if (!r?.ok) failed = r?.error || 'write'; }); };
    rec.onstop = save;
    stream.getVideoTracks()[0].addEventListener('ended', () => { if (recording()) rec.stop(); });
    rec.start(1000);
    started = Date.now(); paint(); timer = setInterval(paint, 500);
    if (scope !== 'window') toast(l10n('record.started'), null, 2400);   // in a whole-window recording the red camera icon says it instead of a toast that would be filmed
  }
  async function save() {
    clearInterval(timer); clearInterval(draw);
    stream?.getTracks().forEach(t => t.stop()); stream = null; if (video) video.srcObject = null; video = null; canvas?.remove();
    rec = null; paint();
    await write;   // the last piece arrives just before onstop
    const r = await window.tossDesk.saveRecording({ stage: 'close', id: file?.id }); file = null;
    if (r?.ok && !failed) toast(l10n('record.saved') + r.file, { label: l10n("ui.eb8f6b72ef36"), run: () => window.tossDesk.revealRecording({ file: r.file }) });
    else toast(l10n("menus.1c93b1b04454") + (failed || r?.error || ''), null, 6000);
  }
  const begin = e => { if (rec || starting) return; starting = true; start(e).finally(() => { starting = false; }); };
  const toggle = e => { if (recording()) rec.stop(); else begin(e); };
  window.screenRecord = { toggle, start: begin, stop: () => { if (recording()) rec.stop(); }, get recording() { return recording(); } };
  paint();
}

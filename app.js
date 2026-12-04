/* =========================================================
   TubeKit — YouTube Creator All-in-One Web Studio
   100% client-side · no server · no external API
   ========================================================= */
(() => {
'use strict';

/* =========================================================
   0. Utilities
   ========================================================= */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = () => Math.random().toString(36).slice(2, 10);
const easeInOut = t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
const DEG = Math.PI / 180;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hexToRgba(hex, a) {
  let h = String(hex || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16) || 0;
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function textOn(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#0B0D12' : '#FFFFFF';
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function stamp() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function fmtTime(t) {
  t = Math.max(0, t || 0);
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
}
function loadImg(url) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
}
async function fileToCanvas(file, maxSide) {
  let src, url;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) {
    try { src = await createImageBitmap(file); }
    catch (e2) { url = URL.createObjectURL(file); src = await loadImg(url); }
  }
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  if (!w || !h) throw new Error('invalid image');
  const s = Math.min(1, maxSide / Math.max(w, h));
  const c = canvas(Math.max(1, w * s), Math.max(1, h * s));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  if (src.close) src.close();
  if (url) URL.revokeObjectURL(url);
  return c;
}
const isImageFile = f => f && (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
const isAudioFile = f => f && (/^audio\//.test(f.type) || /\.(mp3|wav|m4a|aac|ogg|oga|flac)$/i.test(f.name));

/* ---------- toast ---------- */
function toast(msg, type = '') {
  const t = el('div', { class: 'toast ' + type }, msg);
  $('#toasts').append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}

/* ---------- DOM builder ---------- */
function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(k));
  return n;
}
const ICON = {
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>',
  play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" fill="currentColor" stroke="none"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
function iconBtn(name, title, onClick) {
  const b = el('button', { class: 'icon-btn', type: 'button', title, 'aria-label': title });
  b.innerHTML = svg(ICON[name]);
  b.addEventListener('click', e => { e.stopPropagation(); onClick(e); });
  return b;
}

/* ---------- property controls ---------- */
function setRangeFill(input) {
  const p = (input.value - input.min) / (input.max - input.min) * 100;
  input.style.setProperty('--p', p + '%');
}
function ctlRange(label, o, onInput) {
  const out = el('span', { class: 'ctl-val' });
  const input = el('input', { type: 'range', min: o.min, max: o.max, step: o.step ?? 1, value: o.value });
  const fmt = o.fmt || (v => v + (o.unit || ''));
  const sync = () => { out.textContent = fmt(+input.value); setRangeFill(input); };
  sync();
  input.addEventListener('input', () => { pushUndo(true); sync(); onInput(+input.value); });
  if (o.reset != null) {
    input.title = '더블클릭하면 기본값으로';
    input.addEventListener('dblclick', () => { pushUndo(); input.value = o.reset; sync(); onInput(+input.value); });
  }
  const row = el('div', { class: 'ctl' }, el('div', { class: 'ctl-head' }, el('label', null, label), out), input);
  row.setValue = v => { input.value = v; sync(); };
  return row;
}
const SWATCHES = ['#FFFFFF', '#000000', '#FF2E4C', '#FFE14D', '#00D4FF', '#7CFF6B'];
function ctlColor(label, value, onInput, swatches = SWATCHES) {
  const input = el('input', { type: 'color', value: value });
  input.addEventListener('input', () => { pushUndo(true); onInput(input.value.toUpperCase()); });
  const sw = swatches.map(c => el('button', {
    class: 'swatch', type: 'button', title: c, style: { background: c },
    onclick: () => { pushUndo(); input.value = c.toLowerCase(); onInput(c); }
  }));
  return el('div', { class: 'ctl' }, el('div', { class: 'ctl-head' }, el('label', null, label)), el('div', { class: 'color-row' }, input, ...sw));
}
function ctlSelect(label, options, value, onChange) {
  const s = el('select', { class: 'input' }, options.map(o => el('option', { value: o.value }, o.label)));
  s.value = value;
  s.addEventListener('change', () => { pushUndo(); onChange(s.value); });
  return el('div', { class: 'ctl' }, label ? el('div', { class: 'ctl-head' }, el('label', null, label)) : null, s);
}
function ctlSeg(label, options, value, onChange) {
  const seg = el('div', { class: 'seg' });
  options.forEach(o => {
    const b = el('button', { type: 'button', class: String(o.value) === String(value) ? 'is-active' : '' }, o.label);
    b.addEventListener('click', () => {
      pushUndo();
      $$('button', seg).forEach(x => x.classList.remove('is-active'));
      b.classList.add('is-active');
      onChange(o.value);
    });
    seg.append(b);
  });
  return el('div', { class: 'ctl' }, label ? el('div', { class: 'ctl-head' }, el('label', null, label)) : null, seg);
}
function ctlText(label, value, onInput, { multiline = false, placeholder = '' } = {}) {
  const i = el(multiline ? 'textarea' : 'input', { class: 'input', placeholder, rows: multiline ? 3 : null });
  i.value = value;
  i.addEventListener('input', () => { pushUndo(true); onInput(i.value); });
  return el('div', { class: 'ctl' }, label ? el('div', { class: 'ctl-head' }, el('label', null, label)) : null, i);
}
function ctlSwitch(label, checked, onChange) {
  const i = el('input', { type: 'checkbox' });
  i.checked = checked;
  i.addEventListener('change', () => { pushUndo(); onChange(i.checked); });
  return el('label', { class: 'switch' }, el('span', null, label), i);
}
const subTitle = t => el('div', { class: 'sub-title' }, t);
const grid2 = (...k) => el('div', { class: 'ctl-grid2' }, ...k);

/* =========================================================
   1. Fonts & capability checks
   ========================================================= */
const FONTS = [
  { id: 'Black Han Sans', label: 'Black Han Sans (검은고딕)', w: 400 },
  { id: 'Do Hyeon', label: 'Do Hyeon (도현)', w: 400 },
  { id: 'Jua', label: 'Jua (주아)', w: 400 },
  { id: 'Noto Sans KR', label: 'Noto Sans KR Black', w: 900 },
];
const FONT_OPTS = FONTS.map(f => ({ value: f.id, label: f.label }));
function fontStr(id, size) {
  const f = FONTS.find(x => x.id === id) || FONTS[0];
  return `${f.w} ${Math.max(1, Math.round(size))}px "${f.id}", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
}
const FONT_SAMPLE = '가나다라마바사아자차카타파하ABCabc0123456789?!%-:,.';
function loadFonts(extra = '') {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const text = FONT_SAMPLE + extra;
  const jobs = FONTS.map(f => document.fonts.load(`${f.w} 64px "${f.id}"`, text).catch(() => null));
  ['500', '700', '800'].forEach(w => jobs.push(document.fonts.load(`${w} 64px "Noto Sans KR"`, text).catch(() => null)));
  const all = Promise.all(jobs).then(() => document.fonts.ready);
  const timeout = new Promise(r => setTimeout(r, 4000));
  return Promise.race([all, timeout]);
}
const FILTER_OK = (() => {
  try { const c = document.createElement('canvas').getContext('2d'); c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; }
  catch (e) { return false; }
})();

/* =========================================================
   2. Procedural scenes (preset backgrounds & demo clips)
   ========================================================= */
let _noise = null;
function noiseCanvas() {
  if (_noise) return _noise;
  const c = canvas(220, 220), g = c.getContext('2d');
  const d = g.createImageData(220, 220), R = mulberry32(7);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = R() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = R() * 42;
  }
  g.putImageData(d, 0, 0);
  return (_noise = c);
}
function grain(g, w, h, alpha) {
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = g.createPattern(noiseCanvas(), 'repeat');
  g.fillRect(0, 0, w, h);
  g.restore();
}
function glowCircle(g, x, y, r, color, a = 1) {
  const rg = g.createRadialGradient(x, y, 0, x, y, r);
  rg.addColorStop(0, hexToRgba(color, a));
  rg.addColorStop(1, hexToRgba(color, 0));
  g.fillStyle = rg;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

const SCENES = {
  news(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    let gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#04060d'); gr.addColorStop(.55, '#0a1538'); gr.addColorStop(1, '#41000f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const cx = w * .8, cy = h * .42, r = h * .56;
    glowCircle(g, cx, cy, r * 1.5, '#0066ff', .25);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    const rg = g.createRadialGradient(cx - r * .35, cy - r * .35, 10, cx, cy, r);
    rg.addColorStop(0, 'rgba(0,150,255,.38)'); rg.addColorStop(1, 'rgba(0,25,80,.08)');
    g.fillStyle = rg; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    g.fillStyle = 'rgba(120,205,255,.6)';
    const st = 13 * u;
    for (let y = -r; y < r; y += st) for (let x = -r; x < r; x += st) {
      const n = Math.sin(x * .011 / u + 1.3) * Math.cos(y * .019 / u - .4) + Math.sin((x + y) * .006 / u) * .5;
      if (n > .2 && x * x + y * y < r * r) { g.beginPath(); g.arc(cx + x, cy + y, 2.1 * u, 0, 7); g.fill(); }
    }
    g.restore();
    g.strokeStyle = 'rgba(0,212,255,.22)'; g.lineWidth = 1.5 * u;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(cx, cy, Math.abs(r * Math.cos(i * Math.PI / 6)) + .1, r, 0, 0, 7); g.stroke(); }
    for (let i = 1; i < 5; i++) { g.beginPath(); g.ellipse(cx, cy, r, r * i / 5, 0, 0, 7); g.stroke(); }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const x = R() * w;
      const bg = g.createLinearGradient(x, 0, x + 300 * u, h);
      bg.addColorStop(0, 'rgba(255,46,76,0)'); bg.addColorStop(.5, 'rgba(255,46,76,.11)'); bg.addColorStop(1, 'rgba(255,46,76,0)');
      g.fillStyle = bg; g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 70 * u, 0); g.lineTo(x + 380 * u, h); g.lineTo(x + 230 * u, h); g.fill();
    }
    g.restore();
    const by = h * .86, bh = h - by;
    g.fillStyle = '#c8001c'; g.fillRect(0, by, w, bh);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, by, w, 5 * u);
    g.fillStyle = '#fff'; g.fillRect(0, by, 200 * u, bh);
    g.textBaseline = 'middle';
    g.fillStyle = '#c8001c'; g.font = `900 ${30 * u}px "Noto Sans KR", sans-serif`; g.fillText('BREAKING', 22 * u, by + bh / 2);
    g.fillStyle = 'rgba(255,255,255,.88)'; g.font = `500 ${25 * u}px "Noto Sans KR", sans-serif`;
    g.fillText('긴급 속보  ·  현장 연결  ·  실시간 업데이트  ·  긴급 속보  ·  현장 연결  ·  실시간', 222 * u, by + bh / 2);
    grain(g, w, h, .5);
  },

  mystery(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    g.fillStyle = '#02070a'; g.fillRect(0, 0, w, h);
    glowCircle(g, w * .74, h * .1, h * 1.1, '#3fb6c4', .45);
    g.save(); g.globalCompositeOperation = 'lighter';
    const cg = g.createLinearGradient(0, 0, 0, h);
    cg.addColorStop(0, 'rgba(170,240,255,.30)'); cg.addColorStop(1, 'rgba(170,240,255,0)');
    g.fillStyle = cg; g.beginPath();
    g.moveTo(w * .705, 0); g.lineTo(w * .775, 0); g.lineTo(w * .97, h); g.lineTo(w * .5, h); g.closePath(); g.fill();
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(200,250,255,${R() * .5})`;
      const x = w * (.6 + R() * .3), y = R() * h;
      g.fillRect(x, y, 1.6 * u, 1.6 * u);
    }
    g.restore();
    const fx = w * .74, fy = h * 1.0, s = h * .0062;
    g.fillStyle = '#010304';
    g.beginPath(); g.ellipse(fx, fy - 98 * s, 13 * s, 15.5 * s, 0, 0, 7); g.fill();
    g.beginPath();
    g.moveTo(fx - 31 * s, fy);
    g.quadraticCurveTo(fx - 35 * s, fy - 62 * s, fx - 22 * s, fy - 79 * s);
    g.quadraticCurveTo(fx, fy - 88 * s, fx + 22 * s, fy - 79 * s);
    g.quadraticCurveTo(fx + 35 * s, fy - 62 * s, fx + 31 * s, fy);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(140,235,255,.35)'; g.lineWidth = 2 * u;
    g.beginPath(); g.ellipse(fx, fy - 98 * s, 13 * s, 15.5 * s, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    for (let i = 0; i < 8; i++) {
      const x = R() * w, y = h * (.72 + R() * .3), rw = (200 + R() * 400) * u;
      const fg = g.createRadialGradient(x, y, 0, x, y, rw);
      fg.addColorStop(0, 'rgba(150,200,205,.16)'); fg.addColorStop(1, 'rgba(150,200,205,0)');
      g.fillStyle = fg; g.fillRect(x - rw, y - rw, rw * 2, rw * 2);
    }
    grain(g, w, h, .95);
  },

  finance(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    let gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#070405'); gr.addColorStop(1, '#22060b');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    glowCircle(g, w * .78, h * .65, h * .9, '#ff2e4c', .28);
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
    for (let x = 0; x < w; x += 48 * u) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 48 * u) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.save();
    g.font = `900 ${250 * u}px "Noto Sans KR", sans-serif`; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.fillStyle = 'rgba(255,46,76,.08)'; g.fillText('-47%', w * .99, h * .96);
    g.restore();
    let price = h * .2;
    const n = 26, x0 = w * .45, x1 = w * .98, step = (x1 - x0) / n, closes = [];
    for (let i = 0; i < n; i++) {
      const open = price;
      price = clamp(price + (R() - .27) * h * .055, h * .12, h * .78);
      const close = price;
      const hi = Math.min(open, close) - R() * h * .03, lo = Math.max(open, close) + R() * h * .03;
      const down = close > open, col = down ? '#ff2e4c' : '#22e39a', x = x0 + i * step;
      g.save(); g.shadowColor = col; g.shadowBlur = 10 * u;
      g.strokeStyle = col; g.lineWidth = 2 * u;
      g.beginPath(); g.moveTo(x + step / 2, hi); g.lineTo(x + step / 2, lo); g.stroke();
      g.fillStyle = col; g.fillRect(x + step * .2, Math.min(open, close), step * .6, Math.max(3 * u, Math.abs(close - open)));
      g.restore();
      closes.push([x + step / 2, close]);
    }
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    g.shadowColor = '#ff2e4c'; g.shadowBlur = 24 * u;
    g.strokeStyle = 'rgba(255,80,100,.9)'; g.lineWidth = 5 * u;
    g.beginPath(); closes.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.restore();
    grain(g, w, h, .4);
  },

  vlog(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#ffb48a'); sky.addColorStop(.45, '#ff8fa3'); sky.addColorStop(.72, '#b18ad6'); sky.addColorStop(1, '#5a4bb5');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    glowCircle(g, w * .7, h * .6, 420 * u, '#fff3d6', .85);
    g.fillStyle = '#fff6e4'; g.beginPath(); g.arc(w * .7, h * .6, 70 * u, 0, 7); g.fill();
    const seaY = h * .68;
    const sea = g.createLinearGradient(0, seaY, 0, h);
    sea.addColorStop(0, '#7b78d6'); sea.addColorStop(1, '#33307d');
    g.fillStyle = sea; g.fillRect(0, seaY, w, h - seaY);
    for (let i = 0; i < 40; i++) {
      const y = seaY + Math.pow(i / 40, 1.5) * (h - seaY);
      const ww = (40 + R() * 160) * u * (1 + i / 30);
      g.fillStyle = `rgba(255,240,220,${.12 + R() * .3})`;
      g.fillRect(w * .7 - ww / 2 + (R() - .5) * 120 * u, y, ww, 2.5 * u);
    }
    g.fillStyle = '#4a3a7a';
    g.beginPath(); g.moveTo(0, seaY + 2);
    g.lineTo(0, h * .6);
    g.quadraticCurveTo(w * .12, h * .47, w * .26, h * .6);
    g.quadraticCurveTo(w * .34, h * .67, w * .46, seaY + 2);
    g.closePath(); g.fill();
    g.save(); g.globalCompositeOperation = 'screen';
    for (let i = 0; i < 26; i++) {
      const x = R() * w, y = R() * h * .9, r = (14 + R() * 46) * u;
      const bg = g.createRadialGradient(x, y, 0, x, y, r);
      bg.addColorStop(0, `rgba(255,255,255,${.12 + R() * .22})`);
      bg.addColorStop(.7, `rgba(255,230,240,${.05 + R() * .1})`);
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.restore();
    grain(g, w, h, .35);
  },

  game(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    const cx = w * .6, cy = h * .5;
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * .8);
    rg.addColorStop(0, '#4d1290'); rg.addColorStop(.5, '#1a0848'); rg.addColorStop(1, '#05020f');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.save(); g.globalCompositeOperation = 'lighter';
    const L = Math.hypot(w, h);
    for (let i = 0; i < 90; i++) {
      const a = R() * Math.PI * 2, sp = .006 + R() * .02, r0 = (80 + R() * 160) * u;
      g.fillStyle = i % 3 === 0 ? 'rgba(0,212,255,.16)' : i % 3 === 1 ? 'rgba(255,46,76,.13)' : 'rgba(255,255,255,.07)';
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a - sp) * L, cy + Math.sin(a - sp) * L);
      g.lineTo(cx + Math.cos(a + sp) * L, cy + Math.sin(a + sp) * L);
      g.closePath(); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(0,212,255,.1)'; g.lineWidth = 1.5 * u;
    const hs = 34 * u;
    for (let y = 0; y < h + hs; y += hs * 1.5) for (let x = 0; x < w * .4; x += hs * Math.sqrt(3)) {
      const ox = (Math.round(y / (hs * 1.5)) % 2) * hs * Math.sqrt(3) / 2;
      g.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; g.lineTo(x + ox + Math.cos(a) * hs * .9, y + Math.sin(a) * hs * .9); }
      g.closePath(); g.stroke();
    }
    g.save();
    g.shadowColor = '#00D4FF'; g.shadowBlur = 40 * u; g.strokeStyle = '#00D4FF'; g.lineWidth = 7 * u;
    g.beginPath(); g.arc(cx, cy, 190 * u, 0, Math.PI * 2); g.stroke();
    g.shadowColor = '#FF2E4C'; g.strokeStyle = '#FF2E4C'; g.lineWidth = 4 * u;
    g.beginPath(); g.arc(cx, cy, 240 * u, -.4, 1.9); g.stroke();
    g.beginPath(); g.arc(cx, cy, 240 * u, 2.6, 4.6); g.stroke();
    g.restore();
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${R() > .5 ? '0,212,255' : '255,120,200'},${.3 + R() * .6})`;
      const s = (2 + R() * 5) * u;
      g.fillRect(R() * w, R() * h, s, s);
    }
    grain(g, w, h, .3);
  },

  mountains(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f1b33'); sky.addColorStop(.42, '#35577a'); sky.addColorStop(.68, '#f7b267'); sky.addColorStop(1, '#f4845f');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${R() * .8})`; g.fillRect(R() * w, R() * h * .4, 1.6 * u, 1.6 * u); }
    glowCircle(g, w * .5, h * .6, 380 * u, '#ffe3b0', .9);
    g.fillStyle = '#fff4dc'; g.beginPath(); g.arc(w * .5, h * .6, 60 * u, 0, 7); g.fill();
    const cols = ['#6b6aa8', '#57568f', '#433f75', '#2f2a58', '#1c1838'];
    cols.forEach((c, k) => {
      const base = h * (.52 + k * .1), ph = [R() * 6, R() * 6, R() * 6];
      g.fillStyle = c; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 120) {
        const t = x / w;
        const y = base - (Math.abs(Math.sin(t * 3.1 + ph[0])) * .09 + Math.sin(t * 9 + ph[1]) * .02 + Math.sin(t * 23 + ph[2]) * .008) * h;
        g.lineTo(x, y);
      }
      g.lineTo(w, h); g.closePath(); g.fill();
      const mg = g.createLinearGradient(0, base - h * .05, 0, base + h * .06);
      mg.addColorStop(0, 'rgba(255,220,200,0)'); mg.addColorStop(1, 'rgba(255,220,200,.12)');
      g.fillStyle = mg; g.fillRect(0, base - h * .05, w, h * .11);
    });
    grain(g, w, h, .25);
  },

  city(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#060a1d'); sky.addColorStop(.6, '#2b1450'); sky.addColorStop(1, '#8a2f6b');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${R() * .7})`; g.fillRect(R() * w, R() * h * .5, 1.5 * u, 1.5 * u); }
    glowCircle(g, w * .78, h * .2, 180 * u, '#cfd8ff', .6);
    g.fillStyle = '#eef1ff'; g.beginPath(); g.arc(w * .78, h * .2, 38 * u, 0, 7); g.fill();
    [{ c: '#1a1236', hmin: .25, hmax: .5, a: .35 }, { c: '#110c26', hmin: .2, hmax: .58, a: .6 }, { c: '#07061a', hmin: .12, hmax: .45, a: .9 }].forEach((L, li) => {
      let x = -20 * u;
      while (x < w) {
        const bw = (50 + R() * 110) * u, bh = h * (L.hmin + R() * (L.hmax - L.hmin));
        g.fillStyle = L.c; g.fillRect(x, h - bh, bw, bh);
        if (li > 0) {
          const ws = 9 * u, gap = 7 * u;
          for (let yy = h - bh + 14 * u; yy < h - 10 * u; yy += ws + gap) for (let xx = x + 8 * u; xx < x + bw - ws - 4 * u; xx += ws + gap) {
            if (R() > .62) { g.fillStyle = `rgba(255,${190 + R() * 50 | 0},${110 + R() * 60 | 0},${L.a * (.4 + R() * .6)})`; g.fillRect(xx, yy, ws, ws * 1.3); }
          }
        }
        if (li === 2 && R() > .7) { g.fillStyle = '#ff2e4c'; g.beginPath(); g.arc(x + bw / 2, h - bh - 6 * u, 3 * u, 0, 7); g.fill(); }
        x += bw + R() * 6 * u;
      }
    });
    grain(g, w, h, .3);
  },

  ocean(g, w, h, R) {
    const u = Math.min(w, h) / 720;
    const hz = h * .44;
    const sky = g.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#5fb4f5'); sky.addColorStop(1, '#dff3ff');
    g.fillStyle = sky; g.fillRect(0, 0, w, hz);
    for (let i = 0; i < 9; i++) {
      const x = R() * w, y = R() * hz * .7, rw = (120 + R() * 220) * u;
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.ellipse(x, y, rw, rw * .22, 0, 0, 7); g.fill();
    }
    glowCircle(g, w * .62, hz - 60 * u, 300 * u, '#ffffff', .9);
    const sea = g.createLinearGradient(0, hz, 0, h);
    sea.addColorStop(0, '#3a9bd6'); sea.addColorStop(.5, '#1e6fa8'); sea.addColorStop(1, '#0b3a5c');
    g.fillStyle = sea; g.fillRect(0, hz, w, h - hz);
    for (let i = 0; i < 90; i++) {
      const t = i / 90, y = hz + Math.pow(t, 1.7) * (h - hz);
      g.strokeStyle = `rgba(255,255,255,${.08 + R() * .22})`; g.lineWidth = (1 + t * 3) * u;
      g.beginPath();
      const x0 = R() * w, len = (60 + R() * 260) * u * (1 + t * 2);
      g.moveTo(x0, y); g.quadraticCurveTo(x0 + len / 2, y - 6 * u * (1 + t * 3), x0 + len, y); g.stroke();
    }
    for (let i = 0; i < 120; i++) {
      const y = hz + R() * (h - hz) * .6, spread = (y - hz) * .5 + 40 * u;
      g.fillStyle = `rgba(255,255,240,${.3 + R() * .6})`;
      g.fillRect(w * .62 + (R() - .5) * spread, y, (4 + R() * 14) * u, 2 * u);
    }
    grain(g, w, h, .22);
  },
};
const sceneCache = {};
function makeScene(kind, w = 1280, h = 720) {
  const c = canvas(w, h), g = c.getContext('2d');
  (SCENES[kind] || SCENES.news)(g, w, h, mulberry32(kind.length * 977 + Math.round(w) + 31));
  return c;
}
function getScene(kind) { return sceneCache[kind] || (sceneCache[kind] = makeScene(kind)); }

/* =========================================================
   3. THUMBNAIL STUDIO
   ========================================================= */
const TW = 1280, TH = 720;
const tCanvas = $('#thumbCanvas');
tCanvas.width = TW; tCanvas.height = TH;
const tctx = tCanvas.getContext('2d');

function defaultBg() {
  return { source: null, srcId: '', isUpload: false, x: 0, y: 0, scale: 1,
    brightness: 100, contrast: 100, saturate: 100, vignette: 30, blur: 0, overlay: '#000000', overlayOpacity: 0 };
}
const T = { bg: defaultBg(), layers: [], selected: null, presetId: null, guides: false, snap: null, feedTitle: '', ready: false };

function textLayer(o) {
  return Object.assign({
    id: uid(), type: 'text', role: 'main', text: '텍스트', font: 'Black Han Sans', size: 120, align: 'left',
    x: 80, y: 360, rotation: 0, lineHeight: 1.08,
    fill: 'solid', color: '#FFFFFF', color2: '#FFE14D',
    stroke: 10, strokeColor: '#000000', stroke2: 0, stroke2Color: '#FF2E4C',
    shadow: 0, shadowBlur: 0, shadowColor: '#000000', shadowOpacity: 70,
    glow: 0, glowColor: '#00D4FF',
    box: 'none', boxColor: '#FF2E4C', boxOpacity: 100, hidden: false,
  }, o);
}
function stickerLayer(o) {
  return Object.assign({ id: uid(), type: 'sticker', kind: 'arrow', x: TW / 2, y: TH / 2, scale: 1, rotation: 0, color: '#FF2E4C', text: '', hidden: false }, o);
}

const ROLE_DEFAULTS = {
  main: { role: 'main', text: '메인 제목을\n입력하세요', size: 128, x: 80, y: 380, stroke: 12, shadow: 8, shadowBlur: 16 },
  sub: { role: 'sub', text: '서브 제목을 입력하세요', font: 'Noto Sans KR', size: 46, x: 80, y: 600, stroke: 0, box: 'block', boxColor: '#000000', boxOpacity: 78 },
  badge: { role: 'badge', text: '단독', size: 54, x: 80, y: 96, stroke: 0, box: 'block', boxColor: '#FF2E4C', shadow: 5, shadowBlur: 12, shadowOpacity: 50 },
};
const ROLE_NAME = { main: '메인 제목', sub: '서브 제목', badge: '상단 배지' };

const STICKERS = [
  { kind: 'arrow', label: '화살표', color: '#FF2E4C' },
  { kind: 'circle', label: '빨간 원', color: '#FF2E4C' },
  { kind: 'badge', text: '속보', label: '속보', color: '#FF2E4C' },
  { kind: 'badge', text: '충격', label: '충격', color: '#FFD400' },
  { kind: 'badge', text: '실화', label: '실화', color: '#111111' },
  { kind: 'badge', text: '단독', label: '단독', color: '#00D4FF' },
  { kind: 'burst', text: 'HOT', label: '폭발', color: '#FFE14D' },
  { kind: 'question', label: '물음표', color: '#FFD400' },
  { kind: 'exclaim', label: '느낌표', color: '#FF2E4C' },
];
const STICKER_NAME = { arrow: '화살표', circle: '빨간 원', question: '물음표', exclaim: '느낌표', burst: '폭발', badge: '배지' };

/* ---------- presets ---------- */
const PRESETS = [
  {
    id: 'news', name: '뉴스 속보형', desc: '속보 띠 · 굵은 외곽선', scene: 'news',
    bg: { brightness: 96, contrast: 110, saturate: 110, vignette: 45, overlayOpacity: 12 },
    title: '충격 발표, 모두가 속았다 | 오늘 밤 9시 긴급 진단',
    layers: () => [
      textLayer({ role: 'badge', text: '긴급 속보', size: 54, x: 72, y: 90, box: 'block', boxColor: '#FF2E4C', stroke: 0, shadow: 6, shadowBlur: 14, shadowOpacity: 60 }),
      textLayer({ role: 'main', text: '충격 발표\n모두가 속았다', size: 138, x: 66, y: 330, fill: 'gradient', color: '#FFFFFF', color2: '#FFD3DA', stroke: 13, strokeColor: '#000000', stroke2: 5, stroke2Color: '#FF2E4C', shadow: 10, shadowBlur: 22 }),
      textLayer({ role: 'sub', text: '오늘 밤 9시, 전 국민이 알아야 할 진실', font: 'Noto Sans KR', size: 42, x: 72, y: 548, box: 'block', boxColor: '#000000', boxOpacity: 82, stroke: 0, color: '#FFE14D' }),
      stickerLayer({ kind: 'badge', text: '단독', color: '#FFD400', x: 1150, y: 92, scale: .9, rotation: 8 }),
    ],
  },
  {
    id: 'mystery', name: '미스터리 다큐형', desc: '시네마틱 · 시안 글로우', scene: 'mystery',
    bg: { brightness: 100, contrast: 115, saturate: 90, vignette: 70 },
    title: '30년 만에 밝혀진 그날의 비밀 [미제사건 다큐]',
    layers: () => [
      textLayer({ role: 'badge', text: '실화 기반', font: 'Do Hyeon', size: 42, x: 76, y: 112, box: 'pill', boxColor: '#00D4FF', color: '#00131A', stroke: 0 }),
      textLayer({ role: 'main', text: '아무도 몰랐던\n그날의 비밀', font: 'Noto Sans KR', size: 108, x: 70, y: 336, lineHeight: 1.14, fill: 'gradient', color: '#FFFFFF', color2: '#8BE9FF', stroke: 0, glow: 30, glowColor: '#00D4FF', shadow: 6, shadowBlur: 18 }),
      textLayer({ role: 'sub', text: '30년 만에 밝혀진 미제 사건의 전말', font: 'Do Hyeon', size: 46, x: 76, y: 548, color: '#CFE3E8', stroke: 0, shadow: 4, shadowBlur: 10 }),
      stickerLayer({ kind: 'question', x: 1155, y: 150, scale: .9, rotation: 12, color: '#00D4FF' }),
    ],
  },
  {
    id: 'finance', name: '재테크 경고형', desc: '경고 배지 · 하락 차트', scene: 'finance',
    bg: { brightness: 100, contrast: 110, saturate: 115, vignette: 40 },
    title: '지금 당장 팔아야 합니다… -47% 폭락 신호 3가지',
    layers: () => [
      textLayer({ role: 'badge', text: '경고', size: 58, x: 70, y: 96, rotation: -3, box: 'block', boxColor: '#FFD400', color: '#000000', stroke: 0, shadow: 6, shadowBlur: 14, shadowOpacity: 60 }),
      textLayer({ role: 'main', text: '지금 당장', size: 130, x: 64, y: 252, color: '#FFFFFF', stroke: 12, shadow: 8, shadowBlur: 16 }),
      textLayer({ role: 'main', text: '팔아야 합니다', size: 130, x: 64, y: 400, color: '#FF2E4C', stroke: 10, strokeColor: '#FFFFFF', stroke2: 9, stroke2Color: '#000000', shadow: 8, shadowBlur: 16 }),
      textLayer({ role: 'sub', text: '-47% 폭락 신호, 3가지 체크리스트', font: 'Noto Sans KR', size: 40, x: 68, y: 560, box: 'block', boxColor: '#FF2E4C', stroke: 0 }),
      stickerLayer({ kind: 'arrow', x: 1070, y: 470, scale: 1, rotation: 42, color: '#FF2E4C' }),
    ],
  },
  {
    id: 'vlog', name: '감성 브이로그형', desc: '파스텔 · 소프트 섀도', scene: 'vlog',
    bg: { brightness: 104, contrast: 96, saturate: 105, vignette: 18 },
    title: '퇴사 후 제주 한 달 살기 | 느리게 사는 연습 vlog',
    layers: () => [
      textLayer({ role: 'badge', text: 'VLOG', font: 'Jua', size: 42, x: 640, y: 150, align: 'center', box: 'pill', boxColor: '#FFFFFF', color: '#FF6F61', stroke: 0 }),
      textLayer({ role: 'main', text: '퇴사 후\n제주 한 달 살기', font: 'Jua', size: 116, x: 640, y: 344, align: 'center', lineHeight: 1.12, color: '#FFFFFF', stroke: 0, shadow: 6, shadowBlur: 26, shadowColor: '#5B2C8F', shadowOpacity: 55 }),
      textLayer({ role: 'sub', text: '느리게 사는 연습', font: 'Jua', size: 50, x: 640, y: 536, align: 'center', color: '#FFF6E9', stroke: 0, shadow: 3, shadowBlur: 14, shadowColor: '#5B2C8F', shadowOpacity: 50 }),
    ],
  },
  {
    id: 'game', name: '게임 하이라이트형', desc: '네온 · 그라데이션 임팩트', scene: 'game',
    bg: { brightness: 100, contrast: 115, saturate: 125, vignette: 35 },
    title: '이게 된다고?! 역대급 1:5 클러치 하이라이트',
    layers: () => [
      textLayer({ role: 'badge', text: '랭킹 1위', size: 50, x: 72, y: 96, rotation: -3, box: 'block', boxColor: '#00D4FF', color: '#00131A', stroke: 0 }),
      textLayer({ role: 'main', text: '이게 된다고?!', size: 156, x: 640, y: 362, align: 'center', rotation: -4, fill: 'gradient', color: '#FFF34D', color2: '#FF7A00', stroke: 13, strokeColor: '#000000', stroke2: 7, stroke2Color: '#FFFFFF', glow: 34, glowColor: '#FF2E4C' }),
      textLayer({ role: 'sub', text: '역대급 1:5 클러치 하이라이트', font: 'Do Hyeon', size: 56, x: 640, y: 548, align: 'center', color: '#FFFFFF', stroke: 8, strokeColor: '#000000' }),
      stickerLayer({ kind: 'burst', text: 'HOT', color: '#FF2E4C', x: 1150, y: 110, scale: .75, rotation: 10 }),
    ],
  },
];

/* ---------- background rendering ---------- */
function adjustPixels(g, b) {
  const d = g.getImageData(0, 0, TW, TH), p = d.data;
  const br = b.brightness / 100, ct = b.contrast / 100, sa = b.saturate / 100;
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i] * br, gg = p[i + 1] * br, bb = p[i + 2] * br;
    r = (r - 128) * ct + 128; gg = (gg - 128) * ct + 128; bb = (bb - 128) * ct + 128;
    const gray = .2126 * r + .7152 * gg + .0722 * bb;
    p[i] = gray + (r - gray) * sa; p[i + 1] = gray + (gg - gray) * sa; p[i + 2] = gray + (bb - gray) * sa;
  }
  g.putImageData(d, 0, 0);
}
function drawBg(g, bg) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#000'; g.fillRect(0, 0, TW, TH);
  const src = bg.source;
  if (src) {
    const iw = src.width, ih = src.height;
    const base = Math.max(TW / iw, TH / ih);
    const grow = bg.blur > 0 ? 1 + (bg.blur * 5) / Math.min(TW, TH) : 1;
    const dw = iw * base * bg.scale * grow, dh = ih * base * bg.scale * grow;
    const dx = (TW - dw) / 2 + bg.x, dy = (TH - dh) / 2 + bg.y;
    g.imageSmoothingQuality = 'high';
    if (FILTER_OK) {
      g.filter = `brightness(${bg.brightness}%) contrast(${bg.contrast}%) saturate(${bg.saturate}%)` + (bg.blur > 0 ? ` blur(${bg.blur}px)` : '');
      g.drawImage(src, dx, dy, dw, dh);
      g.filter = 'none';
    } else {
      if (bg.blur > 0) {
        const k = 1 / (1 + bg.blur / 2.5);
        const tmp = canvas(TW * k, TH * k);
        tmp.getContext('2d').drawImage(src, dx * k, dy * k, dw * k, dh * k);
        g.imageSmoothingEnabled = true;
        g.drawImage(tmp, 0, 0, TW, TH);
      } else g.drawImage(src, dx, dy, dw, dh);
      if (bg.brightness !== 100 || bg.contrast !== 100 || bg.saturate !== 100) adjustPixels(g, bg);
    }
  }
  g.restore();
}
function drawFx(g, bg) {
  if (bg.overlayOpacity > 0) { g.fillStyle = hexToRgba(bg.overlay, bg.overlayOpacity / 100); g.fillRect(0, 0, TW, TH); }
  if (bg.vignette > 0) {
    const v = bg.vignette / 100;
    const rg = g.createRadialGradient(TW / 2, TH / 2, TH * .22, TW / 2, TH / 2, TW * .74);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(.5, `rgba(0,0,0,${v * .22})`);
    rg.addColorStop(1, `rgba(0,0,0,${Math.min(1, v * .95)})`);
    g.fillStyle = rg; g.fillRect(0, 0, TW, TH);
  }
}
function clampBg(bg) {
  if (!bg.source) return;
  const base = Math.max(TW / bg.source.width, TH / bg.source.height) * bg.scale;
  const mx = Math.max(0, (bg.source.width * base - TW) / 2), my = Math.max(0, (bg.source.height * base - TH) / 2);
  bg.x = clamp(bg.x, -mx, mx); bg.y = clamp(bg.y, -my, my);
}

/* ---------- text & sticker rendering ---------- */
function drawTextLayer(g, L) {
  g.font = fontStr(L.font, L.size);
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.lineJoin = 'round'; g.miterLimit = 2;
  const lines = String(L.text ?? '').split('\n');
  const lh = L.size * L.lineHeight;
  const ws = lines.map(s => g.measureText(s).width);
  const hasBox = L.box !== 'none';
  const padX = hasBox ? L.size * .3 : 0, padY = hasBox ? L.size * .1 : 0;
  const totalH = lines.length * lh;
  const maxW = Math.max(1, ...ws);
  const blockW = maxW + padX * 2;
  const blockX = L.align === 'left' ? 0 : L.align === 'center' ? -blockW / 2 : -blockW;
  const lineLeft = i => { const lw = ws[i] + padX * 2; return L.align === 'left' ? 0 : L.align === 'center' ? -lw / 2 : -lw; };
  const lineCy = i => -totalH / 2 + lh * (i + .5);
  const yOff = L.size * .04;

  if (hasBox) {
    g.save();
    g.fillStyle = hexToRgba(L.boxColor, L.boxOpacity / 100);
    if (L.box === 'pill') {
      const bh = totalH + padY * 2;
      rr(g, blockX, -bh / 2, blockW, bh, Math.min(bh / 2, L.size * .7)); g.fill();
    } else {
      lines.forEach((s, i) => {
        if (!s.trim()) return;
        const lw = ws[i] + padX * 2, x = lineLeft(i), cy = lineCy(i);
        if (L.box === 'block') { const bh = L.size * 1.18; rr(g, x, cy - bh / 2, lw, bh, L.size * .07); g.fill(); }
        else {
          g.save(); g.translate(x, cy);
          g.transform(1, -.025, 0, 1, 0, 0);
          rr(g, -L.size * .06, -L.size * .02, lw + L.size * .12, L.size * .5, L.size * .08); g.fill();
          g.restore();
        }
      });
    }
    g.restore();
  }

  const tx = i => lineLeft(i) + padX, ty = i => lineCy(i) + yOff;
  const strokeAll = (w, c) => { g.lineWidth = w * 2; g.strokeStyle = c; lines.forEach((s, i) => g.strokeText(s, tx(i), ty(i))); };
  const fillStyleFor = i => {
    if (L.fill !== 'gradient') return L.color;
    const cy = lineCy(i), gr = g.createLinearGradient(0, cy - L.size * .48, 0, cy + L.size * .48);
    gr.addColorStop(0, L.color); gr.addColorStop(1, L.color2);
    return gr;
  };
  const fillAll = () => lines.forEach((s, i) => { g.fillStyle = fillStyleFor(i); g.fillText(s, tx(i), ty(i)); });
  const outer = (L.stroke || 0) + (L.stroke2 || 0);
  const silhouette = () => {
    if (L.stroke2 > 0) strokeAll(outer, L.stroke2Color);
    else if (L.stroke > 0) strokeAll(L.stroke, L.strokeColor);
    else fillAll();
  };

  if (L.glow > 0) {
    g.save(); g.shadowColor = L.glowColor; g.shadowBlur = L.glow; g.shadowOffsetX = g.shadowOffsetY = 0;
    silhouette(); silhouette(); g.restore();
  }
  if (L.shadow > 0 || L.shadowBlur > 0) {
    g.save();
    g.shadowColor = hexToRgba(L.shadowColor, L.shadowOpacity / 100);
    g.shadowBlur = L.shadowBlur; g.shadowOffsetX = L.shadow * .5; g.shadowOffsetY = L.shadow;
    silhouette(); g.restore();
  }
  if (L.stroke2 > 0) strokeAll(outer, L.stroke2Color);
  if (L.stroke > 0) strokeAll(L.stroke, L.strokeColor);
  fillAll();

  const left = Math.min(blockX, ...lines.map((_, i) => lineLeft(i)));
  L._local = { x: left - outer, y: -totalH / 2 - padY - outer, w: blockW + outer * 2, h: totalH + padY * 2 + outer * 2 };
}

function drawSticker(g, L) {
  const c = L.color;
  g.lineJoin = 'round'; g.lineCap = 'round';
  switch (L.kind) {
    case 'arrow': {
      g.beginPath();
      g.moveTo(-140, -26); g.lineTo(28, -26); g.lineTo(28, -66); g.lineTo(142, 0); g.lineTo(28, 66); g.lineTo(28, 26); g.lineTo(-140, 26);
      g.closePath();
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
      g.lineWidth = 14; g.strokeStyle = '#FFFFFF'; g.stroke(); g.restore();
      g.fillStyle = c; g.fill();
      const hg = g.createLinearGradient(0, -66, 0, 66);
      hg.addColorStop(0, 'rgba(255,255,255,.28)'); hg.addColorStop(.5, 'rgba(255,255,255,0)');
      g.fillStyle = hg; g.fill();
      L._local = { x: -150, y: -76, w: 302, h: 152 };
      break;
    }
    case 'circle': {
      g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12;
      g.strokeStyle = c; g.lineWidth = 15;
      g.beginPath(); g.ellipse(0, 0, 140, 96, -.05, .2, Math.PI * 2 - .02); g.stroke();
      g.lineWidth = 8; g.globalAlpha = .9;
      g.beginPath(); g.ellipse(3, -4, 134, 104, .07, -.5, .8); g.stroke();
      g.restore();
      L._local = { x: -156, y: -120, w: 312, h: 240 };
      break;
    }
    case 'badge': {
      g.font = fontStr('Black Han Sans', 70);
      const t = L.text || ' ';
      const tw = g.measureText(t).width, w = tw + 64, h = 108;
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20; g.shadowOffsetY = 8;
      rr(g, -w / 2, -h / 2, w, h, 16); g.fillStyle = c; g.fill(); g.restore();
      rr(g, -w / 2, -h / 2, w, h, 16); g.lineWidth = 6; g.strokeStyle = '#FFFFFF'; g.stroke();
      g.fillStyle = textOn(c); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t, 0, 4);
      L._local = { x: -w / 2 - 4, y: -h / 2 - 4, w: w + 8, h: h + 8 };
      break;
    }
    case 'burst': {
      const n = 14, R1 = 122, R2 = 90;
      g.beginPath();
      for (let i = 0; i < n * 2; i++) { const r = i % 2 ? R2 : R1, a = Math.PI * i / n - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath();
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
      g.fillStyle = c; g.fill(); g.restore();
      g.lineWidth = 7; g.strokeStyle = '#FFFFFF'; g.stroke();
      g.font = fontStr('Black Han Sans', 64); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(L.text || 'HOT', 0, 4);
      g.fillStyle = textOn(c); g.fillText(L.text || 'HOT', 0, 4);
      L._local = { x: -128, y: -128, w: 256, h: 256 };
      break;
    }
    case 'question':
    case 'exclaim': {
      const ch = L.kind === 'question' ? '?' : '!';
      g.font = fontStr('Black Han Sans', 250); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 22; g.shadowOffsetY = 8;
      g.lineWidth = 34; g.strokeStyle = '#000000'; g.strokeText(ch, 0, 10); g.restore();
      g.lineWidth = 16; g.strokeStyle = '#FFFFFF'; g.strokeText(ch, 0, 10);
      g.fillStyle = c; g.fillText(ch, 0, 10);
      const w = g.measureText(ch).width + 40;
      L._local = { x: -w / 2, y: -140, w, h: 290 };
      break;
    }
  }
}

function drawLayer(g, L) {
  g.save();
  g.translate(L.x, L.y);
  g.rotate((L.rotation || 0) * DEG);
  if (L.type === 'sticker') { g.scale(L.scale, L.scale); drawSticker(g, L); }
  else drawTextLayer(g, L);
  g.restore();
}

function renderThumbTo(g, st, { guides = false, cache = null } = {}) {
  if (cache) g.drawImage(cache, 0, 0); else drawBg(g, st.bg);
  drawFx(g, st.bg);
  for (const L of st.layers) {
    if (L.hidden) continue;
    drawLayer(g, L);
  }
  if (guides) drawThumbGuides(g);
}

/* ---------- guides & selection ---------- */
const layerScale = L => L.type === 'sticker' ? L.scale : 1;
function toWorld(L, lx, ly) {
  const s = layerScale(L), r = (L.rotation || 0) * DEG;
  lx *= s; ly *= s;
  return { x: L.x + lx * Math.cos(r) - ly * Math.sin(r), y: L.y + lx * Math.sin(r) + ly * Math.cos(r) };
}
function toLocal(L, px, py) {
  const s = layerScale(L), r = -(L.rotation || 0) * DEG;
  const dx = px - L.x, dy = py - L.y;
  return { x: (dx * Math.cos(r) - dy * Math.sin(r)) / s, y: (dx * Math.sin(r) + dy * Math.cos(r)) / s };
}
function hitLayer(L, px, py) {
  if (L.hidden || !L._local) return false;
  const p = toLocal(L, px, py), b = L._local, pad = 10 / layerScale(L);
  return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}
const handlePos = L => toWorld(L, L._local.x + L._local.w, L._local.y + L._local.h);

function drawThumbGuides(g) {
  g.save();
  if (T.guides) {
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5; g.setLineDash([10, 8]);
    for (let i = 1; i < 3; i++) {
      g.beginPath(); g.moveTo(TW * i / 3, 0); g.lineTo(TW * i / 3, TH); g.stroke();
      g.beginPath(); g.moveTo(0, TH * i / 3); g.lineTo(TW, TH * i / 3); g.stroke();
    }
    g.setLineDash([]);
    const bx = TW - 150, by = TH - 62;
    g.fillStyle = 'rgba(255,46,76,.28)'; rr(g, bx, by, 134, 46, 8); g.fill();
    g.strokeStyle = 'rgba(255,46,76,.9)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.font = '700 18px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('재생시간 가림', bx + 67, by + 23);
    g.fillStyle = 'rgba(0,212,255,.9)'; g.font = '700 16px "Noto Sans KR", sans-serif'; g.textAlign = 'left';
    g.fillText('3분할 가이드', 14, 22);
  }
  if (T.snap) {
    g.strokeStyle = '#00D4FF'; g.lineWidth = 2; g.setLineDash([6, 6]);
    if (T.snap.x) { g.beginPath(); g.moveTo(TW / 2, 0); g.lineTo(TW / 2, TH); g.stroke(); }
    if (T.snap.y) { g.beginPath(); g.moveTo(0, TH / 2); g.lineTo(TW, TH / 2); g.stroke(); }
    g.setLineDash([]);
  }
  if (T.selected === 'bg') {
    g.strokeStyle = 'rgba(0,212,255,.9)'; g.lineWidth = 4; g.setLineDash([14, 10]);
    g.strokeRect(2, 2, TW - 4, TH - 4); g.setLineDash([]);
    g.fillStyle = 'rgba(0,212,255,.95)'; rr(g, 12, 12, 330, 36, 8); g.fill();
    g.fillStyle = '#00131A'; g.font = '700 17px "Noto Sans KR", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('배경 선택 · 드래그 이동 · 휠/핀치 확대', 24, 31);
  }
  const L = selLayer();
  if (L && !L.hidden && L._local) {
    const s = layerScale(L), b = L._local;
    g.save();
    g.translate(L.x, L.y); g.rotate((L.rotation || 0) * DEG); g.scale(s, s);
    g.strokeStyle = '#00D4FF'; g.lineWidth = 2.5 / s; g.setLineDash([9 / s, 6 / s]);
    g.strokeRect(b.x, b.y, b.w, b.h);
    g.restore();
    const h = handlePos(L);
    g.fillStyle = '#FFFFFF'; g.strokeStyle = '#00D4FF'; g.lineWidth = 4; g.setLineDash([]);
    g.beginPath(); g.arc(h.x, h.y, 11, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.restore();
}

/* ---------- main render (with cached background) ---------- */
const bgCache = canvas(TW, TH);
const bgCtx = bgCache.getContext('2d', { willReadFrequently: !FILTER_OK });
let bgKey = '';
function updateBgCache() {
  const b = T.bg;
  const k = [b.srcId, b.x.toFixed(1), b.y.toFixed(1), b.scale.toFixed(3), b.brightness, b.contrast, b.saturate, b.blur].join('|');
  if (k === bgKey) return;
  bgKey = k;
  drawBg(bgCtx, b);
}
function renderThumb() {
  tctx.clearRect(0, 0, TW, TH);
  if (!T.ready) {
    tctx.fillStyle = '#0B0D12'; tctx.fillRect(0, 0, TW, TH);
    tctx.fillStyle = '#5C6477'; tctx.font = '600 28px sans-serif'; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
    tctx.fillText('폰트와 프리셋을 준비하는 중…', TW / 2, TH / 2);
    return;
  }
  updateBgCache();
  renderThumbTo(tctx, T, { guides: true, cache: bgCache });
}
let thumbQueued = false;
function requestThumb() {
  if (thumbQueued) return;
  thumbQueued = true;
  requestAnimationFrame(() => { thumbQueued = false; renderThumb(); });
}
function renderThumbClean() {
  const c = canvas(TW, TH), g = c.getContext('2d');
  updateBgCache();
  renderThumbTo(g, T, { cache: bgCache });
  return c;
}

/* ---------- selection & layer ops ---------- */
function selLayer() { return T.layers.find(l => l.id === T.selected) || null; }
function select(id) {
  if (T.selected === id) return;
  T.selected = id;
  renderLayerList(); renderLayerProps(); requestThumb();
}
function addText(role) {
  pushUndo();
  const d = ROLE_DEFAULTS[role];
  const same = T.layers.filter(l => l.type === 'text' && l.role === role).length;
  const L = textLayer({ ...d, x: d.x + same * 26, y: d.y + same * 26 });
  T.layers.push(L);
  T.selected = L.id;
  renderLayerList(); renderLayerProps(); requestThumb();
}
function addSticker(def) {
  pushUndo();
  const L = stickerLayer({ kind: def.kind, text: def.text || '', color: def.color, x: TW / 2 + (Math.random() - .5) * 160, y: TH / 2 + (Math.random() - .5) * 120, scale: .85 });
  T.layers.push(L);
  T.selected = L.id;
  renderLayerList(); renderLayerProps(); requestThumb();
}
function moveLayer(L, dir) {
  const i = T.layers.indexOf(L), j = i + dir;
  if (i < 0 || j < 0 || j >= T.layers.length) return;
  pushUndo();
  [T.layers[i], T.layers[j]] = [T.layers[j], T.layers[i]];
  renderLayerList(); requestThumb();
}
function dupLayer(L) {
  pushUndo();
  const c = JSON.parse(JSON.stringify(L));
  c.id = uid(); c.x += 28; c.y += 28; delete c._local;
  T.layers.splice(T.layers.indexOf(L) + 1, 0, c);
  T.selected = c.id;
  renderLayerList(); renderLayerProps(); requestThumb();
}
function removeLayer(L) {
  pushUndo();
  T.layers = T.layers.filter(x => x !== L);
  if (T.selected === L.id) T.selected = null;
  renderLayerList(); renderLayerProps(); requestThumb();
}
function getScaleVal(target) {
  if (target === 'bg') return T.bg.scale;
  return target.type === 'text' ? target.size : target.scale;
}
function setScaleVal(target, v) {
  if (target === 'bg') { T.bg.scale = clamp(v, 1, 4); clampBg(T.bg); bgRefs.scale && bgRefs.scale.setValue(Math.round(T.bg.scale * 100)); return; }
  if (target.type === 'text') target.size = clamp(v, 16, 320);
  else target.scale = clamp(v, .2, 4);
  syncPropsPanel();
}

/* ---------- undo history (썸네일 스튜디오) ---------- */
const UNDO_MAX = 40;
const undoStack = [];
const bgSourceById = new Map();
let undoCoalesceAt = 0;
function rememberBgSource() {
  if (T.bg.srcId && T.bg.source) bgSourceById.set(T.bg.srcId, T.bg.source);
}
function thumbSnapshot() {
  rememberBgSource();
  return JSON.stringify({
    bg: Object.assign({}, T.bg, { source: null }),
    layers: T.layers,
    selected: T.selected,
    presetId: T.presetId,
    feedTitle: T.feedTitle,
  });
}
function updateUndoBtn() {
  const b = $('#btnUndo');
  if (!b) return;
  b.disabled = undoStack.length <= 1;
  b.title = undoStack.length > 1 ? '되돌리기 (Ctrl+Z)' : '되돌릴 작업이 없습니다';
}
/* coalesce: one snapshot per continuous slider drag / typing burst */
function pushUndo(coalesce = false) {
  if (!T.ready) return;
  const now = performance.now();
  if (coalesce && now - undoCoalesceAt < 450) { undoCoalesceAt = now; return; }
  undoCoalesceAt = now;
  const s = thumbSnapshot();
  if (undoStack[undoStack.length - 1] === s) return;
  undoStack.push(s);
  if (undoStack.length > UNDO_MAX) undoStack.shift();
  updateUndoBtn();
}
function resolveBgSource(srcId) {
  if (!srcId) return null;
  if (bgSourceById.has(srcId)) return bgSourceById.get(srcId);
  if (srcId.indexOf('scene:') === 0) return getScene(srcId.split(':')[1]);
  return T.bg.source;
}
function undoThumb() {
  if (undoStack.length <= 1) { toast('되돌릴 작업이 없습니다'); return; }
  const prev = JSON.parse(undoStack.pop());
  const keepSel = T.selected;
  T.bg = Object.assign(defaultBg(), prev.bg, { source: resolveBgSource(prev.bg.srcId) });
  T.layers = prev.layers || [];
  T.presetId = prev.presetId;
  T.feedTitle = prev.feedTitle;
  const exists = id => id === 'bg' ? !!T.bg.source : T.layers.some(l => l.id === id);
  T.selected = (keepSel && exists(keepSel)) ? keepSel : (prev.selected && exists(prev.selected) ? prev.selected : null);
  $$('.preset').forEach(b => b.classList.toggle('is-active', b.dataset.id === T.presetId));
  renderLayerList(); renderLayerProps(); renderBgProps(); requestThumb();
  updateUndoBtn();
  toast('되돌렸습니다');
}

/* ---------- layer list ---------- */
function layerLabel(L) {
  if (L.type === 'text') return (L.text || '').replace(/\n/g, ' ').trim() || '(빈 텍스트)';
  return '스티커 · ' + (L.kind === 'badge' || L.kind === 'burst' ? (L.text || STICKER_NAME[L.kind]) : STICKER_NAME[L.kind]);
}
function renderLayerList() {
  const ul = $('#layerList');
  ul.innerHTML = '';
  if (!T.layers.length) { ul.append(el('li', { class: 'empty' }, '레이어가 없습니다. 위에서 텍스트나 스티커를 추가하세요.')); return; }
  [...T.layers].reverse().forEach(L => {
    const tag = L.type === 'sticker' ? '★' : ({ main: 'T', sub: 't', badge: 'B' }[L.role] || 'T');
    const li = el('li', { class: 'layer' + (L.id === T.selected ? ' is-sel' : '') + (L.hidden ? ' is-hidden' : '') },
      el('span', { class: 'ico ' + (L.type === 'sticker' ? 'st' : L.role) }, tag),
      el('span', { class: 'name', title: layerLabel(L) }, layerLabel(L)),
      el('span', { class: 'acts' },
        iconBtn(L.hidden ? 'eyeOff' : 'eye', L.hidden ? '보이기' : '숨기기', () => { pushUndo(); L.hidden = !L.hidden; renderLayerList(); requestThumb(); }),
        iconBtn('up', '앞으로', () => moveLayer(L, 1)),
        iconBtn('down', '뒤로', () => moveLayer(L, -1)),
        iconBtn('copy', '복제 (Ctrl+D)', () => dupLayer(L)),
        iconBtn('trash', '삭제 (Delete)', () => removeLayer(L))));
    li.addEventListener('click', () => select(L.id));
    ul.append(li);
  });
}

/* ---------- properties panel ---------- */
let propRefs = {};
function changeAlign(L, v) {
  pushUndo();
  if (!L._local) { L.align = v; return; }
  const left = L.x + L._local.x, w = L._local.w;
  L.align = v;
  L.x = left + (v === 'left' ? 0 : v === 'center' ? w / 2 : w);
}
function syncPropsPanel() {
  const L = selLayer();
  if (!L || !propRefs.size) return;
  propRefs.size.setValue(L.type === 'text' ? Math.round(L.size) : Math.round(L.scale * 100));
}
function renderLayerProps() {
  const box = $('#layerProps'), title = $('#layerPropsTitle');
  box.innerHTML = ''; propRefs = {};
  const up = () => requestThumb();
  if (T.selected === 'bg') {
    title.textContent = '배경 선택됨';
    box.append(el('p', { class: 'muted-note' }, '캔버스를 드래그해 배경 위치를 옮기고, 마우스 휠·핀치 또는 아래 [배경 확대] 슬라이더로 크기를 조절하세요.'));
    return;
  }
  const L = selLayer();
  if (!L) {
    title.textContent = '선택 레이어';
    box.append(el('div', { class: 'empty-state' }, '캔버스에서 텍스트·스티커를 클릭하거나\n왼쪽에서 새 레이어를 추가하세요.'));
    return;
  }
  const actions = el('div', { class: 'quick-row' },
    el('button', { class: 'btn sm', type: 'button', onclick: () => {
      if (L.type === 'text') { changeAlign(L, 'center'); L.x = TW / 2; renderLayerProps(); } else L.x = TW / 2;
      up();
    } }, '가로 중앙'),
    el('button', { class: 'btn sm', type: 'button', onclick: () => dupLayer(L) }, '복제'),
    el('button', { class: 'btn sm danger', type: 'button', onclick: () => removeLayer(L) }, '삭제'));

  if (L.type === 'text') {
    title.textContent = (ROLE_NAME[L.role] || '텍스트') + ' 레이어';
    box.append(
      ctlText('텍스트 (Enter 줄바꿈)', L.text, v => { L.text = v; up(); renderLayerList(); }, { multiline: true }),
      ctlSelect('폰트', FONT_OPTS, L.font, v => { L.font = v; up(); }),
      propRefs.size = ctlRange('크기', { min: 16, max: 320, value: Math.round(L.size), unit: 'px' }, v => { L.size = v; up(); }),
      grid2(
        ctlSeg('정렬', [{ value: 'left', label: '좌' }, { value: 'center', label: '중' }, { value: 'right', label: '우' }], L.align, v => { changeAlign(L, v); up(); }),
        ctlRange('회전', { min: -45, max: 45, value: L.rotation, unit: '°', reset: 0 }, v => { L.rotation = v; up(); })),
      ctlRange('줄 간격', { min: .8, max: 1.6, step: .02, value: L.lineHeight, fmt: v => v.toFixed(2) }, v => { L.lineHeight = v; up(); }),
      subTitle('채우기'),
      ctlSeg(null, [{ value: 'solid', label: '단색' }, { value: 'gradient', label: '그라데이션' }], L.fill, v => { L.fill = v; up(); renderLayerProps(); }),
      ctlColor(L.fill === 'gradient' ? '위쪽 색' : '글자 색', L.color, v => { L.color = v; up(); }),
      L.fill === 'gradient' ? ctlColor('아래쪽 색', L.color2, v => { L.color2 = v; up(); }, ['#FFE14D', '#FF7A00', '#FF2E4C', '#8BE9FF', '#7CFF6B', '#FFFFFF']) : null,
      subTitle('외곽선 (Stroke)'),
      ctlRange('외곽선 두께', { min: 0, max: 40, value: L.stroke, unit: 'px' }, v => { L.stroke = v; up(); }),
      ctlColor('외곽선 색', L.strokeColor, v => { L.strokeColor = v; up(); }),
      ctlRange('2중 외곽선 (바깥)', { min: 0, max: 30, value: L.stroke2, unit: 'px' }, v => { L.stroke2 = v; up(); }),
      ctlColor('2중 외곽선 색', L.stroke2Color, v => { L.stroke2Color = v; up(); }),
      subTitle('그림자 · 글로우'),
      grid2(
        ctlRange('그림자 거리', { min: 0, max: 40, value: L.shadow, unit: 'px' }, v => { L.shadow = v; up(); }),
        ctlRange('그림자 흐림', { min: 0, max: 60, value: L.shadowBlur, unit: 'px' }, v => { L.shadowBlur = v; up(); })),
      ctlRange('그림자 농도', { min: 0, max: 100, value: L.shadowOpacity, unit: '%' }, v => { L.shadowOpacity = v; up(); }),
      ctlColor('그림자 색', L.shadowColor, v => { L.shadowColor = v; up(); }),
      ctlRange('글로우', { min: 0, max: 80, value: L.glow, unit: 'px' }, v => { L.glow = v; up(); }),
      ctlColor('글로우 색', L.glowColor, v => { L.glowColor = v; up(); }, ['#00D4FF', '#FF2E4C', '#FFE14D', '#B14DFF', '#7CFF6B', '#FFFFFF']),
      subTitle('형광 하이라이트 박스'),
      ctlSeg(null, [{ value: 'none', label: '없음' }, { value: 'block', label: '블록' }, { value: 'marker', label: '형광펜' }, { value: 'pill', label: '라운드' }], L.box, v => { L.box = v; up(); }),
      ctlColor('박스 색', L.boxColor, v => { L.boxColor = v; up(); }, ['#FF2E4C', '#FFE14D', '#00D4FF', '#7CFF6B', '#000000', '#FFFFFF']),
      ctlRange('박스 불투명도', { min: 0, max: 100, value: L.boxOpacity, unit: '%' }, v => { L.boxOpacity = v; up(); }),
      actions);
  } else {
    title.textContent = '스티커 · ' + STICKER_NAME[L.kind];
    box.append(
      (L.kind === 'badge' || L.kind === 'burst') ? ctlText('문구', L.text, v => { L.text = v; up(); renderLayerList(); }) : null,
      ctlColor('색상', L.color, v => { L.color = v; up(); }, ['#FF2E4C', '#FFD400', '#00D4FF', '#111111', '#FFFFFF', '#7CFF6B']),
      propRefs.size = ctlRange('크기', { min: 20, max: 400, value: Math.round(L.scale * 100), unit: '%' }, v => { L.scale = v / 100; up(); }),
      ctlRange('회전', { min: -180, max: 180, value: L.rotation, unit: '°', reset: 0 }, v => { L.rotation = v; up(); }),
      actions);
  }
}

const bgRefs = {};
function renderBgProps() {
  const b = T.bg, box = $('#bgProps'), up = () => requestThumb();
  box.innerHTML = '';
  box.append(
    bgRefs.scale = ctlRange('배경 확대', { min: 100, max: 400, value: Math.round(b.scale * 100), unit: '%', reset: 100 }, v => { b.scale = v / 100; clampBg(b); up(); }),
    ctlRange('밝기', { min: 40, max: 160, value: b.brightness, unit: '%', reset: 100 }, v => { b.brightness = v; up(); }),
    ctlRange('대비', { min: 40, max: 180, value: b.contrast, unit: '%', reset: 100 }, v => { b.contrast = v; up(); }),
    ctlRange('채도', { min: 0, max: 220, value: b.saturate, unit: '%', reset: 100 }, v => { b.saturate = v; up(); }),
    ctlRange('비네팅', { min: 0, max: 100, value: b.vignette, unit: '%', reset: 30 }, v => { b.vignette = v; up(); }),
    ctlRange('배경 블러', { min: 0, max: 24, step: .5, value: b.blur, unit: 'px', reset: 0 }, v => { b.blur = v; up(); }),
    subTitle('컬러 오버레이 (가독성)'),
    ctlColor('색상', b.overlay, v => { b.overlay = v; up(); }, ['#000000', '#0B1638', '#3A0010', '#FF2E4C', '#00D4FF', '#FFFFFF']),
    ctlRange('강도', { min: 0, max: 90, value: b.overlayOpacity, unit: '%', reset: 0 }, v => { b.overlayOpacity = v; up(); }),
    el('div', { class: 'quick-row' },
      el('button', { class: 'btn sm', type: 'button', onclick: () => { b.x = 0; b.y = 0; up(); } }, '위치 가운데로'),
      el('button', { class: 'btn sm', type: 'button', onclick: () => select('bg') }, '배경 선택')));
}

/* ---------- presets & stickers UI ---------- */
function buildPresetList() {
  const wrap = $('#presetList');
  wrap.innerHTML = '';
  const big = canvas(TW, TH), bg = big.getContext('2d');
  const small = canvas(640, 360), sg = small.getContext('2d');
  sg.imageSmoothingQuality = 'high';
  for (const p of PRESETS) {
    const st = { bg: Object.assign(defaultBg(), p.bg, { source: getScene(p.scene) }), layers: p.layers() };
    renderThumbTo(bg, st);
    sg.drawImage(big, 0, 0, 640, 360);
    p.thumbURL = small.toDataURL('image/jpeg', .86);
    const btn = el('button', { class: 'preset', type: 'button', 'data-id': p.id },
      el('img', { src: p.thumbURL, alt: p.name }),
      el('div', null, el('b', null, p.name), el('span', null, p.desc)));
    btn.addEventListener('click', () => applyPreset(p, true));
    wrap.append(btn);
  }
}
function applyPreset(p, fromUser = false) {
  if (fromUser) pushUndo();
  const keepUpload = T.bg.isUpload;
  if (!keepUpload) { T.bg.source = getScene(p.scene); T.bg.srcId = 'scene:' + p.scene; }
  Object.assign(T.bg, { x: 0, y: 0, scale: 1, brightness: 100, contrast: 100, saturate: 100, vignette: 30, blur: 0, overlay: '#000000', overlayOpacity: 0 }, p.bg);
  if (keepUpload) T.bg.overlayOpacity = Math.max(T.bg.overlayOpacity, 18);
  T.layers = p.layers();
  T.presetId = p.id;
  T.selected = null;
  T.feedTitle = p.title;
  $$('.preset').forEach(b => b.classList.toggle('is-active', b.dataset.id === p.id));
  renderLayerList(); renderLayerProps(); renderBgProps(); requestThumb();
  if (fromUser) toast(keepUpload ? `'${p.name}' 스타일 적용 · 업로드한 배경은 유지됩니다` : `'${p.name}' 프리셋 적용`);
}
function buildStickerGrid() {
  const grid = $('#stickerGrid');
  grid.innerHTML = '';
  STICKERS.forEach(def => {
    const c = canvas(200, 140), g = c.getContext('2d');
    const L = stickerLayer({ kind: def.kind, text: def.text || '', color: def.color, x: 100, y: 70, scale: 1 });
    drawLayer(g, L);
    L.scale = Math.min(.72, 176 / L._local.w, 122 / L._local.h);
    g.clearRect(0, 0, 200, 140);
    drawLayer(g, L);
    const b = el('button', { class: 'sticker-btn', type: 'button', title: def.label + ' 추가' }, c, el('span', null, def.label));
    b.addEventListener('click', () => addSticker(def));
    grid.append(b);
  });
}

/* ---------- background upload ---------- */
async function loadBgFile(file) {
  if (!isImageFile(file)) { toast('이미지 파일만 배경으로 쓸 수 있어요', 'err'); return; }
  try {
    const c = await fileToCanvas(file, 2560);
    pushUndo();
    Object.assign(T.bg, { source: c, srcId: 'up:' + uid(), isUpload: true, x: 0, y: 0, scale: 1 });
    T.selected = 'bg';
    renderBgProps(); renderLayerProps(); renderLayerList(); requestThumb();
    toast('배경 이미지 적용 · 드래그로 위치를 조정하세요');
  } catch (e) {
    console.warn(e);
    toast('이미지를 불러오지 못했습니다 (HEIC는 JPG/PNG로 변환해 주세요)', 'err');
  }
}
function revertBg() {
  pushUndo();
  const p = PRESETS.find(x => x.id === T.presetId) || PRESETS[0];
  Object.assign(T.bg, { source: getScene(p.scene), srcId: 'scene:' + p.scene, isUpload: false, x: 0, y: 0, scale: 1 });
  if (T.selected === 'bg') T.selected = null;
  renderBgProps(); renderLayerProps(); requestThumb();
  toast('프리셋 배경으로 되돌렸습니다');
}

/* ---------- canvas pointer interaction ---------- */
const pointers = new Map();
let drag = null, pinch = null;
function canvasPt(e) {
  const r = tCanvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * TW / r.width, y: (e.clientY - r.top) * TH / r.height };
}
const cssToCanvas = px => px * TW / tCanvas.getBoundingClientRect().width;
function hitHandle(p) {
  const L = selLayer();
  if (!L || L.hidden || !L._local) return null;
  const h = handlePos(L);
  return Math.hypot(p.x - h.x, p.y - h.y) < Math.max(16, cssToCanvas(18)) ? L : null;
}
function topHit(p) {
  for (let i = T.layers.length - 1; i >= 0; i--) if (hitLayer(T.layers[i], p.x, p.y)) return T.layers[i];
  return null;
}
tCanvas.addEventListener('pointerdown', e => {
  if (!T.ready) return;
  e.preventDefault();
  tCanvas.setPointerCapture(e.pointerId);
  const p = canvasPt(e);
  pointers.set(e.pointerId, p);
  if (pointers.size === 2) {
    const target = selLayer() || (T.selected === 'bg' ? 'bg' : null);
    const [a, b] = [...pointers.values()];
    if (target) pinch = { target, v0: getScaleVal(target), d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)) };
    if (target) pushUndo();
    drag = null;
    return;
  }
  const hL = hitHandle(p);
  if (hL) { pushUndo(); drag = { mode: 'resize', L: hL, d0: Math.max(10, Math.hypot(p.x - hL.x, p.y - hL.y)), v0: getScaleVal(hL) }; return; }
  const hit = topHit(p);
  if (hit) {
    select(hit.id);
    pushUndo();
    drag = { mode: 'move', L: hit, sx: p.x, sy: p.y, ox: hit.x, oy: hit.y };
  } else if (T.bg.source) {
    select('bg');
    pushUndo();
    drag = { mode: 'bg', sx: p.x, sy: p.y, ox: T.bg.x, oy: T.bg.y };
  } else select(null);
});
tCanvas.addEventListener('pointermove', e => {
  const p = canvasPt(e);
  if (!pointers.has(e.pointerId)) {
    if (e.pointerType === 'mouse' && T.ready) tCanvas.style.cursor = hitHandle(p) ? 'nwse-resize' : topHit(p) ? 'move' : T.bg.source ? 'grab' : 'default';
    return;
  }
  pointers.set(e.pointerId, p);
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    setScaleVal(pinch.target, pinch.v0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0);
    requestThumb();
    return;
  }
  if (!drag) return;
  if (drag.mode === 'move') {
    const L = drag.L;
    let nx = drag.ox + p.x - drag.sx, ny = drag.oy + p.y - drag.sy;
    T.snap = { x: false, y: false };
    if (L._local && !e.altKey) {
      const s = layerScale(L);
      const cxo = (L._local.x + L._local.w / 2) * s, cyo = (L._local.y + L._local.h / 2) * s;
      const th = cssToCanvas(7);
      if (Math.abs(nx + cxo - TW / 2) < th) { nx = TW / 2 - cxo; T.snap.x = true; }
      if (Math.abs(ny + cyo - TH / 2) < th) { ny = TH / 2 - cyo; T.snap.y = true; }
    }
    L.x = nx; L.y = ny;
  } else if (drag.mode === 'bg') {
    T.bg.x = drag.ox + p.x - drag.sx; T.bg.y = drag.oy + p.y - drag.sy;
    clampBg(T.bg);
    tCanvas.style.cursor = 'grabbing';
  } else if (drag.mode === 'resize') {
    setScaleVal(drag.L, drag.v0 * Math.hypot(p.x - drag.L.x, p.y - drag.L.y) / drag.d0);
  }
  requestThumb();
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (pointers.size === 0) { drag = null; T.snap = null; requestThumb(); }
}
tCanvas.addEventListener('pointerup', endPointer);
tCanvas.addEventListener('pointercancel', endPointer);
tCanvas.addEventListener('wheel', e => {
  const target = selLayer() || (T.selected === 'bg' ? 'bg' : null);
  if (!target) return;
  e.preventDefault();
  pushUndo(true);
  setScaleVal(target, getScaleVal(target) * Math.exp(-e.deltaY * .0015));
  requestThumb();
}, { passive: false });

/* ---------- download ---------- */
function downloadThumb() {
  if (!T.ready) return;
  renderThumbClean().toBlob(b => {
    if (!b) return toast('PNG 생성에 실패했습니다', 'err');
    downloadBlob(b, `tubekit-thumbnail-${stamp()}.png`);
    toast('1280×720 PNG를 다운로드했습니다');
  }, 'image/png');
}

/* =========================================================
   4. YouTube feed preview
   ========================================================= */
const Feed = { device: 'pc', theme: 'dark', mark: true, mineURL: '', filler: null };
const FILLER = [
  ['요즘 난리 난 자취 요리, 10분 만에 끝내는 레시피', '오늘뭐먹지', '조회수 87만회', '1주 전', '10:21'],
  ['아이폰 vs 갤럭시, 1년 써 보고 내린 결론', '테크리뷰룸', '조회수 152만회', '3주 전', '15:48'],
  ['서울 야경 명소 BEST 7 (현지인 추천 코스)', '여행하는 J', '조회수 23만회', '4일 전', '8:05'],
  ['직장인이 알려 주는 엑셀 자동화 꿀팁 5가지', '일잘러 연구소', '조회수 41만회', '2개월 전', '22:10'],
  ['30일 동안 매일 만 보 걷기 했더니 생긴 변화', '건강한하루', '조회수 64만회', '5일 전', '12:47'],
  ['역대 최고의 반전 결말 영화 TOP 10', '무비토크', '조회수 210만회', '1년 전', '18:32'],
  ['3분 만에 이해하는 금리와 환율', '경제 한입', '조회수 33만회', '6일 전', '3:12'],
  ['새벽 감성 로파이 플레이리스트 · 공부할 때 듣기 좋은', 'lofi seoul', '조회수 5.6만회', '실시간', '1:02:33'],
];
const AVATARS = ['linear-gradient(135deg,#f7971e,#ffd200)', 'linear-gradient(135deg,#4facfe,#00f2fe)', 'linear-gradient(135deg,#43e97b,#38f9d7)', 'linear-gradient(135deg,#fa709a,#fee140)', 'linear-gradient(135deg,#a18cd1,#fbc2eb)', 'linear-gradient(135deg,#ff6a00,#ee0979)', 'linear-gradient(135deg,#30cfd0,#330867)', 'linear-gradient(135deg,#5ee7df,#b490ca)'];
function fillerThumbs() {
  if (!Feed.filler) {
    Feed.filler = {};
    ['mountains', 'city', 'ocean'].forEach(k => {
      const c = canvas(640, 360);
      c.getContext('2d').drawImage(makeScene(k, 1280, 720), 0, 0, 640, 360);
      Feed.filler[k] = c.toDataURL('image/jpeg', .82);
    });
  }
  const presetThumbs = PRESETS.filter(p => p.thumbURL && (T.bg.isUpload || p.id !== T.presetId)).map(p => p.thumbURL);
  const sceneThumbs = Object.values(Feed.filler);
  const out = [];
  for (let i = 0; out.length < FILLER.length; i++) {
    out.push(i % 2 === 0 ? (presetThumbs[(i / 2) % presetThumbs.length] || sceneThumbs[0]) : sceneThumbs[((i - 1) / 2) % sceneThumbs.length]);
  }
  return out;
}
function openFeed() {
  if (!T.ready) return;
  Feed.mineURL = renderThumbClean().toDataURL('image/jpeg', .92);
  $('#feedTitle').value = T.feedTitle || T.layers.filter(l => l.type === 'text' && l.role === 'main').map(l => l.text.replace(/\n/g, ' ')).join(' ') || '내 영상 제목';
  $('#feedModal').hidden = false;
  renderFeed();
}
function closeFeed() { $('#feedModal').hidden = true; }
function cardHTML(c) {
  const mine = c.mine && Feed.mark;
  return `<div class="yt-card${mine ? ' mine' : ''}">
    <div class="th"><img src="${c.img}" alt=""><span class="dur">${esc(c.dur)}</span></div>
    <div class="info"><div class="av" style="background:${c.av}"></div>
      <div class="tx">${mine ? '<span class="mine-tag">▲ 내 썸네일</span>' : ''}<h3 class="tt">${esc(c.title)}</h3><div class="ch">${esc(c.ch)}</div><div class="mt">${esc(c.meta)}</div></div>
      <div class="dots"><i></i><i></i><i></i></div></div></div>`;
}
function renderFeed() {
  const v = {
    title: $('#feedTitle').value.trim() || '제목을 입력하세요',
    ch: $('#feedChannel').value.trim() || '내 채널',
    views: $('#feedViews').value.trim(), ago: $('#feedAgo').value.trim(), dur: $('#feedDuration').value.trim() || '0:00',
  };
  T.feedTitle = $('#feedTitle').value;
  const imgs = fillerThumbs();
  const others = FILLER.map((f, i) => ({ img: imgs[i], title: f[0], ch: f[1], meta: `${f[2]} · ${f[3]}`, dur: f[4], av: AVATARS[i % AVATARS.length] }));
  const mine = { img: Feed.mineURL, title: v.title, ch: v.ch, meta: [v.views, v.ago].filter(Boolean).join(' · '), dur: v.dur, av: 'linear-gradient(135deg,#FF2E4C,#00D4FF)', mine: true };
  const chips = ['전체', '게임', '뉴스', '음악', '실시간', '요리', '최근에 업로드된 동영상', '새로운 맞춤 동영상', '팟캐스트']
    .map((c, i) => `<span class="yt-chip${i === 0 ? ' on' : ''}">${c}</span>`).join('');
  const logo = '<div class="yt-logo"><i></i><span>홈</span></div>';
  const view = $('#feedView');
  if (Feed.device === 'pc') {
    const list = [others[0], mine, ...others.slice(1)];
    view.className = 'feed-root pc';
    view.innerHTML = `<div class="yt ${Feed.theme}">
      <div class="yt-top"><div class="yt-burger"><i></i><i></i><i></i></div>${logo}
        <div class="yt-search"><span>검색</span><b></b></div>
        <div class="yt-icons"><span class="yt-ic"></span><span class="yt-ic round"></span><span class="yt-avatar"></span></div></div>
      <div class="yt-body"><nav class="yt-side">${['홈', 'Shorts', '구독', '내 페이지', '기록'].map(s => `<div><i></i>${s}</div>`).join('')}</nav>
        <div class="yt-main"><div class="yt-chips">${chips}</div><div class="yt-grid">${list.map(cardHTML).join('')}</div></div></div></div>`;
  } else {
    const list = [mine, ...others.slice(0, 6)];
    view.className = 'feed-root mobile';
    view.innerHTML = `<div class="phone"><div class="phone-notch"></div><div class="yt m ${Feed.theme}">
      <div class="yt-top">${logo}<div class="yt-icons"><span class="yt-ic"></span><span class="yt-ic round"></span><span class="yt-avatar"></span></div></div>
      <div class="yt-chips">${chips}</div><div class="yt-grid">${list.map(cardHTML).join('')}</div>
      <div class="yt-tabbar"><span><i></i>홈</span><span><i></i>Shorts</span><span class="plus"><i></i></span><span><i></i>구독</span><span><i></i>내 페이지</span></div></div></div>`;
  }
  fitFeed();
}
function fitFeed() {
  const view = $('#feedView'), stage = $('#feedStage');
  if (Feed.device === 'pc') {
    const k = Math.min(1, (stage.clientWidth - 8) / 1180);
    view.style.zoom = k < 1 ? k : '';
  } else view.style.zoom = '';
}

/* =========================================================
   5. SHORTS MAKER
   ========================================================= */
const SW = 1080, SH = 1920;
const sCanvas = $('#shortsCanvas');
sCanvas.width = SW; sCanvas.height = SH;
const sctx = sCanvas.getContext('2d');

const defaultCap = () => ({ font: 'Black Han Sans', size: 88, color: '#FFFFFF', hl: '#FFE14D', stroke: 10, strokeColor: '#000000', box: false, boxColor: '#000000', boxOpacity: 55, pos: 'bottom', shadow: true });
const S = { clips: [], sel: null, t: 0, playing: false, fade: .6, edgeFade: false, safe: true, bgm: null, volume: 80, format: 'auto', fps: 30, exporting: false };
const MOTIONS = [
  { value: 'zoomIn', label: '줌 인' }, { value: 'zoomOut', label: '줌 아웃' },
  { value: 'panLR', label: '팬 →' }, { value: 'panRL', label: '팬 ←' },
  { value: 'panTB', label: '팬 ↓' }, { value: 'panBT', label: '팬 ↑' },
  { value: 'static', label: '정지' },
];
const MOTION_LABEL = Object.fromEntries(MOTIONS.map(m => [m.value, m.label]));
const MOTION_CYCLE = ['zoomIn', 'panLR', 'zoomOut', 'panRL'];

function makeClipThumb(src) {
  const c = canvas(108, 192), g = c.getContext('2d');
  const s = Math.max(108 / src.width, 192 / src.height), dw = src.width * s, dh = src.height * s;
  g.drawImage(src, (108 - dw) / 2, (192 - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', .8);
}
function mkClip(src, name, o = {}) {
  return Object.assign({ id: uid(), src, name, thumb: makeClipThumb(src), duration: 3, motion: 'zoomIn', intensity: 18, caption: '', cap: defaultCap() }, o);
}
const totalDur = () => S.clips.reduce((a, c) => a + c.duration, 0);
function clipStart(idx) { let a = 0; for (let i = 0; i < idx; i++) a += S.clips[i].duration; return a; }
function clipIndexAt(t) {
  let acc = 0;
  for (let i = 0; i < S.clips.length; i++) {
    const d = S.clips[i].duration;
    if (t < acc + d || i === S.clips.length - 1) return { i, start: acc };
    acc += d;
  }
  return { i: -1, start: 0 };
}
function fadeLen(i) { // crossfade length between clip i-1 and clip i
  if (i <= 0 || i >= S.clips.length || S.fade <= 0) return 0;
  return Math.min(S.fade, S.clips[i - 1].duration / 2, S.clips[i].duration / 2);
}

/* ---------- caption (rich text: *강조*) ---------- */
function parseRich(text) {
  const out = []; let hl = false;
  for (const ch of String(text)) { if (ch === '*') { hl = !hl; continue; } out.push({ ch, hl }); }
  return out;
}
function wrapRich(g, chars, maxW) {
  const W = arr => g.measureText(arr.map(c => c.ch).join('')).width;
  const trim = arr => { let e = arr.length; while (e > 0 && arr[e - 1].ch === ' ') e--; return arr.slice(0, e); };
  const lines = [], paras = [[]];
  for (const c of chars) { if (c.ch === '\n') paras.push([]); else paras[paras.length - 1].push(c); }
  for (const para of paras) {
    const words = []; let w = [];
    for (const c of para) { w.push(c); if (c.ch === ' ') { words.push(w); w = []; } }
    if (w.length) words.push(w);
    let line = [];
    for (const word of words) {
      const test = line.concat(word);
      if (W(trim(test)) <= maxW) { line = test; continue; }
      if (line.length) { lines.push(trim(line)); line = []; }
      if (W(trim(word)) <= maxW) { line = word.slice(); continue; }
      for (const c of word) {
        if (line.length && W(trim(line.concat(c))) > maxW) { lines.push(trim(line)); line = []; }
        line.push(c);
      }
    }
    lines.push(trim(line));
  }
  return lines;
}
function drawCaption(g, text, st) {
  if (!String(text).trim()) return;
  g.save();
  g.font = fontStr(st.font, st.size);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round'; g.miterLimit = 2;
  const lines = wrapRich(g, parseRich(text), SW - 300);
  const lh = st.size * 1.28, H = lines.length * lh;
  const cy = st.pos === 'top' ? SH * .13 + H / 2 : st.pos === 'middle' ? SH * .47 : SH * .765 - H / 2;
  const y0 = cy - H / 2;
  lines.forEach((ln, i) => {
    const s = ln.map(c => c.ch).join('');
    if (!s) return;
    const w = g.measureText(s).width, x = SW / 2 - w / 2, y = y0 + lh * (i + .5) + st.size * .04;
    if (st.box) {
      const px = st.size * .32, bh = st.size * 1.22;
      g.fillStyle = hexToRgba(st.boxColor, st.boxOpacity / 100);
      rr(g, x - px, y - bh / 2 - st.size * .04, w + px * 2, bh, st.size * .22); g.fill();
    }
    if (st.shadow) {
      g.save();
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = st.size * .28; g.shadowOffsetY = st.size * .06;
      if (st.stroke > 0) { g.lineWidth = st.stroke * 2; g.strokeStyle = st.strokeColor; g.strokeText(s, x, y); }
      else { g.fillStyle = st.color; g.fillText(s, x, y); }
      g.restore();
    }
    if (st.stroke > 0) { g.lineWidth = st.stroke * 2; g.strokeStyle = st.strokeColor; g.strokeText(s, x, y); }
    let cx = x, run = '', hl = ln[0].hl;
    const flush = () => { if (!run) return; g.fillStyle = hl ? st.hl : st.color; g.fillText(run, cx, y); cx += g.measureText(run).width; run = ''; };
    for (const c of ln) { if (c.hl !== hl) { flush(); hl = c.hl; } run += c.ch; }
    flush();
  });
  g.restore();
}

/* ---------- frame rendering ---------- */
function drawClipFrame(g, c, p, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;
  const src = c.src, iw = src.width, ih = src.height;
  const base = Math.max(SW / iw, SH / ih);
  const e = easeInOut(p), Z = c.intensity / 100;
  let z = 1, fx = 0, fy = 0;
  switch (c.motion) {
    case 'zoomIn': z = 1 + Z * e; break;
    case 'zoomOut': z = 1 + Z * (1 - e); break;
    case 'panLR': z = 1 + Z * .6; fx = 1 - 2 * e; break;
    case 'panRL': z = 1 + Z * .6; fx = -(1 - 2 * e); break;
    case 'panTB': z = 1 + Z * .6; fy = 1 - 2 * e; break;
    case 'panBT': z = 1 + Z * .6; fy = -(1 - 2 * e); break;
  }
  const dw = iw * base * z, dh = ih * base * z;
  const k = clamp(Z * 4, .25, 1);
  const ax = (dw - SW) / 2 * k, ay = (dh - SH) / 2 * k;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, (SW - dw) / 2 + fx * ax, (SH - dh) / 2 + fy * ay, dw, dh);
  if (c.caption && c.caption.trim()) drawCaption(g, c.caption, c.cap);
  g.restore();
}
function renderShorts(g, t, guides) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH);
  if (!S.clips.length) {
    const gr = g.createLinearGradient(0, 0, SW, SH);
    gr.addColorStop(0, '#141821'); gr.addColorStop(1, '#0B0D12');
    g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
    g.fillStyle = '#5C6477'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = fontStr('Noto Sans KR', 54);
    g.fillText('이미지를 업로드하거나', SW / 2, SH / 2 - 40);
    g.fillText('데모 컷을 불러오세요', SW / 2, SH / 2 + 40);
    if (guides && S.safe) drawSafe(g);
    g.restore();
    return;
  }
  const T0 = totalDur();
  t = clamp(t, 0, T0);
  const { i, start } = clipIndexAt(t);
  const c = S.clips[i], local = t - start, Fin = fadeLen(i);
  drawClipFrame(g, c, (local + Fin) / (c.duration + Fin), 1);
  const next = S.clips[i + 1];
  const Fn = fadeLen(i + 1);
  if (next && Fn > 0) {
    const into = local - (c.duration - Fn);
    if (into > 0) drawClipFrame(g, next, into / (next.duration + Fn), easeInOut(into / Fn));
  }
  if (S.edgeFade) {
    const F = Math.min(.6, T0 / 4);
    let a = 0;
    if (t < F) a = 1 - t / F; else if (t > T0 - F) a = (t - (T0 - F)) / F;
    if (a > 0) { g.fillStyle = `rgba(0,0,0,${clamp(a, 0, 1)})`; g.fillRect(0, 0, SW, SH); }
  }
  if (guides && S.safe) drawSafe(g);
  g.restore();
}

/* ---------- Shorts UI safe-zone overlay ---------- */
function drawSafe(g) {
  g.save();
  const zones = [
    { x: 0, y: 0, w: SW, h: SH * .075 },
    { x: SW - 160, y: SH * .45, w: 160, h: SH * .35 },
    { x: 0, y: SH * .8, w: SW, h: SH * .2 },
  ];
  zones.forEach(r => {
    g.fillStyle = 'rgba(255,46,76,.17)'; g.fillRect(r.x, r.y, r.w, r.h);
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    g.strokeStyle = 'rgba(255,46,76,.3)'; g.lineWidth = 3;
    for (let k = 0; k < r.w + r.h; k += 34) { g.beginPath(); g.moveTo(r.x + k, r.y); g.lineTo(r.x + k - r.h, r.y + r.h); g.stroke(); }
    g.restore();
  });
  g.fillStyle = 'rgba(255,255,255,.92)'; g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
  // top bar icons
  g.beginPath(); g.arc(SW - 190, 72, 22, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(SW - 174, 88); g.lineTo(SW - 160, 102); g.stroke();
  [0, 1, 2].forEach(k => { g.beginPath(); g.arc(SW - 70, 52 + k * 20, 5, 0, 7); g.fill(); });
  // right rail
  const labels = ['좋아요', '싫어요', '댓글', '공유', '리믹스'];
  const icons = [
    (x, y) => { g.beginPath(); g.moveTo(x, y + 16); g.bezierCurveTo(x - 34, y - 6, x - 18, y - 30, x, y - 12); g.bezierCurveTo(x + 18, y - 30, x + 34, y - 6, x, y + 16); g.fill(); },
    (x, y) => { g.beginPath(); g.moveTo(x - 18, y - 14); g.lineTo(x + 18, y + 14); g.moveTo(x + 18, y - 14); g.lineTo(x - 18, y + 14); g.stroke(); },
    (x, y) => { rr(g, x - 22, y - 18, 44, 32, 9); g.fill(); g.beginPath(); g.moveTo(x - 8, y + 12); g.lineTo(x - 14, y + 24); g.lineTo(x + 4, y + 12); g.fill(); },
    (x, y) => { g.beginPath(); g.moveTo(x + 20, y - 4); g.lineTo(x + 2, y - 20); g.lineTo(x + 2, y - 10); g.quadraticCurveTo(x - 22, y - 8, x - 22, y + 18); g.quadraticCurveTo(x - 12, y + 2, x + 2, y + 2); g.lineTo(x + 2, y + 12); g.closePath(); g.fill(); },
    (x, y) => { g.beginPath(); g.arc(x - 8, y, 13, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 8, y, 13, 0, 7); g.stroke(); },
  ];
  const rx = SW - 80;
  labels.forEach((lb, k) => {
    const y = SH * .49 + k * 112;
    g.save(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(rx, y, 42, 0, 7); g.fill(); g.restore();
    icons[k](rx, y);
    g.font = '600 24px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText(lb, rx, y + 50);
  });
  g.save(); g.fillStyle = '#222'; g.strokeStyle = '#fff'; g.lineWidth = 4;
  rr(g, rx - 30, SH * .49 + 5 * 112 - 30, 60, 60, 12); g.fill(); g.stroke(); g.restore();
  // bottom: channel & title
  const by = SH * .835;
  g.save(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(80, by, 34, 0, 7); g.fill(); g.restore();
  g.font = '700 32px "Noto Sans KR", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('@my_channel', 130, by);
  g.fillStyle = '#fff'; rr(g, 360, by - 26, 110, 52, 26); g.fill();
  g.fillStyle = '#000'; g.font = '700 26px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.fillText('구독', 415, by + 1);
  g.fillStyle = 'rgba(255,255,255,.75)';
  rr(g, 46, by + 64, 660, 24, 12); g.fill();
  rr(g, 46, by + 106, 420, 24, 12); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, SH - 8, SW, 8);
  g.fillStyle = '#FF2E4C'; g.fillRect(0, SH - 8, SW * .35, 8);
  // safe area outline
  g.strokeStyle = 'rgba(0,212,255,.95)'; g.lineWidth = 4; g.setLineDash([22, 14]);
  g.strokeRect(48, SH * .085, SW - 48 - 176, SH * .8 - SH * .085 - 10);
  g.setLineDash([]);
  g.fillStyle = 'rgba(0,212,255,.95)'; rr(g, 48, SH * .085 - 46, 210, 40, 8); g.fill();
  g.fillStyle = '#00131A'; g.font = '800 24px "Noto Sans KR", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('자막 세이프존', 64, SH * .085 - 26);
  g.restore();
}

/* ---------- preview & playback ---------- */
let shortsQueued = false;
function requestShorts() {
  if (S.playing || shortsQueued) return;
  shortsQueued = true;
  requestAnimationFrame(() => { shortsQueued = false; renderShorts(sctx, S.t, true); });
}
let raf = 0, lastNow = 0;
function setPlaying(on) {
  if (on === S.playing) return;
  if (on) {
    if (!S.clips.length) return toast('먼저 컷 이미지를 추가하세요', 'err');
    if (S.t >= totalDur() - .02) S.t = 0;
    S.playing = true;
    audioStart(S.t);
    lastNow = performance.now();
    raf = requestAnimationFrame(tick);
  } else {
    S.playing = false;
    cancelAnimationFrame(raf);
    audioStop();
    renderShorts(sctx, S.t, true);
  }
  updatePlayBtn();
}
function tick(now) {
  if (!S.playing) return;
  S.t += (now - lastNow) / 1000;
  lastNow = now;
  const T0 = totalDur();
  if (S.t >= T0) { S.t = T0; renderShorts(sctx, S.t, true); updateTimeUI(); setPlaying(false); return; }
  renderShorts(sctx, S.t, true);
  updateTimeUI();
  raf = requestAnimationFrame(tick);
}
function seek(t) {
  S.t = clamp(t, 0, totalDur());
  if (S.playing) { audioStart(S.t); lastNow = performance.now(); }
  else requestShorts();
  updateTimeUI();
}
function updatePlayBtn() {
  const b = $('#btnPlay');
  b.innerHTML = svg(S.playing ? ICON.pause : ICON.play);
  b.classList.toggle('is-playing', S.playing);
  b.setAttribute('aria-label', S.playing ? '일시정지' : '재생');
}
let lastCurIdx = -1;
function updateTimeUI() {
  const T0 = totalDur();
  $('#tCur').textContent = fmtTime(S.t);
  $('#playhead').style.left = (T0 ? S.t / T0 * 100 : 0) + '%';
  const idx = S.clips.length ? clipIndexAt(S.t).i : -1;
  if (idx !== lastCurIdx) {
    lastCurIdx = idx;
    $$('.tl-seg').forEach((s, k) => s.classList.toggle('is-cur', k === idx));
    $$('#clipList .clip').forEach((s, k) => s.classList.toggle('is-playing', k === idx));
  }
}

/* ---------- timeline & clip list ---------- */
function renderTimeline() {
  const track = $('#tlTrack');
  track.innerHTML = '';
  const T0 = totalDur() || 1;
  S.clips.forEach((c, i) => {
    track.append(el('div', {
      class: 'tl-seg' + (c.id === S.sel ? ' is-sel' : ''),
      style: { width: (c.duration / T0 * 100) + '%', backgroundImage: `url(${c.thumb})` },
    }, el('span', null, `${i + 1} · ${c.duration}s`)));
  });
  $('#tTotal').textContent = fmtTime(totalDur());
  lastCurIdx = -2;
  updateTimeUI();
}
function renderClipList() {
  const ul = $('#clipList');
  ul.innerHTML = '';
  $('#clipCount').textContent = S.clips.length;
  if (!S.clips.length) { ul.append(el('li', { class: 'empty' }, '아직 컷이 없습니다. 이미지를 업로드해 보세요.')); return; }
  S.clips.forEach((c, i) => {
    const li = el('li', { class: 'clip' + (c.id === S.sel ? ' is-sel' : '') },
      el('span', { class: 'idx' }, String(i + 1).padStart(2, '0')),
      el('img', { src: c.thumb, alt: '' }),
      el('div', { class: 'meta' },
        el('b', null, `${c.duration.toFixed(1)}초 · ${MOTION_LABEL[c.motion]}`),
        el('span', null, c.caption.trim() ? c.caption.replace(/\*/g, '') : '자막 없음')),
      el('div', { class: 'acts' },
        iconBtn('up', '위로', () => moveClip(i, -1)),
        iconBtn('down', '아래로', () => moveClip(i, 1)),
        iconBtn('trash', '삭제', () => removeClip(i))));
    li.addEventListener('click', () => selectClip(c.id, true));
    ul.append(li);
  });
  lastCurIdx = -2;
  updateTimeUI();
}
function refreshShorts() { renderClipList(); renderTimeline(); renderClipProps(); requestShorts(); }
function selectClip(id, seekTo) {
  S.sel = id;
  if (seekTo) {
    const i = S.clips.findIndex(c => c.id === id);
    if (i >= 0) seek(clipStart(i) + Math.min(.05, S.clips[i].duration * .1));
  }
  refreshShorts();
}
function moveClip(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= S.clips.length) return;
  [S.clips[i], S.clips[j]] = [S.clips[j], S.clips[i]];
  refreshShorts();
}
function removeClip(i) {
  const [c] = S.clips.splice(i, 1);
  if (S.sel === c.id) S.sel = (S.clips[i] || S.clips[i - 1] || {}).id || null;
  S.t = clamp(S.t, 0, totalDur());
  if (!S.clips.length) setPlaying(false);
  refreshShorts();
}

/* ---------- clip properties ---------- */
function renderClipProps() {
  const box = $('#clipProps'), title = $('#clipPropsTitle');
  box.innerHTML = '';
  const c = S.clips.find(x => x.id === S.sel);
  if (!c) {
    title.textContent = '선택한 컷';
    box.append(el('div', { class: 'empty-state' }, '왼쪽 목록이나 타임라인에서 컷을 선택하세요.'));
    return;
  }
  title.textContent = `컷 #${S.clips.indexOf(c) + 1} 설정`;
  const up = () => requestShorts();
  const motionGrid = el('div', { class: 'chip-grid' });
  MOTIONS.forEach(m => {
    const b = el('button', { type: 'button', class: m.value === c.motion ? 'is-active' : '' }, m.label);
    b.addEventListener('click', () => {
      c.motion = m.value;
      $$('button', motionGrid).forEach(x => x.classList.toggle('is-active', x === b));
      renderClipList(); up();
    });
    motionGrid.append(b);
  });
  const st = c.cap;
  box.append(
    ctlRange('재생 시간', { min: 2, max: 10, step: .5, value: c.duration, fmt: v => v.toFixed(1) + '초' }, v => {
      c.duration = v; S.t = clamp(S.t, 0, totalDur()); renderTimeline(); renderClipList(); up();
    }),
    el('div', { class: 'ctl' }, el('div', { class: 'ctl-head' }, el('label', null, 'Ken Burns 모션')), motionGrid),
    ctlRange('모션 강도', { min: 0, max: 40, value: c.intensity, unit: '%', reset: 18 }, v => { c.intensity = v; up(); }),
    subTitle('자막'),
    ctlText(null, c.caption, v => { c.caption = v; up(); renderClipList(); }, { multiline: true, placeholder: '자막을 입력하세요. *별표*로 감싼 단어는 강조 색으로 표시돼요.' }),
    ctlSeg('위치', [{ value: 'top', label: '상단' }, { value: 'middle', label: '중앙' }, { value: 'bottom', label: '하단' }], st.pos, v => { st.pos = v; up(); }),
    ctlSelect('폰트', FONT_OPTS, st.font, v => { st.font = v; up(); }),
    ctlRange('글자 크기', { min: 48, max: 150, value: st.size, unit: 'px' }, v => { st.size = v; up(); }),
    ctlColor('글자 색', st.color, v => { st.color = v; up(); }),
    ctlColor('강조 색 (*단어*)', st.hl, v => { st.hl = v; up(); }, ['#FFE14D', '#00D4FF', '#FF2E4C', '#7CFF6B', '#FF9F1C', '#FFFFFF']),
    subTitle('외곽선 · 박스'),
    ctlRange('굵은 외곽선', { min: 0, max: 24, value: st.stroke, unit: 'px' }, v => { st.stroke = v; up(); }),
    ctlColor('외곽선 색', st.strokeColor, v => { st.strokeColor = v; up(); }),
    ctlSwitch('반투명 배경 박스', st.box, v => { st.box = v; up(); }),
    ctlColor('박스 색', st.boxColor, v => { st.boxColor = v; up(); }, ['#000000', '#FFFFFF', '#FF2E4C', '#00D4FF', '#1A1F2A', '#FFE14D']),
    ctlRange('박스 불투명도', { min: 0, max: 100, value: st.boxOpacity, unit: '%' }, v => { st.boxOpacity = v; up(); }),
    ctlSwitch('그림자', st.shadow, v => { st.shadow = v; up(); }),
    el('button', { class: 'btn sm block', type: 'button', onclick: () => {
      S.clips.forEach(x => { if (x !== c) x.cap = { ...c.cap }; });
      up(); toast('모든 컷에 이 자막 스타일을 적용했습니다');
    } }, '이 자막 스타일을 모든 컷에 적용'));
}

/* ---------- global / audio / export panels ---------- */
function renderGlobalProps() {
  const box = $('#globalProps');
  box.innerHTML = '';
  const fileIn = el('input', { type: 'file', accept: 'audio/*,.mp3,.wav,.m4a', hidden: true });
  fileIn.addEventListener('change', () => { if (fileIn.files[0]) loadBgm(fileIn.files[0]); fileIn.value = ''; });
  const drop = el('label', { class: 'dropzone compact', id: 'bgmDrop' }, fileIn);
  drop.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON.music}</svg><b>BGM 업로드 (MP3·WAV·M4A)</b>`);
  setupDrop(drop, files => { const f = [...files].find(isAudioFile); if (f) loadBgm(f); else toast('오디오 파일을 놓아 주세요', 'err'); });
  box.append(
    ctlRange('페이드 전환 길이', { min: 0, max: 1.5, step: .1, value: S.fade, fmt: v => v === 0 ? '없음 (컷 전환)' : v.toFixed(1) + '초' }, v => { S.fade = v; requestShorts(); }),
    ctlSwitch('시작·끝 블랙 페이드', S.edgeFade, v => { S.edgeFade = v; requestShorts(); }),
    subTitle('배경음악 (BGM)'),
    el('div', { id: 'bgmInfo' }),
    drop,
    ctlRange('볼륨', { min: 0, max: 100, value: S.volume, unit: '%' }, v => { S.volume = v; if (masterGain && !S.exporting) masterGain.gain.value = v / 100; }));
  renderBgmInfo();
}
function renderBgmInfo() {
  const box = $('#bgmInfo');
  if (!box) return;
  box.innerHTML = '';
  if (!S.bgm) return;
  const d = S.bgm.buffer.duration;
  const card = el('div', { class: 'bgm-card' }, el('div', { class: 'wave' }), el('div', { class: 'nm' }, el('b', null, S.bgm.name), el('span', null, `${fmtTime(d)} · 영상이 더 길면 반복 재생`)),
    iconBtn('x', 'BGM 제거', () => { audioStop(); S.bgm = null; renderBgmInfo(); toast('BGM을 제거했습니다'); }));
  card.firstChild.innerHTML = svg(ICON.music);
  box.append(card);
}
const MIME_MP4_AV = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=h264,aac', 'video/mp4'];
const MIME_MP4_V = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1.4D401F', 'video/mp4;codecs=avc1', 'video/mp4;codecs=h264', 'video/mp4'];
const MIME_WEBM_AV = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const MIME_WEBM_V = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
function firstSupported(list) {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return null;
  return list.find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || null;
}
function pickMime(pref, audio) {
  const mp4 = firstSupported(audio ? MIME_MP4_AV : MIME_MP4_V), webm = firstSupported(audio ? MIME_WEBM_AV : MIME_WEBM_V);
  return pref === 'webm' ? (webm || mp4) : (mp4 || webm);
}
function renderExportProps() {
  const box = $('#exportProps');
  box.innerHTML = '';
  const mp4 = !!firstSupported(MIME_MP4_V), webm = !!firstSupported(MIME_WEBM_V);
  const canRec = !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
  const note = el('p', { class: 'fmt-note' });
  note.innerHTML = canRec
    ? `이 브라우저 녹화 지원: <b>MP4</b> <span class="${mp4 ? 'ok' : 'no'}">${mp4 ? '✓' : '✕'}</span> · <b>WebM</b> <span class="${webm ? 'ok' : 'no'}">${webm ? '✓' : '✕'}</span><br>실시간 녹화 방식이라 영상 길이만큼 시간이 걸립니다.`
    : '<b>이 브라우저는 영상 녹화(MediaRecorder)를 지원하지 않습니다.</b> 최신 Chrome·Edge·Safari를 사용해 주세요.';
  box.append(
    ctlSelect('포맷', [{ value: 'auto', label: '자동 (MP4 우선)' }, { value: 'mp4', label: 'MP4' }, { value: 'webm', label: 'WebM' }], S.format, v => { S.format = v; }),
    ctlSeg('프레임레이트', [{ value: 30, label: '30fps' }, { value: 60, label: '60fps' }], S.fps, v => { S.fps = +v; }),
    el('button', { class: 'btn primary block lg', type: 'button', disabled: !canRec, onclick: exportShorts }, '영상 내보내기 · 1080×1920'),
    note);
}

/* ---------- audio engine (Web Audio) ---------- */
let actx = null, masterGain = null, speakerGain = null, bgmSrc = null;
function ensureAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    masterGain = actx.createGain();
    speakerGain = actx.createGain();
    masterGain.connect(speakerGain);
    speakerGain.connect(actx.destination);
    masterGain.gain.value = S.volume / 100;
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function audioStart(t) {
  audioStop();
  if (!S.bgm || !ensureAudio()) return;
  const src = actx.createBufferSource();
  src.buffer = S.bgm.buffer;
  src.loop = true;
  src.connect(masterGain);
  src.start(0, t % S.bgm.buffer.duration);
  bgmSrc = src;
}
function audioStop() {
  if (!bgmSrc) return;
  try { bgmSrc.stop(); } catch (e) { /* already stopped */ }
  bgmSrc.disconnect();
  bgmSrc = null;
}
async function loadBgm(file) {
  if (!isAudioFile(file)) return toast('MP3·WAV·M4A 오디오 파일을 선택해 주세요', 'err');
  if (!ensureAudio()) return toast('이 브라우저는 Web Audio를 지원하지 않습니다', 'err');
  try {
    const ab = await file.arrayBuffer();
    const buffer = await new Promise((res, rej) => {
      const p = actx.decodeAudioData(ab, res, rej);
      if (p && p.then) p.then(res, rej);
    });
    S.bgm = { buffer, name: file.name };
    renderBgmInfo();
    if (S.playing) audioStart(S.t);
    toast(`BGM 적용: ${file.name}`);
  } catch (e) {
    console.warn(e);
    toast('오디오를 읽지 못했습니다. 다른 MP3/WAV/M4A 파일을 시도해 주세요', 'err');
  }
}

/* ---------- uploads & demo ---------- */
async function addClipFiles(files) {
  const list = [...files];
  const audio = list.find(isAudioFile);
  if (audio) loadBgm(audio);
  const imgs = list.filter(isImageFile);
  if (!imgs.length) { if (!audio) toast('이미지 파일을 선택해 주세요', 'err'); return; }
  toast(`${imgs.length}장 불러오는 중…`);
  const capBase = S.clips.length ? { ...S.clips[S.clips.length - 1].cap } : defaultCap();
  let first = null, added = 0;
  for (const f of imgs) {
    try {
      const c = await fileToCanvas(f, 2400);
      const clip = mkClip(c, f.name, { cap: { ...capBase }, motion: MOTION_CYCLE[S.clips.length % MOTION_CYCLE.length] });
      S.clips.push(clip);
      first = first || clip;
      added++;
    } catch (e) { console.warn('skip', f.name, e); }
  }
  if (first) S.sel = first.id;
  refreshShorts();
  if (first) seek(clipStart(S.clips.indexOf(first)) + .05);
  toast(added ? `${added}개의 컷을 추가했습니다` : '이미지를 불러오지 못했습니다', added ? '' : 'err');
}
function loadDemoClips() {
  setPlaying(false);
  const demos = [
    { scene: 'mountains', w: 1080, h: 1920, cap: '오늘 알려 줄\n*인생 꿀팁* 3가지', motion: 'zoomIn', d: 3, pos: 'middle' },
    { scene: 'city', w: 2400, h: 1350, cap: '첫 번째, 퇴근 후 *30분* 산책하기', motion: 'panLR', d: 4 },
    { scene: 'ocean', w: 1080, h: 1920, cap: '두 번째, 하루 *한 줄* 기록하기', motion: 'zoomOut', d: 3.5 },
    { scene: 'game', w: 1080, h: 1920, cap: '구독하고 *다음 편*도\n봐 주세요!', motion: 'zoomIn', d: 3, pos: 'middle' },
  ];
  S.clips = demos.map((d, i) => mkClip(makeScene(d.scene, d.w, d.h), `데모 ${i + 1}`, {
    duration: d.d, motion: d.motion, caption: d.cap, cap: Object.assign(defaultCap(), d.pos ? { pos: d.pos } : {}),
  }));
  S.sel = S.clips[0].id;
  S.t = .05;
  refreshShorts();
}

/* ---------- export (captureStream + MediaRecorder) ---------- */
let exportState = null, exportURL = null;
/* 녹화 blob의 실제 헤더를 확인해 확장자를 정한다.
   MP4/ISOBMFF는 4~8바이트가 'ftyp', WebM(Matroska)은 1A 45 DF A3로 시작한다.
   MIME 문자열만 믿으면 브라우저에 따라 mp4로 저장된 파일이 WebM으로 이름 붙는 경우가 있어 실제 바이트로 검증한다. */
async function detectVideoExt(blob, fallback) {
  try {
    const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (head.length >= 8 && String.fromCharCode(head[4], head[5], head[6], head[7]) === 'ftyp') return 'mp4';
    if (head.length >= 4 && head[0] === 0x1A && head[1] === 0x45 && head[2] === 0xDF && head[3] === 0xA3) return 'webm';
  } catch (e) { /* fall back to the negotiated mime */ }
  return fallback;
}
async function exportShorts() {
  if (S.exporting) return;
  if (!S.clips.length) return toast('먼저 컷 이미지를 추가하세요', 'err');
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return toast('이 브라우저는 영상 내보내기를 지원하지 않습니다. 최신 Chrome·Edge를 사용해 주세요.', 'err');
  setPlaying(false);
  const hasAudio = !!S.bgm && !!ensureAudio();
  const mime = pickMime(S.format, hasAudio);
  if (!mime) return toast('지원되는 녹화 포맷이 없습니다', 'err');
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  const T0 = totalDur();

  const ex = canvas(SW, SH);
  const g = ex.getContext('2d');
  renderShorts(g, 0, false);
  showExportModal(ex);

  const vstream = ex.captureStream(S.fps);
  const tracks = [...vstream.getVideoTracks()];
  let dest = null;
  if (hasAudio) {
    dest = actx.createMediaStreamDestination();
    masterGain.connect(dest);
    tracks.push(...dest.stream.getAudioTracks());
  }
  const stream = new MediaStream(tracks);
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: S.fps === 60 ? 16e6 : 10e6, audioBitsPerSecond: 192000 }); }
  catch (e) {
    try { rec = new MediaRecorder(stream); }
    catch (e2) {
      cleanupExport(vstream, dest);
      hideExportModal();
      return toast('녹화를 시작하지 못했습니다', 'err');
    }
  }
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const stopped = new Promise(r => { rec.onstop = r; });

  S.exporting = true;
  exportState = { cancelled: false };
  rec.start(250);
  if (hasAudio) {
    speakerGain.gain.value = 0;
    audioStart(0);
    const now = actx.currentTime, vol = S.volume / 100, fo = Math.min(1.2, T0 / 3);
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(vol, now);
    masterGain.gain.setValueAtTime(vol, now + T0 - fo);
    masterGain.gain.linearRampToValueAtTime(0.0001, now + T0);
  }
  const t0 = performance.now();
  await new Promise(resolve => {
    const step = () => {
      if (exportState.cancelled) return resolve();
      const t = (performance.now() - t0) / 1000;
      renderShorts(g, Math.min(t, T0), false);
      updateExportProgress(Math.min(1, t / T0), Math.max(0, T0 - t));
      if (t >= T0 + .15) return resolve();
      if (document.hidden) setTimeout(step, 16); else requestAnimationFrame(step);
    };
    step();
  });
  try { rec.stop(); } catch (e) { /* noop */ }
  await stopped;
  cleanupExport(vstream, dest);

  if (exportState.cancelled) { hideExportModal(); toast('내보내기를 취소했습니다'); return; }
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  if (!blob.size) { hideExportModal(); return toast('녹화된 데이터가 없습니다. 다시 시도해 주세요', 'err'); }
  const realExt = await detectVideoExt(blob, ext);
  const name = `tubekit-shorts-${stamp()}.${realExt}`;
  downloadBlob(blob, name);
  showExportDone(blob, name, realExt);
}
function cleanupExport(vstream, dest) {
  audioStop();
  if (actx) {
    if (dest) { try { masterGain.disconnect(dest); } catch (e) { /* noop */ } }
    masterGain.gain.cancelScheduledValues(actx.currentTime);
    masterGain.gain.value = S.volume / 100;
    speakerGain.gain.value = 1;
  }
  vstream.getTracks().forEach(t => t.stop());
  S.exporting = false;
}
function showExportModal(liveCanvas) {
  const m = $('#exportModal');
  m.hidden = false;
  $('#exTitle').textContent = '영상 렌더링 중…';
  $('#exSub').textContent = '실시간 녹화 방식이라 영상 길이만큼 시간이 걸립니다. 완료될 때까지 이 탭을 열어 두세요.';
  $('#exBar').style.width = '0%';
  $('#exPct').textContent = '0%';
  $('#exEta').textContent = '';
  $('#exProgress').hidden = false;
  $('#exLive').hidden = false;
  $('#exLive').innerHTML = '';
  $('#exLive').append(liveCanvas);
  const v = $('#exVideo'); v.hidden = true; v.removeAttribute('src');
  $('#exCancel').hidden = false; $('#exDownload').hidden = true; $('#exClose').hidden = true;
}
function updateExportProgress(p, remain) {
  const pct = Math.round(p * 100);
  $('#exBar').style.width = pct + '%';
  $('#exPct').textContent = pct + '%';
  $('#exEta').textContent = remain > .2 ? `남은 시간 약 ${Math.ceil(remain)}초` : '마무리 중…';
}
function showExportDone(blob, name, ext) {
  if (exportURL) URL.revokeObjectURL(exportURL);
  exportURL = URL.createObjectURL(blob);
  $('#exTitle').textContent = '내보내기 완료 ✓';
  const fallback = ext === 'webm' && S.format !== 'webm' ? ' · 이 브라우저는 MP4 녹화를 지원하지 않아 WebM으로 저장했어요 (유튜브 업로드 가능).' : '';
  $('#exSub').textContent = `${name} · ${(blob.size / 1048576).toFixed(1)}MB${fallback}`;
  $('#exProgress').hidden = true;
  $('#exPct').textContent = ''; $('#exEta').textContent = '';
  $('#exLive').hidden = true;
  const v = $('#exVideo'); v.src = exportURL; v.hidden = false;
  const a = $('#exDownload'); a.href = exportURL; a.download = name; a.hidden = false; a.textContent = `${ext.toUpperCase()} 다시 다운로드`;
  $('#exCancel').hidden = true; $('#exClose').hidden = false;
  toast(`${ext.toUpperCase()} 영상을 다운로드했습니다`);
}
function hideExportModal() {
  $('#exportModal').hidden = true;
  $('#exLive').innerHTML = '';
  const v = $('#exVideo'); v.pause(); v.removeAttribute('src'); v.load();
  if (exportURL) { URL.revokeObjectURL(exportURL); exportURL = null; }
}

/* =========================================================
   5. Guides & policy modal
   ========================================================= */
const DOCS = {
  guide: {
    title: 'TubeKit 사용 가이드',
    html: `
      <h3>썸네일 스튜디오 (1280×720)</h3>
      <ul>
        <li>왼쪽 <b>원클릭 프리셋</b>을 고르면 배경·제목·스티커가 한 번에 적용됩니다.</li>
        <li>캔버스에서 레이어를 클릭해 선택하고 드래그로 옮깁니다. 모서리 핸들·휠·핀치로 크기를 바꿉니다.</li>
        <li>실수했으면 상단 <b>되돌리기</b> 버튼이나 <b>Ctrl+Z</b>(맥은 ⌘+Z)로 최근 40단계까지 되돌립니다.</li>
        <li><b>피드 미리보기</b>로 PC·모바일, 다크·라이트 피드에서 글자가 잘 보이는지 확인하세요.</li>
        <li><b>PNG 다운로드</b>로 유튜브 규격 썸네일을 저장합니다.</li>
      </ul>
      <h3>쇼츠 제작기 (1080×1920)</h3>
      <ul>
        <li><b>데모 컷 불러오기</b>로 예시를 바로 재생해 볼 수 있습니다.</li>
        <li>이미지를 여러 장 올리면 컷이 되고, 컷마다 길이·모션·자막을 정합니다.</li>
        <li>Space로 재생/정지, ←/→로 1초 이동합니다.</li>
        <li><b>영상 내보내기</b>는 실시간 녹화라 영상 길이만큼 걸립니다. 완료될 때까지 탭을 열어 두세요.</li>
      </ul>
      <p class="doc-meta">파일은 모두 브라우저 안에서만 처리되고 서버로 전송되지 않습니다.</p>
      <div class="doc-links">
        <a href="guides/thumbnail-ctr/">썸네일 CTR · 1280×720 규격 가이드<span>모바일 피드 가독성, 용량 규칙, A/B 테스트 점검 순서</span></a>
        <a href="guides/shorts-safezone/">쇼츠 세이프존 · 1080×1920 가이드<span>자막·로고가 버튼에 가려지지 않는 배치 기준</span></a>
      </div>`,
  },
  terms: {
    title: '이용약관',
    html: `
      <h3>제1조 (서비스 내용)</h3>
      <p>TubeKit은 브라우저에서 동작하는 무료 유튜브 썸네일·쇼츠 제작 도구입니다. 회원가입이 없고 결과물에 워터마크를 넣지 않습니다.</p>
      <h3>제2조 (이용자의 책임)</h3>
      <p>제작에 사용한 이미지·음원·폰트의 저작권과 초상권은 이용자가 확인해야 하며, 결과물을 유튜브 등에 게시하며 생기는 책임은 이용자에게 있습니다.</p>
      <h3>제3조 (보증의 한계)</h3>
      <p>서비스는 있는 그대로 제공됩니다. 기기·브라우저 환경에 따라 영상 내보내기(MP4/WebM) 지원 여부와 화질이 달라질 수 있고, 새로고침하면 작업 내용이 사라집니다. 중요한 작업은 중간에 PNG로 저장해 두세요.</p>
      <h3>제4조 (변경·중단)</h3>
      <p>서비스 내용은 사전 예고 없이 바뀌거나 중단될 수 있습니다.</p>
      <p class="doc-meta">최종 수정: 2026-12-04</p>`,
  },
  privacy: {
    title: '개인정보처리방침',
    html: `
      <h3>수집하는 개인정보</h3>
      <p>없습니다. TubeKit은 회원가입·로그인·결제가 없고 이름·연락처·이메일을 받지 않습니다.</p>
      <h3>이미지·음악 파일</h3>
      <p>업로드한 파일은 서버로 전송되지 않고 브라우저 메모리에서만 처리됩니다. 새로고침하거나 탭을 닫으면 사라지며, 내려받은 결과물은 이용자 기기에만 저장됩니다.</p>
      <h3>브라우저에 저장되는 정보</h3>
      <p>마지막으로 보던 탭(썸네일/쇼츠)만 로컬 저장소(localStorage)에 남깁니다. 서버로 보내지 않으며 브라우저 설정에서 삭제할 수 있습니다.</p>
      <h3>외부 연결</h3>
      <p>글꼴(Google Fonts)만 불러오며, 이때 접속 IP 같은 기본 접속 정보가 해당 사업자에 전달될 수 있습니다. 광고·추적·분석 도구와 쿠키는 사용하지 않습니다.</p>
      <p class="doc-meta">최종 수정: 2026-12-04</p>`,
  },
};
function openDoc(key) {
  const d = DOCS[key] || DOCS.guide;
  $('#docTitle').textContent = d.title;
  $('#docBody').innerHTML = d.html;
  $('#docModal').hidden = false;
}
function closeDoc() { $('#docModal').hidden = true; }

/* =========================================================
   6. Shared wiring
   ========================================================= */
function setupDrop(target, onFiles, overTarget = target) {
  let depth = 0;
  target.addEventListener('dragenter', e => { e.preventDefault(); depth++; overTarget.classList.add('is-over'); });
  target.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  target.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) overTarget.classList.remove('is-over'); });
  target.addEventListener('drop', e => {
    e.preventDefault(); e.stopPropagation(); depth = 0; overTarget.classList.remove('is-over');
    if (e.dataTransfer.files && e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
  });
}
function fitStage(stage, wrap, ratio) {
  const fit = () => {
    const cs = getComputedStyle(stage);
    const pw = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ph = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (pw <= 0 || ph <= 0) return;
    let w = pw, h = w / ratio;
    if (h > ph) { h = ph; w = h * ratio; }
    wrap.style.width = Math.floor(w) + 'px';
    wrap.style.height = Math.floor(h) + 'px';
  };
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
  window.addEventListener('resize', fit);
  fit();
}
function switchTab(tab) {
  document.body.dataset.tab = tab;
  $$('.tab').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
  $('#view-thumb').hidden = tab !== 'thumb';
  $('#view-shorts').hidden = tab !== 'shorts';
  if (tab !== 'shorts') setPlaying(false);
  if (tab === 'shorts') requestShorts(); else requestThumb();
  try { localStorage.setItem('tubekit.tab', tab); } catch (e) { /* private mode */ }
  if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
}

function bindUI() {
  // tabs
  $$('.tab').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  // thumbnail
  $('#bgFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) loadBgFile(f); e.target.value = ''; });
  setupDrop($('#bgDrop'), files => loadBgFile(files[0]));
  setupDrop($('#thumbStage'), files => loadBgFile([...files].find(isImageFile) || files[0]));
  $('#bgRevert').addEventListener('click', revertBg);
  $$('[data-add-text]').forEach(b => b.addEventListener('click', () => addText(b.dataset.addText)));
  $('#btnGuides').addEventListener('click', e => { T.guides = !T.guides; e.currentTarget.classList.toggle('is-on', T.guides); requestThumb(); });
  $('#btnDeselect').addEventListener('click', () => select(null));
  $('#bgAdjReset').addEventListener('click', () => {
    pushUndo();
    Object.assign(T.bg, { brightness: 100, contrast: 100, saturate: 100, vignette: 30, blur: 0, overlayOpacity: 0, scale: 1, x: 0, y: 0 });
    renderBgProps(); requestThumb();
  });
  $('#btnThumbDownload').addEventListener('click', downloadThumb);
  $('#btnUndo').addEventListener('click', undoThumb);
  $('#btnGuideOpen').addEventListener('click', () => openDoc('guide'));
  updateUndoBtn();

  // feed modal
  $('#btnFeed').addEventListener('click', openFeed);
  $$('#feedModal [data-close]').forEach(x => x.addEventListener('click', closeFeed));
  $$('#feedDevice button').forEach(b => b.addEventListener('click', () => {
    Feed.device = b.dataset.v;
    $$('#feedDevice button').forEach(x => x.classList.toggle('is-active', x === b));
    renderFeed();
  }));
  $$('#feedTheme button').forEach(b => b.addEventListener('click', () => {
    Feed.theme = b.dataset.v;
    $$('#feedTheme button').forEach(x => x.classList.toggle('is-active', x === b));
    renderFeed();
  }));
  $('#feedMark').addEventListener('change', e => { Feed.mark = e.target.checked; renderFeed(); });
  ['#feedTitle', '#feedChannel', '#feedViews', '#feedAgo', '#feedDuration'].forEach(s => $(s).addEventListener('input', renderFeed));
  window.addEventListener('resize', () => { if (!$('#feedModal').hidden) fitFeed(); });

  // guides & policy
  $$('[data-doc]').forEach(b => b.addEventListener('click', () => openDoc(b.dataset.doc)));
  $$('#docModal [data-close]').forEach(x => x.addEventListener('click', closeDoc));

  // shorts
  $('#clipFile').addEventListener('change', e => { addClipFiles(e.target.files); e.target.value = ''; });
  setupDrop($('#clipDrop'), addClipFiles);
  setupDrop($('#shortsStage'), addClipFiles);
  setupDrop($('#clipList'), addClipFiles, $('#clipDrop'));
  $('#btnDemoClips').addEventListener('click', () => { loadDemoClips(); toast('데모 컷 4개를 불러왔습니다'); });
  $('#btnClearClips').addEventListener('click', () => {
    if (!S.clips.length) return;
    if (!confirm('모든 컷을 삭제할까요?')) return;
    setPlaying(false); S.clips = []; S.sel = null; S.t = 0; refreshShorts();
  });
  $('#btnSafe').addEventListener('click', e => { S.safe = !S.safe; e.currentTarget.classList.toggle('is-on', S.safe); requestShorts(); if (S.playing) renderShorts(sctx, S.t, true); });
  $('#btnPlay').addEventListener('click', () => { ensureAudio(); setPlaying(!S.playing); });
  $('#btnShortsExportTop').addEventListener('click', exportShorts);

  // timeline scrubber
  const tl = $('#timeline');
  let scrubbing = false;
  const tAt = e => { const r = tl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * totalDur(); };
  tl.addEventListener('pointerdown', e => {
    if (!S.clips.length) return;
    scrubbing = true; tl.setPointerCapture(e.pointerId); seek(tAt(e));
  });
  tl.addEventListener('pointermove', e => { if (scrubbing) seek(tAt(e)); });
  const endScrub = e => {
    if (!scrubbing) return;
    scrubbing = false;
    const c = S.clips[clipIndexAt(tAt(e)).i];
    if (c && c.id !== S.sel) { S.sel = c.id; renderClipList(); renderTimeline(); renderClipProps(); }
  };
  tl.addEventListener('pointerup', endScrub);
  tl.addEventListener('pointercancel', () => { scrubbing = false; });

  // export modal
  $('#exCancel').addEventListener('click', () => { if (exportState) exportState.cancelled = true; });
  $('#exClose').addEventListener('click', hideExportModal);

  // keyboard
  document.addEventListener('keydown', e => {
    const tg = e.target, tag = (tg.tagName || '').toLowerCase();
    const typing = (tag === 'input' && !['range', 'checkbox', 'color', 'button', 'file'].includes(tg.type)) || tag === 'textarea' || tag === 'select' || tg.isContentEditable;
    if (e.key === 'Escape') { if (!$('#docModal').hidden) closeDoc(); else if (!$('#feedModal').hidden) closeFeed(); else if (!typing && document.body.dataset.tab === 'thumb') select(null); return; }
    if (typing || !$('#feedModal').hidden || !$('#exportModal').hidden) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && document.body.dataset.tab === 'thumb') {
      e.preventDefault(); undoThumb(); return;
    }
    if (document.body.dataset.tab === 'thumb') {
      const L = selLayer();
      if (!L) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeLayer(L); }
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        pushUndo(true);
        if (e.key === 'ArrowLeft') L.x -= d; if (e.key === 'ArrowRight') L.x += d;
        if (e.key === 'ArrowUp') L.y -= d; if (e.key === 'ArrowDown') L.y += d;
        requestThumb();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); dupLayer(L); }
    } else {
      if (e.code === 'Space') { e.preventDefault(); ensureAudio(); setPlaying(!S.playing); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(S.t - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); seek(S.t + 1); }
      else if (e.key === 'Home') { e.preventDefault(); seek(0); }
    }
  });

  // prevent the browser from opening files dropped outside drop zones
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());

  fitStage($('#thumbStage'), $('#thumbWrap'), 16 / 9);
  fitStage($('#shortsStage'), $('#shortsWrap'), 9 / 16);
}

/* =========================================================
   7. Init
   ========================================================= */
async function init() {
  bindUI();
  updatePlayBtn();
  renderBgProps(); renderLayerProps(); renderLayerList();
  renderClipList(); renderTimeline(); renderClipProps();
  renderGlobalProps(); renderExportProps();
  requestThumb(); requestShorts();

  let start = 'thumb';
  try { start = (location.hash.slice(1) || localStorage.getItem('tubekit.tab') || 'thumb'); } catch (e) { /* noop */ }
  switchTab(start === 'shorts' ? 'shorts' : 'thumb');

  const sample = PRESETS.map(p => p.layers().map(l => l.text).join('')).join('') + STICKERS.map(x => x.text || '').join('')
    + '오늘 알려 줄 인생 꿀팁 3가지 첫 번째 퇴근 후 30분 산책하기 두 번째 하루 한 줄 기록하기 구독하고 다음 편도 봐 주세요 긴급 속보 현장 연결 실시간 업데이트 BREAKING 재생시간 가림 3분할 가이드 배경 선택 드래그 이동 휠 핀치 확대 좋아요 싫어요 댓글 공유 리믹스 구독 자막 세이프존 이미지를 업로드하거나 데모 컷을 불러오세요';
  await loadFonts(sample);
  T.ready = true;
  buildPresetList();
  buildStickerGrid();
  applyPreset(PRESETS[0]);
  loadDemoClips();
  pushUndo();
  updateUndoBtn();

  if (document.fonts && document.fonts.addEventListener) {
    let fontTimer = 0;
    document.fonts.addEventListener('loadingdone', () => {
      requestThumb(); requestShorts();
      clearTimeout(fontTimer);
      fontTimer = setTimeout(refreshFontBakedAssets, 400);
    });
  }
}
/* Fonts can finish loading after the first paint (Korean webfonts arrive in slices).
   Re-bake anything rendered into images so no fallback glyphs stick around. */
const initAt = performance.now();
function refreshFontBakedAssets() {
  if (!T.ready || performance.now() - initAt > 20000) return;
  Object.keys(sceneCache).forEach(k => delete sceneCache[k]);
  Feed.filler = null;
  if (!T.bg.isUpload) {
    const p = PRESETS.find(x => x.id === T.presetId) || PRESETS[0];
    T.bg.source = getScene(p.scene);
    T.bg.srcId = 'scene:' + p.scene + ':' + uid();
  }
  buildPresetList();
  $$('.preset').forEach(b => b.classList.toggle('is-active', b.dataset.id === T.presetId));
  buildStickerGrid();
  requestThumb();
}

init();

})();

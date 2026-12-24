const $ = s => document.querySelector(s);
const world = $('#world'), viewport = $('#viewport'), bar = $('#arrowbar');
const COLORS = ['', 'yellow', 'green', 'blue', 'pink', 'purple'];
const ARROW_COLORS = ['', '#3b6fd8', '#e0463d', '#2e9d57', '#e9922b', '#8a52d6'];
const STYLES = ['solid', 'dashed', 'dotted'], HEADS = ['end', 'start', 'both', 'none'], WIDTHS = [1.5, 2.5, 4, 6];
const TEXT = 'textarea,input:not([type=checkbox]):not([type=color]):not([type=file]),.rt';
const LAYERS = '<svg id="arrows"></svg><svg id="handles"></svg>';
function parseHash() { return +location.hash.slice(1) || null; }
let boardId = parseHash() || +localStorage.getItem('last') || null, cards = new Map(), pan = {x: 260, y: 90}, zoom = 1, zTop = 1;
let projects = [], tabs = JSON.parse(localStorage.getItem('tabs') || '[]'), lastIn = JSON.parse(localStorage.getItem('lastIn') || '{}'), rootId = null, path = [];
let sel = new Set(), selArrow = null, arrowMode = false, spaceDown = false, guides = [], drag = null, drawing = null, xp = null;
const pend = {}, timers = {};
let dragEndAt = -1e9;
// Cards are moved with our own pointer drag; native link/image dragging would drop a duplicate link card.
document.addEventListener('dragstart', e => { if (e.target.closest?.('.card a, .card img')) e.preventDefault(); });

// ---- Icons ----
const ICONS = {
  note: '<path d="M5 4h14a1 1 0 0 1 1 1v10l-5 5H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M15 20v-4a1 1 0 0 1 1-1h4"/>',
  todo: '<path d="m4 6 2 2 3-3.5"/><path d="M12 6.5h8"/><path d="m4 15 2 2 3-3.5"/><path d="M12 16h8"/>',
  heading: '<path d="M6 4v16M18 4v16M6 12h12"/>', label: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/>',
  board: '<rect x="3" y="3" width="7" height="18" rx="1.5"/><rect x="14" y="3" width="7" height="10" rx="1.5"/>',
  arrow: '<path d="M5 19 19 5"/><path d="M9 5h10v10"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  'align-left': '<path d="M4 3v18"/><rect x="7" y="6" width="13" height="4" rx="1"/><rect x="7" y="14" width="8" height="4" rx="1"/>',
  'align-hcenter': '<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>',
  'align-right': '<path d="M20 3v18"/><rect x="4" y="6" width="13" height="4" rx="1"/><rect x="9" y="14" width="8" height="4" rx="1"/>',
  'align-top': '<path d="M3 4h18"/><rect x="6" y="7" width="4" height="13" rx="1"/><rect x="14" y="7" width="4" height="8" rx="1"/>',
  'align-vcenter': '<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>',
  'align-bottom': '<path d="M3 20h18"/><rect x="6" y="4" width="4" height="13" rx="1"/><rect x="14" y="9" width="4" height="8" rx="1"/>',
  'dist-h': '<path d="M4 3v18M20 3v18"/><rect x="9" y="7" width="6" height="10" rx="1"/>',
  'dist-v': '<path d="M3 4h18M3 20h18"/><rect x="7" y="9" width="10" height="6" rx="1"/>',
  'zoom-in': '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.3-4.3M11 8v6M8 11h6"/>',
  'zoom-out': '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.3-4.3M8 11h6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  flip: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  'st-solid': '<path d="M3 12h18"/>',
  'st-dashed': '<path d="M3 12h4M10 12h4M17 12h4"/>',
  'st-dotted': '<path d="M4 12h.01M9 12h.01M14 12h.01M19 12h.01" stroke-width="3"/>',
  'hd-end': '<path d="M3 12h16M14 7l5 5-5 5"/>',
  'hd-start': '<path d="M5 12h16M10 7l-5 5 5 5"/>',
  'hd-both': '<path d="M5 12h14M9 7l-4 5 4 5M15 7l4 5-4 5"/>',
  'hd-none': '<path d="M4 12h16"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  column: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  comment: '<path d="M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1z"/><path d="M8 9h8M8 12h5"/>',
  table: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M3 14.5h18M9 5v14M15 5v14"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  sketch: '<path d="M3 17c3-8 5-9 6-5s3 4 5-2 4-3 7-1"/>',
  draw: '<path d="M14 4l6 6L9 21H3v-6z"/><path d="M12 6l6 6"/>',
  pencil: '<path d="M14 4l6 6L9 21H3v-6z"/><path d="M12 6l6 6"/>',
  eraser: '<path d="m7 21-4-4 11-11 7 7-8 8z"/><path d="M10 10l7 7M14 21h7"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  brush: '<path d="M4 20c4 0 6-1 6-4a3 3 0 0 1 3-3l7-8-3-3-8 7a3 3 0 0 0-3 3c0 3-2 6-2 8z"/>',
  color: '<rect x="3" y="3" width="11" height="11" rx="2"/><rect x="10" y="10" width="11" height="11" rx="2"/>',
  document: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  audio: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
  map: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  bold: '<path d="M7 4h6a4 4 0 0 1 0 8H7zM7 12h7a4 4 0 0 1 0 8H7z"/>',
  italic: '<path d="M10 4h8M6 20h8M15 4 9 20"/>',
  underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 21h14"/>',
  'ta-left': '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  'ta-center': '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  'ta-right': '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  undoLast: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12"/>',
  'dir-ltr': '<path d="M10 4h4.5a3.5 3.5 0 0 1 0 7H10zM10 4v9"/><path d="M4 19h14m-3-3 3 3-3 3"/>',
  'dir-rtl': '<path d="M14 4H9.5a3.5 3.5 0 0 0 0 7H14zM14 4v9"/><path d="M20 19H6m3-3-3 3 3 3"/>',
  fit: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  ul: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
  ol: '<path d="M10 6h10M10 12h10M10 18h10M4 4.5l1.5-.8V8M4 14.2c0-1 2.6-1 2.6.2 0 1-2.6 1.6-2.6 2.6h2.8"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  ctitle: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/><path d="M4 10.5h4"/>',
  replace: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;
document.querySelectorAll('[data-icon]').forEach(b => b.innerHTML = icon(b.dataset.icon) + (b.dataset.label ? `<span>${b.dataset.label}</span>` : ''));

// ---- Helpers ----
const dirty = new Set();   // projects with changes since they were last saved to a .nova file
const api = (u, m = 'GET', b) => {
  if (m !== 'GET' && /^\/api\/(cards|boards)/.test(u) && rootId) dirty.add(rootId);
  return fetch(u, {method: m, headers: {'Content-Type': 'application/json'}, body: b ? JSON.stringify(b) : undefined}).then(r => r.json());
};
let chain = Promise.resolve();   // every server write goes through one queue so create/patch/delete stay ordered
const q = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
const el = (t, p = {}, ...k) => {
  const e = document.createElement(t);
  for (const [a, v] of Object.entries(p)) a === 'class' ? e.className = v : a.startsWith('on') ? e.addEventListener(a.slice(2), v) : e[a] = v;
  e.append(...k); return e;
};
const J = c => { try { return JSON.parse(c.content) || {}; } catch { return {}; } };
// The view may only wander a limited margin past the cards. The allowed area grows with the cards, so dragging one outward extends it.
const MIN_ZOOM = 0.05, MAX_ZOOM = 4;
function contentRect() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const c of cards.values()) {
    if (c.type === 'arrow') { const E = ends(arrowData(c)); [E.a, E.b, E.p].forEach(p => add(p.x, p.y)); continue; }
    const r = rectOf(c.id); if (r) { add(r.x, r.y); add(r.x + r.w, r.y + r.h); }
  }
  return x0 > x1 ? null : {x: x0, y: y0, w: x1 - x0, h: y1 - y0};
}
const nearestIn = (r, p) => ({x: Math.min(r.x + r.w, Math.max(r.x, p.x)), y: Math.min(r.y + r.h, Math.max(r.y, p.y))});
function clampPan() {
  const r = contentRect() || {x: 0, y: 0, w: 800, h: 500}, mx = 200 + .3 * innerWidth / zoom, my = 200 + .3 * innerHeight / zoom;
  const c = toWorld(innerWidth / 2, innerHeight / 2);
  const nx = Math.min(r.x + r.w + mx, Math.max(r.x - mx, c.x)), ny = Math.min(r.y + r.h + my, Math.max(r.y - my, c.y));
  if (nx !== c.x) pan.x = innerWidth / 2 - nx * zoom;
  if (ny !== c.y) pan.y = innerHeight / 2 - ny * zoom;
}
function fitView(animate) {   // show every card: zoom out as far as needed (never past 100%) and centre them
  const r = contentRect();
  if (!r) { pan = {x: 260, y: 90}; zoom = 1; return setPan(); }
  const L = 110, T = 120, R = 40, B = 40, aw = Math.max(200, innerWidth - L - R), ah = Math.max(200, innerHeight - T - B);
  zoom = Math.min(1, Math.max(MIN_ZOOM, Math.min(aw / Math.max(r.w, 1), ah / Math.max(r.h, 1))));
  pan = {x: L + (aw - r.w * zoom) / 2 - r.x * zoom, y: T + (ah - r.h * zoom) / 2 - r.y * zoom};
  if (animate) { document.body.classList.add('glide'); setTimeout(() => document.body.classList.remove('glide'), 450); }
  setPan();
}
const setPan = () => { clampPan(); world.style.transform = `translate(${pan.x}px,${pan.y}px) scale(${zoom})`;
  viewport.style.backgroundPosition = `${pan.x}px ${pan.y}px`;
  viewport.style.backgroundSize = `${24 * zoom}px ${24 * zoom}px`;
  $('#zoom').textContent = Math.round(zoom * 100) + '%'; if (drawing) paintDrawView(); if (xp) paintX(); };
const node = id => document.getElementById('c' + id);
const toWorld = (x, y) => ({x: (x - pan.x) / zoom, y: (y - pan.y) / zoom});
const isTyping = e => !!e.target.closest?.(TEXT);

// ---- Persistence + history (undo / redo) ----
const undoS = [], redoS = [];
function flush(id) {
  if (!timers[id]) return;
  clearTimeout(timers[id]); delete timers[id];
  const f = pend[id]; delete pend[id]; q(() => api('/api/cards/' + id, 'PATCH', f));
}
function patch(c, fields) {   // local update + debounced server write, no history
  Object.assign(c, fields);
  pend[c.id] = {...pend[c.id], ...fields};
  clearTimeout(timers[c.id]);
  timers[c.id] = setTimeout(() => flush(c.id), 300);
}
function pushHist(ops, key) {
  const top = undoS[undoS.length - 1], now = Date.now();
  if (key && top && top.key === key && now - top.t < 1500) {
    ops.forEach((o, i) => { if (top.ops[i]) top.ops[i].after = o.after; }); top.t = now;
  } else { undoS.push({ops, key, t: now}); if (undoS.length > 200) undoS.shift(); }
  redoS.length = 0; paintHist();
}
function saveMany(list, key) {
  const ops = list.map(({c, fields}) => {
    const before = {}; for (const k in fields) before[k] = c[k];
    patch(c, fields); return {op: 'set', id: c.id, before, after: fields};
  });
  pushHist(ops, key);
}
const save = (c, fields, co) => saveMany([{c, fields}], co ? 'co' + c.id + Object.keys(fields) : undefined);
const saveJSON = (c, o) => save(c, {content: JSON.stringify(o)}, 1);

function removeLocal(id) {
  const pid = cards.get(id)?.parent_id;
  cards.delete(id); node(id)?.remove(); sel.delete(id);
  if (pid) reflowColumn(pid);
  if (selArrow === id) { selArrow = null; bar.hidden = true; }
  paintSel(); drawArrows();
}
function run(op, inv) {
  const kind = inv ? {create: 'delete', delete: 'create', set: 'set'}[op.op] : op.op;
  if (kind === 'set') {
    const c = cards.get(op.id); if (!c) return;
    const f = inv ? op.before : op.after;
    flush(c.id); Object.assign(c, f); q(() => api('/api/cards/' + c.id, 'PATCH', f)); render(c);
    if (c.id === selArrow) buildBar();
  } else if (kind === 'create') {
    const c = {...op.card}; cards.set(c.id, c); zTop = Math.max(zTop, c.z + 1); render(c);
    q(() => api('/api/cards', 'POST', c));
  } else { flush(op.card.id); removeLocal(op.card.id); q(() => api('/api/cards/' + op.card.id, 'DELETE')); }
}
function step(from, to, inv) {
  const e = from.pop(); if (!e) return;
  (inv ? [...e.ops].reverse() : e.ops).forEach(o => run(o, inv));
  e.key = null; to.push(e); paintHist();
}
const undo = () => step(undoS, redoS, true), redo = () => step(redoS, undoS, false);
function paintHist() { $('#undo').disabled = !undoS.length; $('#redo').disabled = !redoS.length; }
$('#undo').onclick = undo; $('#redo').onclick = redo;

// ---- Board loading ----
async function load() {
  closeDraw();
  const id = boardId, d = await api('/api/board/' + id);
  if (id !== boardId) return;
  if (d.error) {   // stale board id: forget it and fall back to another open project
    Object.keys(lastIn).forEach(k => lastIn[k] === id && delete lastIn[k]); tabs = tabs.filter(t => t !== id);
    const nx = tabs[0]; if (nx) goBoard(lastIn[nx] || nx); else { boardId = null; keepTabs(); showEmpty(); }
    return;
  }
  document.title = d.board.title + ' · Notecanvas';
  path = d.path; paintCrumbs(); rootId = path[0].id;
  if (!tabs.includes(rootId)) tabs.push(rootId);
  lastIn[rootId] = id; keepTabs(); closeDash(); refreshProjects();
  world.innerHTML = LAYERS; cards.clear(); sel = new Set(); selArrow = null; bar.hidden = true;
  undoS.length = redoS.length = 0; paintHist(); setArrowMode(false);
  d.cards.forEach(c => { cards.set(c.id, c); zTop = Math.max(zTop, c.z + 1); });
  d.cards.forEach(c => { if (!inColumn(c)) render(c); });   // columns render their own cards
  drawArrows(); fitView(); drawArrows(); paintSel();
}
const inColumn = c => !!c.parent_id && cards.get(c.parent_id)?.type === 'column' && c.type !== 'column' && c.type !== 'arrow';
function paintCrumbs() {
  const nav = $('#crumbs'); nav.replaceChildren();
  path.forEach((p, i) => {
    if (i) nav.append(el('span', {class: 'sep', textContent: '/'}));
    nav.append(i === path.length - 1 ? el('b', {textContent: p.title}) : el('a', {textContent: p.title, onclick: () => goBoard(p.id)}));
  });
}

// ---- Card bodies ----
const EXT_AUDIO = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)(\?|#|$)/i, EXT_VIDEO = /\.(mp4|webm|ogv|mov|m4v)(\?|#|$)/i;
function embedOf(url) {   // recognises video/music links that can play in place
  const u = (url || '').trim(); let m;
  if (!u) return null;
  if ((m = u.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/(?:embed|shorts|live)\/)([\w-]{11})/)))
    return {kind: 'frame', thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`, oembed: 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(u),
      src: auto => `https://www.youtube.com/embed/${m[1]}?rel=0` + (auto ? '&autoplay=1' : '')};
  if ((m = u.match(/vimeo\.com\/(?:[\w/]*\/)?(\d{6,})/)))
    return {kind: 'frame', oembed: 'https://vimeo.com/api/oembed.json?url=' + encodeURIComponent(u), src: auto => `https://player.vimeo.com/video/${m[1]}` + (auto ? '?autoplay=1' : '')};
  if ((m = u.match(/open\.spotify\.com\/(?:intl-\w+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/)))
    return {kind: 'frame', music: true, h: /track|episode/.test(m[1]) ? 152 : 352, src: () => `https://open.spotify.com/embed/${m[1]}/${m[2]}`};
  if (/soundcloud\.com\/[^/]+\/./.test(u))
    return {kind: 'frame', music: true, h: 166, src: auto => 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(u) + (auto ? '&auto_play=true' : '')};
  if (u.startsWith('data:audio') || EXT_AUDIO.test(u)) return {kind: 'audio', src: () => u};
  if (u.startsWith('data:video') || EXT_VIDEO.test(u)) return {kind: 'video', src: () => u};
  return null;
}
// ---- Rich text: notes, comments, labels, headings and documents keep per-selection formatting as sanitised HTML ----
const RT_MARK = '<!--rt-->', RT_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'DIV', 'P', 'BR', 'UL', 'OL', 'LI']);
const RT_CSS = {'font-size': /^\d+(\.\d+)?px$/, 'font-family': /^[\w\s,"'-]+$/, color: /^(#[0-9a-f]{3,8}|rgba?\([\d\s,.%]+\))$/i, 'font-weight': /^(bold|normal|\d{3})$/,
  'font-style': /^(italic|normal)$/, 'text-decoration': /^[\w\s-]+$/, 'text-decoration-line': /^[\w\s-]+$/, 'text-align': /^(left|right|center|start|end|justify)$/,
  'list-style-type': /^([a-z-]+|"[^"]{1,3}")$/};
function cleanStyle(s) {
  const out = [];
  for (const part of s.split(';')) { const i = part.indexOf(':'); if (i < 0) continue; const k = part.slice(0, i).trim().toLowerCase(), v = part.slice(i + 1).trim(); if (RT_CSS[k]?.test(v)) out.push(k + ':' + v); }
  return out.join(';');
}
function cleanNode(src, dst) {
  for (const n of src.childNodes) {
    if (n.nodeType === 3) dst.append(n.textContent);
    else if (n.nodeType === 1 && !/^(SCRIPT|STYLE|IFRAME|OBJECT)$/.test(n.tagName)) {
      if (RT_TAGS.has(n.tagName)) {
        const e = document.createElement(n.tagName), s = cleanStyle(n.getAttribute('style') || ''); if (s) e.setAttribute('style', s);
        cleanNode(n, e); dst.append(e);
      } else cleanNode(n, dst);
    }
  }
}
function cleanHTML(html) { const out = document.createElement('div'); cleanNode(new DOMParser().parseFromString(html, 'text/html').body, out); return out.innerHTML; }
const escHTML = s => s.replace(/[&<>]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[ch]));
const richHTML = v => v.startsWith(RT_MARK) ? cleanHTML(v.slice(RT_MARK.length)) : v ? v.split('\n').map(l => '<div>' + (escHTML(l) || '<br>') + '</div>').join('') : '';
let rtEd = null, rtRange = null, pendingPx = 0;   // last editor the caret was in, its selection, and the size chosen for text typed next
function fixFonts(ed) {   // execCommand('fontSize') leaves <font size=7>; turn it into a pixel-sized span and keep the selection on it
  const fonts = ed.querySelectorAll('font'); if (!fonts.length) return;
  const s = getSelection(), keep = s.rangeCount && !s.isCollapsed && ed.contains(s.anchorNode);
  let first, last;
  fonts.forEach(f => { const sp = el('span'); if (pendingPx) sp.style.fontSize = pendingPx + 'px'; sp.append(...f.childNodes); f.replaceWith(sp); first ??= sp; last = sp; });
  if (keep) { const r = document.createRange(); r.setStartBefore(first); r.setEndAfter(last); s.removeAllRanges(); s.addRange(r); rtRange = r.cloneRange(); }
}
function rich(get, set, ph) {
  const ed = el('div', {class: 'rt', contentEditable: 'true', spellcheck: true});
  ed.dataset.ph = ph; ed.innerHTML = richHTML(get());
  ed.addEventListener('input', () => {
    fixFonts(ed);
    const empty = !ed.textContent && !ed.querySelector('li'); if (empty) ed.innerHTML = '';
    set(empty ? '' : RT_MARK + cleanHTML(ed.innerHTML));
  });
  ed.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  ed.addEventListener('keydown', e => {
    const s = getSelection(), n = s.anchorNode;
    if (e.key === ' ' && s.isCollapsed && n?.nodeType === 3 && !n.previousSibling && /^([-*•]|\d+[.)])$/.test(n.textContent.slice(0, s.anchorOffset)) && n.parentElement.closest('li') === null) {
      e.preventDefault(); const ordered = /\d/.test(n.textContent[0]); n.deleteData(0, s.anchorOffset);
      document.execCommand(ordered ? 'insertOrderedList' : 'insertUnorderedList');
    } else if (e.key === 'Tab' && n && (n.nodeType === 1 ? n : n.parentElement).closest('li')) { e.preventDefault(); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); }
  });
  return ed;
}
const bodies = {
  note: c => rich(() => c.content, v => save(c, {content: v}, 1), 'Write a note…'),
  heading: c => rich(() => c.content, v => save(c, {content: v}, 1), 'Heading'),
  label(c) {
    const ed = rich(() => c.content, v => save(c, {content: v}, 1), 'Label');
    ed.addEventListener('blur', () => setTimeout(() => { if (cards.get(c.id)?.content === '') deleteCards([c.id]); }, 0));
    return ed;
  },
  todo(c) {
    const d = {title: '', items: [], ...J(c)}, box = el('div', {class: 'todo'});
    if (d.title === 'To-do') d.title = '';   // older lists came with a default title
    const put = () => saveJSON(c, d);
    const draw = focus => {
      if (!d.items.length) d.items.push({t: '', d: false});
      box.replaceChildren();
      if (d.title) box.append(el('input', {class: 'title', value: d.title, placeholder: 'List title', oninput: e => { d.title = e.target.value; put(); }}));
      if (d.items.length > 1) {
        const pct = Math.round(100 * d.items.filter(i => i.d).length / d.items.length);
        box.append(el('div', {class: 'bar', title: pct + '% done'}, el('i', {style: `width:${pct}%`})));
      }
      d.items.forEach((it, i) => box.append(el('div', {class: 'row' + (it.d ? ' done' : '')},
        el('input', {type: 'checkbox', checked: !!it.d, onchange: e => { it.d = e.target.checked; put(); draw(); }}),
        el('input', {type: 'text', value: it.t, placeholder: 'Add a task…', oninput: e => { it.t = e.target.value; put(); },
          onkeydown: e => {
            if (e.key === 'Enter') { e.preventDefault(); d.items.splice(i + 1, 0, {t: '', d: false}); put(); draw(i + 1); }
            else if (e.key === 'Backspace' && !it.t && d.items.length > 1) { e.preventDefault(); d.items.splice(i, 1); put(); draw(i - 1); }
          }}),
        d.items.length > 1 ? el('button', {innerHTML: icon('x', 'sm'), title: 'Remove item', onclick: () => { d.items.splice(i, 1); put(); draw(); }}) : '')));
      box.append(el('button', {class: 'add', textContent: '+ Add task', onclick: () => { d.items.push({t: '', d: false}); put(); draw(d.items.length - 1); }}));
      if (focus != null && focus >= 0) {
        box.closest('.card')?.classList.add('editing');
        box.querySelectorAll('.row input[type=text]')[focus]?.focus();
      }
    };
    draw(); return box;
  },
  link(c) {
    const d = {url: '', title: '', ...J(c)}, box = el('div', {class: 'link'});
    let editing = !d.url, played = false;
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
    const commit = (url, title) => {
      url = url.trim(); if (url && !/^[a-z][\w+.-]*:/i.test(url)) url = 'https://' + url;
      if (url !== d.url) { d.meta = null; played = false; }
      d.url = url; d.title = title.trim(); editing = !d.url; saveJSON(c, d); draw();
    };
    const fetchMeta = em => {
      d.meta = {};   // mark as tried so a failure isn't retried on every render
      fetch(em.oembed).then(r => r.json()).then(m => {
        d.meta = {title: m.title || '', thumb: m.thumbnail_url || ''}; saveJSON(c, d); if (box.isConnected) draw();
      }).catch(() => {});
    };
    const draw = () => {
      box.replaceChildren();
      if (editing) {
        const u = el('input', {class: 'lkurl', value: d.url, placeholder: 'Enter a link URL', onkeydown: e => { if (e.key === 'Enter') commit(u.value, t.value); }});
        const t = el('input', {class: 'lktitle', value: d.title, placeholder: 'Title (optional)', hidden: !d.url, onkeydown: e => { if (e.key === 'Enter') commit(u.value, t.value); }});
        box.append(el('div', {class: 'lkedit', innerHTML: icon('link', 'sm')}, u), t);
        if (d.url) box.append(el('button', {class: 'lkdone', textContent: 'Done', onclick: () => commit(u.value, t.value)}));
        return;
      }
      const em = embedOf(d.url);
      if (em?.oembed && !d.meta) fetchMeta(em);
      const thumb = em?.thumb || d.meta?.thumb;
      if (em?.kind === 'frame' && (em.music || played)) {
        box.append(el('div', {class: 'lkgrip', title: 'Drag to move', innerHTML: '<i></i><i></i><i></i>'}));
        box.append(el('div', {class: 'lkmedia', style: em.h ? `height:${em.h}px` : ''}, el('iframe', {class: 'live', src: em.src(true), allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin'})));
      } else if (em?.kind === 'frame') {
        box.append(el('div', {class: 'lkmedia', onclick: () => { played = true; draw(); }},
          thumb ? el('img', {src: thumb, alt: '', draggable: false}) : el('div', {class: 'lkph'}),
          el('button', {class: 'play', title: 'Play', innerHTML: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'})));
      } else if (em?.kind === 'audio') box.append(el('audio', {src: em.src(), controls: true, preload: 'metadata'}));
      else if (em?.kind === 'video') box.append(el('video', {src: em.src(), controls: true, preload: 'metadata', playsInline: true}));
      const title = d.title || d.meta?.title || host(d.url);
      box.append(el('div', {class: 'lkinfo'},
        el('div', {class: 'lkurlrow'}, el('span', {class: 'site', innerHTML: icon(em?.kind === 'audio' || em?.music ? 'audio' : em ? 'video' : 'link', 'sm')}), el('span', {textContent: d.url.startsWith('data:') ? 'file' : d.url}),
          el('button', {innerHTML: icon('pencil', 'sm'), title: 'Edit link', onclick: () => { editing = true; box.closest('.card')?.classList.add('editing'); draw(); box.querySelector('.lkurl')?.focus(); }})),
        el('a', {class: 'go', href: d.url, target: '_blank', rel: 'noopener', draggable: false, textContent: title, title: 'Open in a new tab',
          onclick: e => { if (performance.now() - dragEndAt < 400) e.preventDefault(); }})));
    };
    draw(); return box;
  },
  image(c) {
    const box = el('div', {class: 'image'});
    const draw = () => {
      box.replaceChildren();
      if (c.content) box.append(el('img', {src: c.content, alt: '', draggable: false, title: 'Double-click to enlarge', ondblclick: () => openLightbox(c.content)}));
      else {
        const file = el('input', {type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
          const f = e.target.files[0]; if (f) { save(c, {content: await fileToDataURL(f)}); draw(); } }});
        box.append(el('div', {class: 'empty-box'},
          el('input', {class: 'empty', placeholder: 'Paste an image URL and press Enter', onkeydown: e => {
            if (e.key === 'Enter' && e.target.value.trim()) { save(c, {content: e.target.value.trim()}); draw(); } }}),
          el('button', {class: 'pick', innerHTML: icon('upload', 'sm') + 'Upload image', onclick: () => file.click()}), file));
      }
    };
    draw(); return box;
  },
  board: c => el('div', {class: 'boardcard'},
    el('div', {class: 'tile', innerHTML: icon('board')}),
    el('input', {value: c.content, placeholder: 'Board name', oninput: e => save(c, {content: e.target.value}, 1)}),
    el('div', {class: 'bcount', textContent: `${c.n || 0} card${c.n === 1 ? '' : 's'}`}),
    el('button', {class: 'open', textContent: 'Open board', onclick: () => location.hash = c.ref_board_id})),
  comment: c => rich(() => c.content, v => save(c, {content: v}, 1), 'Write a comment…'),
  column: c => el('div', {class: 'colbody'},
    el('input', {class: 'coltitle', value: c.content, placeholder: 'Column title', oninput: e => save(c, {content: e.target.value}, 1)}),
    el('div', {class: 'colcount'}), el('div', {class: 'colcards'})),
  table(c) {   // resizing the card adds/removes rows and columns; the rulers on the top and left resize single ones
    const RUL = 14, DCW = 96, DRH = 30;
    const d = {r: [['', '', ''], ['', '', ''], ['', '', ''], ['', '', '']], ...J(c)}, box = el('div', {class: 'tbl'});
    const nc = d.r[0]?.length || 1;
    d.r = d.r.length ? d.r.map(r => Array.from({length: nc}, (_, j) => r[j] ?? '')) : [['']];
    d.cw = Array.from({length: nc}, (_, j) => d.cw?.[j] || DCW);
    d.rh = Array.from({length: d.r.length}, (_, i) => d.rh?.[i] || DRH);
    const put = () => saveJSON(c, d), sum = a => a.reduce((s, v) => s + v, 0);
    const rtl = () => box.closest('.card')?.dir === 'rtl';
    const startRule = (e, kind, idx, t) => {
      e.preventDefault(); e.stopPropagation(); setSel([c.id]);
      const h = e.currentTarget, col = kind === 'c', from = col ? e.clientX : e.clientY, base = col ? d.cw[idx] : d.rh[idx], sg = col && rtl() ? -1 : 1;
      h.setPointerCapture(e.pointerId); h.classList.add('on');
      const move = ev => {
        const v = Math.max(col ? 40 : 24, Math.round(base + sg * ((col ? ev.clientX : ev.clientY) - from) / zoom));
        if (col) { d.cw[idx] = v; t.querySelector('colgroup').children[idx + 1].style.width = v + 'px'; t.style.width = RUL + sum(d.cw) + 'px'; }
        else { d.rh[idx] = v; t.rows[idx + 1].querySelectorAll('input').forEach(i => i.style.height = v + 'px'); }
        drawArrows();
      };
      const up = () => { h.classList.remove('on'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); put(); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    };
    const draw = () => {
      const t = el('table', {style: `width:${RUL + sum(d.cw)}px`});
      t.append(el('colgroup', {}, el('col', {style: `width:${RUL}px`}), ...d.cw.map(w => el('col', {style: `width:${w}px;--p:${w / sum(d.cw) * 100}%`}))));
      t.append(el('tr', {class: 'rulrow'}, el('td', {class: 'corner'}),
        ...d.cw.map((_, j) => el('td', {class: 'rul'}, el('i', {class: 'rh col', title: 'Drag to resize the column', onpointerdown: e => startRule(e, 'c', j, t)})))));
      d.r.forEach((row, i) => t.append(el('tr', {class: i ? '' : 'hdr'},
        el('td', {class: 'rul'}, el('i', {class: 'rh row', title: 'Drag to resize the row', onpointerdown: e => startRule(e, 'r', i, t)})),
        ...row.map((v, j) => el('td', {}, el('input', {value: v, style: `height:${d.rh[i]}px`, oninput: e => { d.r[i][j] = e.target.value; put(); }}))))));
      box.replaceChildren(t);
    };
    box.snap = () => ({cw: d.cw.slice(), rh: d.rh.slice(), r: d.r.map(r => r.slice())});
    box.fit = (base, W, H) => {   // W, H: wanted size of the whole table
      const cw = base.cw.slice(), rh = base.rh.slice(), r = base.r.map(x => x.slice()), tw = W - RUL, th = H - RUL;
      let sw = sum(cw), sh = sum(rh);
      while (tw - sw >= DCW * .6) { cw.push(DCW); sw += DCW; r.forEach(x => x.push('')); }
      while (cw.length > 1 && sw - tw > cw[cw.length - 1] / 2) { sw -= cw.pop(); r.forEach(x => x.pop()); }
      while (th - sh >= DRH * .6) { rh.push(DRH); sh += DRH; r.push(Array(cw.length).fill('')); }
      while (rh.length > 1 && sh - th > rh[rh.length - 1] / 2) { sh -= rh.pop(); r.pop(); }
      Object.assign(d, {cw, rh, r}); draw();
    };
    box.data = () => d;
    draw(); return box;
  },
  color(c) {
    const d = {hex: '#e8467c', ...J(c)}, box = el('div', {class: 'colorbody'}), sw = el('div', {class: 'sw'});
    const txt = el('input', {type: 'text', value: d.hex, maxLength: 7, placeholder: '#RRGGBB'}), pick = el('input', {type: 'color', value: d.hex});
    const set = v => { d.hex = v; sw.style.background = v; saveJSON(c, d); };
    sw.style.background = d.hex;
    txt.oninput = () => { if (/^#[0-9a-f]{6}$/i.test(txt.value)) { pick.value = txt.value; set(txt.value); } };
    pick.oninput = () => { txt.value = pick.value; set(pick.value); };
    box.append(sw, el('div', {class: 'hex'}, pick, txt)); return box;
  },
  document(c) {
    const d = {title: '', text: '', ...J(c)};
    return el('div', {class: 'docbody'},
      el('input', {class: 'dt', value: d.title, placeholder: 'Untitled document', oninput: e => { d.title = e.target.value; saveJSON(c, d); }}),
      rich(() => d.text, v => { d.text = v; saveJSON(c, d); }, 'Start writing…'));
  },
  audio: c => mediaCard(c, 'audio', {ph: 'Paste a music link (YouTube, Spotify, SoundCloud, mp3…) and press Enter', accept: 'audio/*', show: (d, box) => {
    const em = embedOf(d.url);
    if (em?.kind === 'frame') box.append(el('iframe', {class: 'live', src: em.src(false), allow: 'autoplay; encrypted-media; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin',
      style: em.h ? `flex:none;height:${em.h}px` : 'flex:none;aspect-ratio:16/9;height:auto'}));
    else box.append(el('audio', {src: d.url, controls: true, preload: 'metadata'}));
  }}),
  video: c => mediaCard(c, 'video', {ph: 'Paste a YouTube, Vimeo or video URL and press Enter', accept: 'video/*', show: (d, box) => {
    const em = embedOf(d.url);
    if (em?.kind === 'frame') box.append(el('iframe', {class: 'live', src: em.src(false), allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin'}));
    else if (em?.kind === 'audio') box.append(el('audio', {src: d.url, controls: true}));
    else box.append(el('video', {src: d.url, controls: true, playsInline: true}));
  }}),
  file(c) {
    const d = {url: '', name: '', size: 0, ...J(c)}, box = el('div', {class: 'filebody', innerHTML: icon('document')});
    if (d.url) box.append(el('div', {class: 'fi'}, el('a', {href: d.url, download: d.name || 'file', textContent: d.name || 'File', title: 'Download'}),
      el('small', {textContent: fmtSize(d.size)})));
    else {
      const f = el('input', {type: 'file', hidden: true, onchange: async e => {
        const file = e.target.files[0]; if (!file) return;
        const url = await readFile(file); if (url) { d.url = url; d.name = file.name; d.size = file.size; saveJSON(c, d); render(c); } }});
      box.append(el('button', {class: 'pick', style: 'flex:1;font:inherit;font-size:13px;padding:8px;border:1.5px dashed var(--edge);border-radius:8px;background:none;color:var(--muted);cursor:pointer',
        textContent: 'Choose a file…', onclick: () => f.click()}), f);
    }
    return box;
  },
  map(c) {
    const d = {q: '', ...J(c)}, box = el('div', {class: 'mediabody map'});
    const draw = () => {
      box.replaceChildren(el('input', {value: d.q, placeholder: 'Search a place and press Enter', oninput: e => { d.q = e.target.value; },
        onkeydown: e => { if (e.key === 'Enter') { saveJSON(c, d); draw(); } }}));
      if (d.q) box.append(el('iframe', {src: 'https://maps.google.com/maps?q=' + encodeURIComponent(d.q) + '&output=embed', loading: 'lazy'}));
    };
    draw(); return box;
  },
  sketch(c) {   // a finished drawing; a second click reopens it in the drawing tool
    const d = {w: 320, h: 220, strokes: [], ...J(c)}, svg = svgEl('svg', {class: 'sk', viewBox: `0 0 ${d.w} ${d.h}`});
    d.strokes.forEach(s => drawStroke(svg, s, true));
    return el('div', {class: 'sketchbody'}, svg);
  },
};
// ---- Freehand strokes: points are [x, y, width]; each run of equal width is one round-capped path ----
const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
function strokeParts(s) {   // -> [{w, d}]
  const p = s.p, w = i => p[i][2] ?? s.w;
  if (p.length === 1) return [{w: w(0), d: `M${p[0][0]} ${p[0][1]}l.01 0`}];
  const parts = []; let cur = null;
  for (let i = 1; i < p.length; i++) {
    const q = Math.round((w(i - 1) + w(i)) / 2 * 2) / 2;
    if (!cur || cur.w !== q) { cur = {w: q, d: `M${p[i - 1][0]} ${p[i - 1][1]}`}; parts.push(cur); }
    cur.d += `L${p[i][0]} ${p[i][1]}`;
  }
  return parts;
}
function drawStroke(parent, s, hit) {
  const g = svgEl('g', {fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
  g.style.stroke = s.c || 'var(--ink)';
  strokeParts(s).forEach(({w, d}) => g.append(svgEl('path', {d, 'stroke-width': w})));
  if (hit) {   // an invisible, wider copy so the line is easy to click while the empty box around it is not
    const all = s.p.length === 1 ? `M${s.p[0][0]} ${s.p[0][1]}l.01 0` : 'M' + s.p.map(p => p[0] + ' ' + p[1]).join('L');
    const h = svgEl('path', {d: all, 'stroke-width': Math.max(14, (s.w || 4) + 8), class: 'skhit'}); h.style.stroke = 'transparent'; g.append(h);
  }
  parent.append(g); return g;
}
const fmtSize = n => !n ? '' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const MAX_FILE = 12 * 1048576;
function readFile(file) {
  if (file.size > MAX_FILE) { alert('That file is larger than 12 MB. Use a URL instead.'); return Promise.resolve(''); }
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(''); r.readAsDataURL(file); });
}
function mediaCard(c, kind, o) {   // audio/video: a URL or an uploaded file, with a replace button
  const d = {url: '', name: '', ...J(c)}, box = el('div', {class: 'mediabody'});
  const set = (url, name) => { d.url = url; d.name = name || ''; saveJSON(c, d); draw(); };
  const draw = () => {
    box.replaceChildren();
    if (d.url) {
      box.append(el('div', {class: 'mhead', innerHTML: icon(kind, 'sm')}, el('span', {textContent: d.name || (d.url.startsWith('data:') ? kind : d.url)}),
        el('button', {innerHTML: icon('x', 'sm'), title: 'Replace', onclick: () => set('')})));
      o.show(d, box);
    } else {
      const f = el('input', {type: 'file', accept: o.accept, hidden: true, onchange: async e => { const file = e.target.files[0]; if (file) { const u = await readFile(file); if (u) set(u, file.name); } }});
      box.append(el('input', {placeholder: o.ph, onkeydown: e => { if (e.key === 'Enter' && e.target.value.trim()) set(e.target.value.trim()); }}),
        el('button', {class: 'pick', innerHTML: icon('upload', 'sm') + 'Upload ' + kind, onclick: () => f.click()}), f);
    }
  };
  draw(); return box;
}

function render(c) {
  if (c.type === 'arrow') { drawArrows(); return; }
  const old = node(c.id), oldPid = +old?.dataset.pid || 0;
  const keep = old?.classList.contains('editing') ? 'editing' : '';
  old?.remove();
  const tools = el('div', {class: 'tools'});
  if (!NOCOLOR.includes(c.type)) {
    COLORS.forEach(col => tools.append(el('button', {class: 'sw' + ((c.color || '') === col ? ' on' : ''), style: `background:var(${col ? '--c-' + col : '--card'})`,
      title: col ? 'Color: ' + col : 'No color', onclick: () => setColor(targets(c), col)})));
    tools.append(el('span', {class: 'div'}));
  }
  if (c.type === 'image') tools.append(el('button', {innerHTML: icon('replace', 'sm'), title: 'Replace image', onclick: () => { save(c, {content: ''}); render(c); }}));
  if (!NOTITLE.includes(c.type)) tools.append(el('button', {class: 'ttl', innerHTML: icon('ctitle', 'sm') + `<span>${st(c).t === undefined ? 'Add title' : 'Remove title'}</span>`,
    title: 'Give this card a header', onclick: () => toggleTitle(cards.get(c.id))}));
  if (c.type !== 'board') tools.append(el('button', {innerHTML: icon('copy', 'sm'), title: 'Duplicate (Ctrl+D)', onclick: () => duplicate(targets(c))}));
  tools.append(el('button', {innerHTML: icon('trash', 'sm'), title: 'Delete (Del)', onclick: () => deleteCards(targets(c))}));
  const inCol = inColumn(c) && !!node(c.parent_id);
  const titled = !NOTITLE.includes(c.type) && st(c).t !== undefined;
  const n = el('div', {id: 'c' + c.id, class: `card ${c.type} col-${c.color || 'none'} ${inCol ? 'incol ' : ''}${titled ? 'titled ' : ''}${keep}${sel.has(c.id) ? ' selected' : ''}`},
    tools, ...(titled ? [el('input', {class: 'ctitle', value: st(c).t, placeholder: 'Title', style: st(c).ts ? `font-size:${st(c).ts}px` : '',
      oninput: e => save(c, {style: JSON.stringify({...st(c), t: e.target.value})}, 1),
      onblur: () => setTimeout(() => { const k = cards.get(c.id); if (k && st(k).t === '') toggleTitle(k); }, 0)})] : []),
    bodies[c.type](c), el('div', {class: 'resize'}),
    ...['t', 'r', 'b', 'l'].map(s => el('div', {class: 'anchor ' + s, title: 'Drag to connect with an arrow'})));
  n.dataset.pid = inCol ? c.parent_id : '';
  if (!inCol) {   // cards in a column are laid out by the column
    Object.assign(n.style, {left: c.x + 'px', top: c.y + 'px', width: c.type === 'table' ? 'max-content' : c.w + 'px', zIndex: c.type === 'column' ? 0 : c.z});
    if (c.h && !['column', 'table'].includes(c.type)) n.style.height = c.h + 'px';
  }
  applyStyle(n, c);
  if (c.type === 'board') n.addEventListener('dblclick', e => { if (!e.target.closest(TEXT)) location.hash = c.ref_board_id; });
  (inCol ? node(c.parent_id).querySelector('.colcards') : world).append(n); ro.observe(n);
  if (c.type === 'column') {
    [...cards.values()].filter(k => k.parent_id === c.id && inColumn(k)).sort((a, b) => a.y - b.y || a.id - b.id).forEach(render);
    reflowColumn(c.id);
  }
  if (inCol) { fitText(n); reflowColumn(c.parent_id); }
  if (oldPid && oldPid !== c.parent_id) reflowColumn(oldPid);
}
function reflowColumn(id) {   // keep a column's cards in order and its "N cards" label current
  const cont = node(id)?.querySelector(':scope > .colbody > .colcards'); if (!cont) return;
  const kids = [...cards.values()].filter(k => k.parent_id === id).sort((a, b) => a.y - b.y || a.id - b.id)
    .map(k => node(k.id)).filter(k => k && k.parentElement === cont);
  cont.append(...kids);
  const nb = kids.filter(k => k.classList.contains('board')).length, nk = kids.length - nb, s = k => k === 1 ? '' : 's';
  node(id).querySelector(':scope > .colbody > .colcount').textContent = (nb ? `${nb} board${s(nb)}, ` : '') + `${nk} card${s(nk)}`;
  cont.classList.toggle('empty', !kids.length);
}
function fitText(n) {   // notes and comments inside a column grow with their text
  if (!n.matches('.note,.comment')) return;
  const t = n.querySelector('textarea'); if (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
}
document.addEventListener('input', e => { const n = e.target.closest?.('.incol'); if (n && e.target.matches('textarea')) fitText(n); });
const NOCOLOR = ['board', 'heading', 'color', 'sketch', 'label'];
const NOTITLE = ['arrow', 'label', 'heading', 'column', 'board'];
function toggleTitle(c) {
  const s = st(c);
  if (s.t !== undefined) { const {t, ...r} = s; save(c, {style: Object.keys(r).length ? JSON.stringify(r) : ''}); render(c); return; }
  save(c, {style: JSON.stringify({...s, t: ''})}); render(c); setSel([c.id]);
  const n = node(c.id); n.classList.add('editing'); n.querySelector('.ctitle')?.focus();
}
const targets = c => sel.has(c.id) ? [...sel] : [c.id];
const placeable = c => c && c.type !== 'arrow';
function setColor(ids, col) {
  const list = ids.map(id => cards.get(id)).filter(c => placeable(c) && !NOCOLOR.includes(c.type));
  if (!list.length) return;
  saveMany(list.map(c => ({c, fields: {color: col}}))); list.forEach(render);
}
async function deleteCards(ids) {
  ids = ids.filter(id => cards.has(id));
  if (!ids.length) return;
  const kids = [...cards.values()].filter(k => ids.includes(k.parent_id) && !ids.includes(k.id)).map(k => k.id);
  ids = [...new Set([...kids, ...ids])].sort((a, b) => (cards.get(a).type === 'column') - (cards.get(b).type === 'column'));   // a column's cards go with it; undo recreates the column first
  const hasBoard = ids.some(id => cards.get(id).type === 'board');
  if (hasBoard && !confirm('Delete this board and everything inside it? This cannot be undone.')) return;
  const gone = new Set(ids), ops = [];
  for (const c of cards.values()) {   // arrows attached to a deleted card stay where they were
    if (c.type !== 'arrow' || gone.has(c.id)) continue;
    const d = arrowData(c), e = ends(d); let hit = false;
    for (const k of ['a', 'b']) if (gone.has(d[k].card)) { d[k] = {card: null, x: e[k].x, y: e[k].y}; hit = true; }
    if (hit) ops.push({op: 'set', id: c.id, before: {content: c.content}, after: {content: JSON.stringify(d)}});
  }
  ids.forEach(id => ops.push({op: 'delete', card: {...cards.get(id)}}));
  ops.forEach(o => run(o, false));
  if (hasBoard) { undoS.length = redoS.length = 0; paintHist(); } else pushHist(ops);
}
async function duplicate(ids) {
  const out = [], ops = [];
  const mk = async (c, over = {}) => {
    const body = {board_id: boardId, type: c.type, x: c.x + 28, y: c.y + 28, w: c.w, h: c.h, z: c.type === 'column' ? 0 : zTop++, style: c.style, color: c.color, content: c.content, ...over};
    const n = await q(() => api('/api/cards', 'POST', body));
    cards.set(n.id, n); render(n); ops.push({op: 'create', card: {...n}}); return n;
  };
  for (const c of ids.map(id => cards.get(id)).filter(c => placeable(c) && c.type !== 'board')) {
    if (inColumn(c)) {   // a copy lands right below the original, unless its whole column is being copied
      if (ids.includes(c.parent_id)) continue;
      out.push((await mk(c, {x: 0, y: c.y + .5, parent_id: c.parent_id})).id); continue;
    }
    const n = await mk(c); out.push(n.id);
    if (c.type === 'column') for (const k of [...cards.values()].filter(k => k.parent_id === c.id && k.type !== 'board')) await mk(k, {x: 0, y: k.y, parent_id: n.id});
  }
  if (ops.length) { pushHist(ops); setSel(out); }
}

// ---- Images ----
function fileToDataURL(file, max = 1280) {
  return new Promise(res => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), cv = el('canvas', {width: Math.round(img.width * k), height: Math.round(img.height * k)});
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      res(cv.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', .85));
    };
    img.src = url;
  });
}
async function addImages(files, at) {
  let i = 0;
  for (const f of files) if (f.type.startsWith('image/')) { await add('image', at.x + i * 24, at.y + i * 24, await fileToDataURL(f)); i++; }
}
document.addEventListener('paste', e => {
  if (isTyping(e)) return;
  const url = asUrl(e.clipboardData.getData('text/plain'));
  if (url && !e.clipboardData.files.length) { e.preventDefault(); addLink(url, toWorld(innerWidth / 2, innerHeight / 2)); return; }
  const files = [...e.clipboardData.files]; if (!files.length) return;
  e.preventDefault(); addImages(files, toWorld(innerWidth / 2 - 130, innerHeight / 2 - 80));
});
viewport.addEventListener('dragover', e => e.preventDefault());
const asUrl = t => { t = (t || '').trim().split(/\r?\n/).find(l => l && !l.startsWith('#')) || ''; return /^(https?:\/\/|www\.)\S+$/i.test(t) ? t : ''; };
const addLink = (url, at) => add('link', at.x - 150, at.y - 40, JSON.stringify({url: /^www\./i.test(url) ? 'https://' + url : url, title: ''}));
viewport.addEventListener('drop', e => {
  e.preventDefault(); const at = toWorld(e.clientX, e.clientY), dt = e.dataTransfer;
  const type = dt.getData('application/x-nc-add');
  if (type === 'arrow') { addArrowAt(at); return; }
  if (type) { add(type, at.x - (SIZES[type]?.[0] || 220) / 2, at.y - 30); return; }
  if (dt.files.length && [...dt.files].every(isProjectFile)) return;   // handled by the page-wide drop below
  if (dt.files.length) { addImages([...dt.files], at); return; }
  const url = asUrl(dt.getData('text/uri-list') || dt.getData('text/plain'));
  if (url) addLink(url, at);
});

// ---- Arrows: stored as cards of type "arrow" (content = JSON endpoints + style) ----
const ro = new ResizeObserver(() => drawArrows());
const arrowData = c => {
  const d = {a: {card: null, x: 0, y: 0}, b: {card: null, x: 0, y: 0}, bend: {x: 0, y: 0}, style: 'solid', head: 'end', color: 0, width: 2.5, label: '', ...J(c)};
  if (d.dashed && d.style === 'solid') d.style = 'dashed';
  return d;
};
function rectOf(id) {   // position in board coordinates, also for cards nested in a column
  const n = id && node(id); if (!n) return null;
  let x = n.offsetLeft, y = n.offsetTop, p = n.offsetParent;
  while (p && p !== world && p.classList?.contains('card')) { x += p.offsetLeft + p.clientLeft; y += p.offsetTop + p.clientTop; p = p.offsetParent; }
  return {x, y, w: n.offsetWidth, h: n.offsetHeight};
}
function edge(r, p) {   // point where the line from the card's center toward p leaves the card
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, dx = p.x - cx, dy = p.y - cy;
  const k = Math.max(Math.abs(dx) / (r.w / 2), Math.abs(dy) / (r.h / 2));
  return k < 1e-6 ? {x: cx, y: cy} : {x: cx + dx / k, y: cy + dy / k};
}
function ends(d) {
  const ra = rectOf(d.a.card), rb = rectOf(d.b.card);
  const ca = ra ? {x: ra.x + ra.w / 2, y: ra.y + ra.h / 2} : d.a, cb = rb ? {x: rb.x + rb.w / 2, y: rb.y + rb.h / 2} : d.b;
  const mid = {x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2}, p = {x: mid.x + d.bend.x, y: mid.y + d.bend.y};
  return {a: ra ? edge(ra, p) : ca, b: rb ? edge(rb, p) : cb, p, mid};
}
function cardAt(p, skip) {    // topmost non-arrow card under a world point (8px grace)
  let best = null;
  for (const c of cards.values()) {
    const r = placeable(c) && c.id !== skip && rectOf(c.id); if (!r) continue;
    const rank = k => k.parent_id ? 1e9 + k.z : k.z;   // a card inside a column sits above the column
    if (p.x >= r.x - 8 && p.x <= r.x + r.w + 8 && p.y >= r.y - 8 && p.y <= r.y + r.h + 8 && (!best || rank(c) >= rank(best))) best = c;
  }
  return best;
}
function drawArrows() {
  const A = $('#arrows'), H = $('#handles'); if (!A) return;
  let a = '', h = '', selMid = null, selBox = null; const defs = new Map();
  const head = (ci, w) => {   // arrowheads are sized in pixels from the stroke width so they stay clearly visible
    const id = `ah${ci}_${String(w).replace('.', 'p')}`, S = Math.round(16 + w * 5);
    if (!defs.has(id)) defs.set(id, `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="${S}" markerHeight="${S}" orient="auto-start-reverse"><path d="M0 0L10 5L0 10L2.6 5z" style="fill:${ARROW_COLORS[ci] || 'var(--ink)'}"/></marker>`);
    return id;
  };
  for (const c of cards.values()) {
    if (c.type !== 'arrow') continue;
    const d = arrowData(c), e = ends(d), isSel = c.id === selArrow, picked = isSel || sel.has(c.id), w = d.width, ci = ARROW_COLORS[d.color | 0] !== undefined ? d.color | 0 : 0;
    const path = `M${e.a.x} ${e.a.y}Q${e.p.x} ${e.p.y} ${e.b.x} ${e.b.y}`;
    const dash = d.style === 'dashed' ? `stroke-dasharray="${w * 3.5} ${w * 3}"` : d.style === 'dotted' ? `stroke-dasharray="0.1 ${w * 2.8}"` : '';
    const mk = (d.head === 'end' || d.head === 'both' ? ` marker-end="url(#${head(ci, w)})"` : '') + (d.head === 'start' || d.head === 'both' ? ` marker-start="url(#${head(ci, w)})"` : '');
    const m = {x: (e.a.x + 2 * e.p.x + e.b.x) / 4, y: (e.a.y + 2 * e.p.y + e.b.y) / 4};
    a += `<path class="hit" data-id="${c.id}" d="${path}"/><path class="line${picked ? ' sel' : ''}" d="${path}" stroke-width="${w}" style="stroke:${ARROW_COLORS[ci] || 'var(--ink)'}" ${dash}${mk}/>`;
    if (d.label) a += `<text class="alabel" data-id="${c.id}" x="${m.x}" y="${m.y}" text-anchor="middle" dominant-baseline="central">${d.label.replace(/[&<>]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[ch]))}</text>`;
    if (isSel) {
      const r = 7 / zoom; selMid = m; selBox = {x0: Math.min(e.a.x, e.b.x, m.x), y0: Math.min(e.a.y, e.b.y, m.y), y1: Math.max(e.a.y, e.b.y, m.y)};
      for (const [k, pt] of [['a', e.a], ['b', e.b]]) {   // show where an attached end really points: a dotted line to the card's center
        const rc = rectOf(d[k].card); if (!rc) continue;
        h += `<line class="root" x1="${pt.x}" y1="${pt.y}" x2="${rc.x + rc.w / 2}" y2="${rc.y + rc.h / 2}"/><circle class="rootdot" cx="${rc.x + rc.w / 2}" cy="${rc.y + rc.h / 2}" r="${4 / zoom}"/>`;
      }
      h += `<circle class="handle" data-k="a" cx="${e.a.x}" cy="${e.a.y}" r="${r}"/><circle class="handle mid" data-k="m" cx="${m.x}" cy="${m.y}" r="${r}"><title>Drag to bend · double-click to straighten</title></circle><circle class="handle" data-k="b" cx="${e.b.x}" cy="${e.b.y}" r="${r}"/>`;
    }
  }
  guides.forEach(g => h += `<line class="guide" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}"/>`);
  A.innerHTML = '<defs>' + [...defs.values()].join('') + '</defs>' + a; H.innerHTML = h;
  if (selMid && !bar.hidden) {   // keep the bar clear of the arrow's handles: above them, or below when there is no room
    let top = pan.y + selBox.y0 * zoom - 62;
    if (top < 96) top = pan.y + selBox.y1 * zoom + 30;
    bar.style.left = Math.min(innerWidth - 200, Math.max(200, pan.x + selMid.x * zoom)) + 'px';
    bar.style.top = Math.min(innerHeight - 60, top) + 'px';
  }
}
function buildBar() {
  const c = cards.get(selArrow); if (!c) { bar.hidden = true; return; }
  const d = arrowData(c), b = (act, ic, title, extra = '') => `<button data-act="${act}" title="${title}" ${extra}>${icon(ic, 'sm')}</button>`;
  const typing = document.activeElement === bar.querySelector('input'), label = bar.querySelector('input')?.value;
  bar.innerHTML = b('style', 'st-' + d.style, 'Line style: ' + d.style) + b('head', 'hd-' + d.head, 'Arrowheads: ' + d.head) +
    `<button data-act="width" title="Thickness">${`<svg class="i sm" viewBox="0 0 24 24"><path d="M3 12h18" stroke-width="${d.width}"/></svg>`}</button>` +
    '<span class="div"></span>' + ARROW_COLORS.map((col, i) => `<button class="sw${(d.color | 0) === i ? ' on' : ''}" data-act="color" data-v="${i}" title="Color" style="background:${col || 'var(--ink)'}"></button>`).join('') +
    '<span class="div"></span><input placeholder="Label…" value="" maxlength="60">' +
    '<span class="div"></span>' + b('flip', 'flip', 'Reverse direction') + b('del', 'trash', 'Delete arrow (Del)');
  const inp = bar.querySelector('input'); inp.value = typing && label != null ? label : d.label;
  inp.oninput = () => { d.label = inp.value; saveMany([{c, fields: {content: JSON.stringify(d)}}], 'lbl' + c.id); drawArrows(); };
  inp.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') inp.blur(); e.stopPropagation(); };
}
function selectArrow(id) { clearSel(); selArrow = id; bar.hidden = false; buildBar(); drawArrows(); }
bar.addEventListener('pointerdown', e => e.stopPropagation());
bar.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !selArrow) return;
  const c = cards.get(selArrow), d = arrowData(c), act = b.dataset.act, next = (list, v) => list[(list.indexOf(v) + 1) % list.length];
  if (act === 'del') return deleteCards([c.id]);
  if (act === 'style') d.style = next(STYLES, d.style);
  else if (act === 'head') d.head = next(HEADS, d.head);
  else if (act === 'width') d.width = next(WIDTHS, d.width);
  else if (act === 'color') d.color = +b.dataset.v;
  else if (act === 'flip') [d.a, d.b] = [d.b, d.a];
  delete d.dashed; save(c, {content: JSON.stringify(d)}); buildBar(); drawArrows();
});
const newArrowJSON = (a, p) => JSON.stringify({a, b: {card: null, x: p.x, y: p.y}, bend: {x: 0, y: 0}, style: 'solid', head: 'end', color: 0, width: 2.5, label: ''});
function startArrowMove(c, e) {
  const d = arrowData(c), ids = new Set();
  for (const k of ['a', 'b']) { const t = cards.get(d[k].card); if (t) ids.add(t.parent_id || t.id); }   // a card in a column moves its column
  const items = [...ids].map(id => cards.get(id)).filter(k => k && node(k.id)).map(k => ({c: k, n: node(k.id), x: k.x, y: k.y}));
  drag = {t: 'amove', c, d, before: c.content, items, sx: e.clientX, sy: e.clientY, moved: false, mx: 0, my: 0};
}
async function addArrowAt(p) {   // drop a ready-made arrow on the board
  const body = {board_id: boardId, type: 'arrow', x: Math.round(p.x), y: Math.round(p.y), z: zTop++, w: 1,
    content: JSON.stringify({a: {card: null, x: p.x - 90, y: p.y}, b: {card: null, x: p.x + 90, y: p.y}, bend: {x: 0, y: 0}, style: 'solid', head: 'end', color: 0, width: 2.5, label: ''})};
  const c = await q(() => api('/api/cards', 'POST', body));
  cards.set(c.id, c); pushHist([{op: 'create', card: {...c}}]); selectArrow(c.id);
}
function startArrow(card, p) {   // create an arrow and drag its free end
  const dr = drag = {t: 'arrow', k: 'b', c: null, created: true};
  const a = card ? {card: card.id, x: p.x, y: p.y} : {card: null, x: p.x, y: p.y};
  q(() => api('/api/cards', 'POST', {board_id: boardId, type: 'arrow', x: Math.round(p.x), y: Math.round(p.y), z: zTop++, w: 1, content: newArrowJSON(a, p)})).then(c => {
    cards.set(c.id, c); dr.c = c; drawArrows();
    if (dr.ended) finishArrow(dr);
  });
}
function finishArrow(dr) {
  const c = dr.c, d = arrowData(c);
  if (dr.created) {
    const e = ends(d), tiny = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y) < 16 || (d.a.card && d.a.card === d.b.card);
    if (tiny) { q(() => api('/api/cards/' + c.id, 'DELETE')); cards.delete(c.id); drawArrows(); return; }
    q(() => api('/api/cards/' + c.id, 'PATCH', {content: c.content})); pushHist([{op: 'create', card: {...c}}]);
    setArrowMode(false); selectArrow(c.id);
  } else if (c.content !== dr.before) {
    const after = c.content; c.content = dr.before; save(c, {content: after});
  }
}
function setArrowMode(on) { if (on) setLabelMode(false); arrowMode = on; document.body.classList.toggle('arrow-mode', on); $('#arrowtool').classList.toggle('on', on); }
$('#arrowtool').onclick = () => { const w = toWorld(innerWidth / 2, innerHeight / 2), j = cards.size % 6 * 24; clearSel(); addArrowAt({x: w.x + j, y: w.y + j}); };
$('#arrowtool').draggable = true;
$('#arrowtool').addEventListener('dragstart', e => { e.dataTransfer.setData('application/x-nc-add', 'arrow'); e.dataTransfer.effectAllowed = 'copy'; });
let labelMode = false;
function setLabelMode(on) { if (on) setArrowMode(false); labelMode = on; document.body.classList.toggle('label-mode', on); $('#labeltool').classList.toggle('on', on); }
$('#labeltool').onclick = () => { clearSel(); setLabelMode(!labelMode); };

// ---- Selection ----
function paintSel() {
  document.querySelectorAll('.card').forEach(n => {
    const id = +n.id.slice(1), on = sel.has(id);
    n.classList.toggle('selected', on); n.classList.toggle('solo', on && sel.size === 1);
    if (!on || sel.size > 1) n.classList.remove('editing');
  });
  const f = document.activeElement?.closest?.('.card');
  if (f && !(sel.has(+f.id.slice(1)) && sel.size === 1)) document.activeElement.blur();
  const np = [...sel].filter(id => placeable(cards.get(id))).length;
  document.querySelectorAll('[data-align]').forEach(b => b.disabled = np < (b.dataset.align.startsWith('dist') ? 3 : 2));
  paintFmt();
}
function setSel(ids) {
  sel = new Set(ids.filter(id => cards.has(id)));   // may include arrows (box-selected)
  if (sel.size && selArrow) { selArrow = null; bar.hidden = true; drawArrows(); }
  paintSel(); drawArrows();
}
function clearSel() {
  if (selArrow) { selArrow = null; bar.hidden = true; drawArrows(); }
  setSel([]);
}
function startEdit(n, e) {
  const sc = cards.get(+n.id.slice(1)); if (sc?.type === 'sketch') { openDraw(sc); return; }
  n.classList.add('selected', 'editing');
  let t = e && document.elementFromPoint(e.clientX, e.clientY);
  if (!t || !t.closest(TEXT) || !n.contains(t)) t = [...n.querySelectorAll(TEXT)].find(x => !x.matches('.ctitle')) || n.querySelector(TEXT);
  else if (!t.matches(TEXT)) t = t.closest(TEXT);
  if (t) {
    t.focus();
    if (t.classList.contains('rt')) { const r = document.createRange(), s = getSelection(); r.selectNodeContents(t); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
    else try { const l = t.value.length; t.setSelectionRange(l, l); } catch {}
  }
}

// ---- Alignment ----
function moveNode(c) { const n = node(c.id); if (n) { n.style.left = c.x + 'px'; n.style.top = c.y + 'px'; } }
function align(kind) {
  const items = [...sel].map(id => cards.get(id)).filter(c => placeable(c) && !inColumn(c)).map(c => ({c, r: rectOf(c.id)})).filter(i => i.r);
  if (items.length < 2) return;
  const minX = Math.min(...items.map(i => i.r.x)), maxX = Math.max(...items.map(i => i.r.x + i.r.w));
  const minY = Math.min(...items.map(i => i.r.y)), maxY = Math.max(...items.map(i => i.r.y + i.r.h));
  const pos = new Map();
  if (kind.startsWith('dist')) {
    const h = kind === 'dist-h', k = h ? 'x' : 'y', s = h ? 'w' : 'h';
    if (items.length < 3) return;
    items.sort((p, q2) => p.r[k] - q2.r[k]);
    const total = items.reduce((t, i) => t + i.r[s], 0), gap = ((h ? maxX - minX : maxY - minY) - total) / (items.length - 1);
    let at = h ? minX : minY;
    items.forEach(i => { pos.set(i.c, h ? {x: at} : {y: at}); at += i.r[s] + gap; });
  } else items.forEach(({c, r}) => pos.set(c, {
    left: {x: minX}, right: {x: maxX - r.w}, hcenter: {x: (minX + maxX) / 2 - r.w / 2},
    top: {y: minY}, bottom: {y: maxY - r.h}, vcenter: {y: (minY + maxY) / 2 - r.h / 2},
  }[kind]));
  const list = [...pos].map(([c, f]) => ({c, fields: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Math.round(v)]))}))
    .filter(({c, fields}) => Object.entries(fields).some(([k, v]) => c[k] !== v));
  if (!list.length) return;
  saveMany(list); list.forEach(({c}) => moveNode(c)); drawArrows();
}
document.querySelectorAll('[data-align]').forEach(b => b.onclick = () => align(b.dataset.align));

// ---- Theme & zoom ----
const root = document.documentElement;
const paintTheme = () => $('#theme').innerHTML = icon(root.dataset.theme === 'dark' ? 'sun' : 'moon');
$('#theme').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', root.dataset.theme); paintTheme(); };
function zoomTo(nz, cx = innerWidth / 2, cy = innerHeight / 2) {
  nz = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nz));
  let w = toWorld(cx, cy);
  if (nz > zoom) {   // zooming in drifts toward the cards, so a view lost in empty space finds its way back
    const r = contentRect();
    if (r) { const t = nearestIn(r, w), k = Math.min(.6, nz / zoom - 1 + .08); w = {x: w.x + (t.x - w.x) * k, y: w.y + (t.y - w.y) * k}; }
  }
  pan = {x: cx - w.x * nz, y: cy - w.y * nz}; zoom = nz; setPan(); drawArrows();
}
$('#zoom').onclick = () => zoomTo(1);
$('#fit').innerHTML = icon('fit'); $('#fit').onclick = () => { fitView(true); drawArrows(); };
$('#zoomin').onclick = () => zoomTo(zoom * 1.2);
$('#zoomout').onclick = () => zoomTo(zoom / 1.2);
paintTheme();

// ---- Pointer interaction ----
document.addEventListener('pointerdown', e => {
  if (e.target.closest('#toolbar,#topbar,#arrowbar,#tabs,#fmtbar,#more,#dash,#drawbar,#drawlayer,#filemenu,#exportlayer,#qk,#lightbox')) return;
  document.body.classList.add('busy');
  if (e.button === 1 || (spaceDown && e.button === 0)) {
    viewport.classList.add('panning'); drag = {t: 'pan', sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y}; e.preventDefault(); return;
  }
  if (e.button !== 0) return;
  const hd = e.target.closest('.handle');
  if (hd) { drag = {t: 'arrow', k: hd.dataset.k, c: cards.get(selArrow), before: cards.get(selArrow).content}; e.preventDefault(); return; }
  const hit = e.target.closest('.hit,.alabel');
  if (hit && !arrowMode) { const ac = cards.get(+hit.dataset.id); selectArrow(ac.id); startArrowMove(ac, e); return; }
  const p = toWorld(e.clientX, e.clientY), n = e.target.closest('.card');
  if (arrowMode) { startArrow(n ? cards.get(+n.id.slice(1)) : cardAt(p), p); e.preventDefault(); return; }
  if (labelMode && !n?.classList.contains('label')) {   // click anywhere to drop a text label and type
    setLabelMode(false); e.preventDefault(); add('label', p.x, p.y - 12); return;
  }
  if (!n) {
    if (e.target === viewport || e.target === world) {
      if (!e.shiftKey) clearSel();
      getSelection().removeAllRanges();
      drag = {t: 'marq', sx: e.clientX, sy: e.clientY, base: new Set(e.shiftKey ? sel : []), moved: false};
    }
    return;
  }
  const c = cards.get(+n.id.slice(1));
  if (e.target.closest('.tools')) return;
  if (e.target.closest('.anchor')) { startArrow(c, p); e.preventDefault(); return; }
  if (n.classList.contains('editing') && e.target.closest(TEXT)) return;   // placing the caret / typing
  if (e.target.closest('button,a:not(.go),input[type=checkbox],audio,video')) { if (!sel.has(c.id)) setSel([c.id]); return; }
  if (e.target.closest('.resize')) {
    setSel([c.id]); drag = {t: 'size', c, n, sx: e.clientX, sy: e.clientY, ow: n.offsetWidth, oh: n.offsetHeight, bw: c.w, bh: c.h};
    const tbl = c.type === 'table' ? n.querySelector('.tbl') : null; if (tbl) { drag.tbl = tbl; drag.base = tbl.snap(); }
    return;
  }
  const wasSel = sel.has(c.id);
  if (e.shiftKey) { const s = new Set(sel); wasSel ? s.delete(c.id) : s.add(c.id); setSel([...s]); if (wasSel) return; }
  else if (!wasSel) setSel([c.id]);
  n.classList.remove('editing');
  if (n.contains(document.activeElement)) document.activeElement.blur();
  if (c.type !== 'column' && !inColumn(c)) { n.style.zIndex = zTop; patch(c, {z: zTop++}); }
  // a column's own cards travel inside it, so only cards that are not under another selected column move by themselves
  const items = [...sel].map(id => cards.get(id)).filter(k => placeable(k) && !(inColumn(k) && sel.has(k.parent_id)))
    .map(k => ({c: k, n: node(k.id), r: rectOf(k.id)})).filter(i => i.n && i.r).map(i => ({...i, ox: i.r.x, oy: i.r.y}));
  const box = {x0: Math.min(...items.map(i => i.r.x)), y0: Math.min(...items.map(i => i.r.y)), x1: Math.max(...items.map(i => i.r.x + i.r.w)), y1: Math.max(...items.map(i => i.r.y + i.r.h))};
  const others = [...cards.values()].filter(k => placeable(k) && !inColumn(k) && !items.some(i => i.c === k)).map(k => rectOf(k.id)).filter(Boolean);
  drag = {t: 'move', c, items, box, others, was: wasSel && sel.size === 1 && !e.shiftKey, shift: e.shiftKey, moved: false, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, tx: 0, ty: 0, cx: 0, cy: 0};
});
function snapMove(dr, dx, dy, thr) {   // snap the moving group's edges/centers to other cards; fills `guides`
  const b = {x0: dr.box.x0 + dx, y0: dr.box.y0 + dy, x1: dr.box.x1 + dx, y1: dr.box.y1 + dy};
  const best = (mine, theirs) => { let m = null;
    for (const t of theirs) for (const v of mine) { const diff = t - v; if (Math.abs(diff) <= thr && (m === null || Math.abs(diff) < Math.abs(m))) m = diff; }
    return m; };
  const xs = r => [r.x, r.x + r.w / 2, r.x + r.w], ys = r => [r.y, r.y + r.h / 2, r.y + r.h];
  const sx = best([b.x0, (b.x0 + b.x1) / 2, b.x1], dr.others.flatMap(xs)), sy = best([b.y0, (b.y0 + b.y1) / 2, b.y1], dr.others.flatMap(ys));
  if (sx !== null) dx += sx; if (sy !== null) dy += sy;
  const f = {x0: dr.box.x0 + dx, y0: dr.box.y0 + dy, x1: dr.box.x1 + dx, y1: dr.box.y1 + dy};
  guides = [];
  for (const r of dr.others) {
    for (const v of [f.x0, (f.x0 + f.x1) / 2, f.x1]) for (const t of xs(r))
      if (Math.abs(v - t) < .5) guides.push({x1: t, x2: t, y1: Math.min(f.y0, r.y) - 12, y2: Math.max(f.y1, r.y + r.h) + 12});
    for (const v of [f.y0, (f.y0 + f.y1) / 2, f.y1]) for (const t of ys(r))
      if (Math.abs(v - t) < .5) guides.push({y1: t, y2: t, x1: Math.min(f.x0, r.x) - 12, x2: Math.max(f.x1, r.x + r.w) + 12});
  }
  return {dx, dy};
}
// ---- Moving cards: eased follow with a slight tilt, and dropping into columns ----
const loose = i => ['column', 'sketch'].includes(i.c.type);   // these never go inside a column
function detachItems(dr) {   // lift cards out of their column so they can travel freely above the board
  const rects = dr.items.map(i => rectOf(i.c.id)), cols = new Set();
  dr.items.forEach((i, k) => {
    i.n._dr = dr; i.n.classList.add('dragging');
    if (!i.n.classList.contains('incol')) return;
    const r = rects[k]; cols.add(i.c.parent_id); i.ox = r.x; i.oy = r.y;
    i.n.classList.remove('incol'); world.append(i.n);
    Object.assign(i.n.style, {left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: ''});
  });
  cols.forEach(reflowColumn);
}
function dropTarget(dr, p) {   // the column under the pointer, if the dragged cards may go into one
  if (dr.items.every(loose)) return null;
  let best = null;
  for (const k of cards.values()) {
    if (k.type !== 'column' || dr.items.some(i => i.c === k)) continue;
    const r = rectOf(k.id);
    if (r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) best = k;
  }
  return best;
}
function paintDrop(dr, p) {   // highlight the column and show where the cards would land
  document.querySelectorAll('.dropline').forEach(x => x.remove());
  document.querySelectorAll('.card.dropping').forEach(x => x.classList.remove('dropping'));
  const col = dr.drop; dr.at = null; if (!col) return;
  const movers = new Set(dr.items.filter(i => !loose(i)).map(i => i.c.id));
  const sibs = [...cards.values()].filter(k => k.parent_id === col.id && !movers.has(k.id)).sort((a, b) => a.y - b.y || a.id - b.id)
    .map(k => ({c: k, r: rectOf(k.id)})).filter(s => s.r);
  const idx = sibs.filter(s => p.y > s.r.y + s.r.h / 2).length;
  dr.at = {col, idx, sibs};
  node(col.id).classList.add('dropping');
  const cont = node(col.id).querySelector(':scope > .colbody > .colcards'), ref = sibs[idx] && node(sibs[idx].c.id), line = el('div', {class: 'dropline'});
  ref && ref.parentElement === cont ? cont.insertBefore(line, ref) : cont.append(line);
}
function animateDrag(dr) {
  dr.raf = 0;
  const ex = dr.tx - dr.cx, ey = dr.ty - dr.cy, done = Math.abs(ex) < .1 && Math.abs(ey) < .1;
  if (done) { dr.cx = dr.tx; dr.cy = dr.ty; } else { dr.cx += ex * .36; dr.cy += ey * .36; }
  const tilt = done ? 0 : Math.max(-6, Math.min(6, (dr.tx - dr.cx) * zoom * .1));   // leans into the direction of travel while catching up
  dr.items.forEach(i => { if (i.n._dr !== dr) return; Object.assign(i.n.style, {left: i.ox + dr.cx + 'px', top: i.oy + dr.cy + 'px', rotate: tilt + 'deg'}); });
  drawArrows();
  if (!done) dr.raf = requestAnimationFrame(() => animateDrag(dr));
  else if (dr.ended) settle(dr);
}
function settle(dr) {
  dr.items.forEach(i => {
    if (i.n._dr !== dr) return;
    i.n._dr = null; i.n.classList.remove('dragging'); i.n.style.rotate = '';
    if (!i.c.parent_id && i.n.isConnected) { i.n.style.left = i.c.x + 'px'; i.n.style.top = i.c.y + 'px'; }
  });
  drawArrows();
}
function commitMove(dr) {
  document.querySelectorAll('.dropline').forEach(x => x.remove());
  document.querySelectorAll('.card.dropping').forEach(x => x.classList.remove('dropping'));
  const list = [], into = [], at = dr.at;
  if (at) {   // spread the dropped cards between their new neighbours
    into.push(...dr.items.filter(i => !loose(i)).sort((a, b) => a.oy - b.oy));
    const n = into.length, prev = at.sibs[at.idx - 1]?.c.y, next = at.sibs[at.idx]?.c.y;
    const lo = prev ?? (next != null ? next - (n + 1) : 0), hi = next ?? (prev != null ? prev + n + 1 : n + 1);
    into.forEach((i, k) => list.push({c: i.c, fields: {parent_id: at.col.id, x: 0, y: lo + (hi - lo) * (k + 1) / (n + 1)}}));
  }
  dr.items.filter(i => !into.includes(i)).forEach(i => {
    const f = {x: Math.round(i.ox + dr.tx), y: Math.round(i.oy + dr.ty)};
    if (i.c.parent_id) f.parent_id = null;
    list.push({c: i.c, fields: f});
  });
  const was = new Map(list.map(({c}) => [c, c.parent_id]));
  saveMany(list);
  list.forEach(({c}) => { if (c.parent_id || was.get(c)) render(c); });
}
document.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (drag.t === 'pan') { pan = {x: drag.ox + dx, y: drag.oy + dy}; setPan(); drawArrows(); }
  else if (drag.t === 'marq') {
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    const m = $('#marquee'); m.hidden = false;
    Object.assign(m.style, {left: Math.min(drag.sx, e.clientX) + 'px', top: Math.min(drag.sy, e.clientY) + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px'});
    const p = toWorld(Math.min(drag.sx, e.clientX), Math.min(drag.sy, e.clientY)), q2 = toWorld(Math.max(drag.sx, e.clientX), Math.max(drag.sy, e.clientY));
    const inBox = pt => pt.x >= p.x && pt.x <= q2.x && pt.y >= p.y && pt.y <= q2.y;
    const ids = [...cards.values()].filter(c => {
      if (c.type === 'arrow') {   // an arrow is picked when any part of its curve passes through the box
        const E = ends(arrowData(c));
        for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t;
          if (inBox({x: u * u * E.a.x + 2 * u * t * E.p.x + t * t * E.b.x, y: u * u * E.a.y + 2 * u * t * E.p.y + t * t * E.b.y})) return true; }
        return false;
      }
      const r = rectOf(c.id);
      return r && r.x < q2.x && r.x + r.w > p.x && r.y < q2.y && r.y + r.h > p.y; }).map(c => c.id);
    setSel([...drag.base, ...ids]);
  } else if (drag.t === 'move') {
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) { drag.moved = true; detachItems(drag); }
    drag.drop = dropTarget(drag, toWorld(e.clientX, e.clientY));
    let mx = dx / zoom, my = dy / zoom;
    if (e.altKey || drag.drop) guides = []; else ({dx: mx, dy: my} = snapMove(drag, mx, my, 6 / zoom));
    drag.tx = mx; drag.ty = my; paintDrop(drag, toWorld(e.clientX, e.clientY));
    if (!drag.raf) drag.raf = requestAnimationFrame(() => animateDrag(drag));
  } else if (drag.t === 'arrow') {
    if (!drag.c) return;
    const p = toWorld(e.clientX, e.clientY), d = arrowData(drag.c);
    document.querySelectorAll('.snap').forEach(k => k.classList.remove('snap'));
    if (drag.k === 'm') {   // drag the curve's midpoint: solve for the control point
      const E = ends(d);
      d.bend = {x: 2 * p.x - (E.a.x + E.b.x) / 2 - E.mid.x, y: 2 * p.y - (E.a.y + E.b.y) / 2 - E.mid.y};
    } else {                // drop on a card to snap, drag off to detach
      const t = cardAt(p, drag.created && drag.k === 'b' ? d.a.card : null);
      d[drag.k] = {card: t ? t.id : null, x: p.x, y: p.y};
      if (t) node(t.id)?.classList.add('snap');
    }
    drag.c.content = JSON.stringify(d); drawArrows();
  } else if (drag.t === 'amove') {   // moving an arrow carries the cards it is attached to
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    const mx = drag.mx = dx / zoom, my = drag.my = dy / zoom, d = {...drag.d};
    for (const k of ['a', 'b']) if (!d[k].card) d[k] = {card: null, x: drag.d[k].x + mx, y: drag.d[k].y + my};
    drag.items.forEach(i => { i.n.style.left = i.x + mx + 'px'; i.n.style.top = i.y + my + 'px'; });
    drag.c.content = JSON.stringify(d); drawArrows();
  } else if (drag.t === 'size') {
    const W = drag.ow + dx / zoom, H = drag.oh + dy / zoom;
    if (drag.tbl) drag.tbl.fit(drag.base, W, H);
    else {
      drag.n.style.width = Math.max(120, W) + 'px';
      if (drag.c.type !== 'column' && (['note', 'image'].includes(drag.c.type) || drag.c.h)) drag.n.style.height = Math.max(60, H) + 'px';
    }
    drawArrows();
  }
});
// Dragging on the board (selecting, moving, panning) must never select page text.
document.addEventListener('selectstart', e => { if (drag) e.preventDefault(); });
document.addEventListener('pointerup', e => {
  document.body.classList.remove('busy');
  if (!drag) return;
  const dr = drag; drag = null; if (dr.moved) dragEndAt = performance.now();
  viewport.classList.remove('panning'); $('#marquee').hidden = true;
  document.querySelectorAll('.snap').forEach(k => k.classList.remove('snap'));
  if (dr.t === 'move') {
    guides = [];
    if (dr.moved) { commitMove(dr); dr.ended = true; if (!dr.raf) settle(dr); }
    else if (dr.was) startEdit(node(dr.c.id), e);          // second click on a selected card
    else if (!dr.shift && sel.size > 1) setSel([dr.c.id]);
    drawArrows();
  } else if (dr.t === 'arrow') {
    if (!dr.c) dr.ended = true; else finishArrow(dr);
  } else if (dr.t === 'amove') {
    if (!dr.moved) return;
    const after = dr.c.content; dr.c.content = dr.before;
    saveMany([...dr.items.map(i => ({c: i.c, fields: {x: Math.round(i.x + dr.mx), y: Math.round(i.y + dr.my)}})), {c: dr.c, fields: {content: after}}]);
    drawArrows();
  } else if (dr.t === 'size') {
    const f = {w: dr.n.offsetWidth, h: dr.c.type !== 'column' && dr.n.style.height ? dr.n.offsetHeight : null};
    if (dr.tbl) f.content = JSON.stringify(dr.tbl.data());
    saveMany([{c: dr.c, fields: f}]);
  }
});
document.addEventListener('dblclick', e => {
  const hit = e.target.closest('.hit,.alabel');
  if (hit) { selectArrow(+hit.dataset.id); bar.querySelector('input')?.focus(); return; }
  if (e.target.closest('.handle.mid') && selArrow) {
    const c = cards.get(selArrow), d = arrowData(c); d.bend = {x: 0, y: 0}; save(c, {content: JSON.stringify(d)}); drawArrows();
  }
});

// ---- Keyboard ----
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!drawing) saveProject(); return; }
  if (drawing) { drawKey(e); return; }
  if (xp) { if (e.key === 'Escape') closeExport(); return; }
  const typing = isTyping(e), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.key === 'Escape') { fm.hidden = true; if (!dash.hidden) { closeDash(); return; } if (typing) document.activeElement.blur(); clearSel(); setArrowMode(false); return; }
  if (mod && !e.shiftKey && !e.altKey && k.length === 1 && 'biu'.includes(k) && fmtCards().length && !e.target.closest?.('.rt')) { e.preventDefault(); toggleFmt(k); return; }
  if (typing || !dash.hidden) return;
  if (!mod && !e.altKey && QUICK_KEYS[k] && !(k === 'a' || k === 'd')) { e.preventDefault(); quick(QUICK_KEYS[k]); return; }
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (mod && k === 'y') { e.preventDefault(); redo(); }
  else if (mod && k === 'a') { e.preventDefault(); setSel([...cards.values()].map(c => c.id)); }
  else if (mod && k === 'd') { e.preventDefault(); duplicate([...sel]); }
  else if (!mod && (e.key === 'Delete' || e.key === 'Backspace')) {
    if (selArrow) deleteCards([selArrow]); else if (sel.size) deleteCards([...sel]);
  } else if (!mod && !e.altKey && k === 'a') { clearSel(); setArrowMode(!arrowMode); }
  else if (!mod && !e.altKey && k === 'd') { e.preventDefault(); openDraw(); }
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); spaceDown = true; document.body.classList.add('space'); }
  else if (e.key.startsWith('Arrow') && [...sel].some(id => placeable(cards.get(id)))) {
    e.preventDefault();
    const s = e.shiftKey ? 10 : 1, [dx, dy] = {ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s]}[e.key];
    const list = [...sel].map(id => cards.get(id)).filter(c => placeable(c) && !inColumn(c));
    saveMany(list.map(c => ({c, fields: {x: c.x + dx, y: c.y + dy}})), 'nudge' + [...sel]); list.forEach(moveNode); drawArrows();
  }
});
document.addEventListener('keyup', e => { if (e.key === ' ') { spaceDown = false; document.body.classList.remove('space'); } });

// ---- Image viewer: double-click an image to see it large ----
const lb = $('#lightbox');
function openLightbox(src) { lb.querySelector('img').src = src; lb.hidden = false; }
lb.addEventListener('click', () => { lb.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) { lb.hidden = true; e.stopImmediatePropagation(); } }, true);

// ---- Quick-access shortcuts (bottom-right button and keys) ----
const QUICK = [['note', 'Note', 'N'], ['label', 'Label', 'L'], ['heading', 'Heading', 'H'], ['todo', 'To-do', 'T'], ['comment', 'Comment', 'M'], ['table', 'Table', 'G'],
  ['column', 'Column', 'C'], ['arrow', 'Draw arrow', 'A'], ['draw', 'Draw', 'D'], ['fit', 'Fit all cards', 'F']];
const QUICK_KEYS = Object.fromEntries(QUICK.map(([id, , k]) => [k.toLowerCase(), id]));
function quick(id) {
  const w = toWorld(innerWidth / 2, innerHeight / 2), j = cards.size % 6 * 24;
  if (id === 'label') { clearSel(); setLabelMode(!labelMode); }
  else if (id === 'arrow') { clearSel(); setArrowMode(!arrowMode); }
  else if (id === 'draw') openDraw();
  else if (id === 'fit') { fitView(true); drawArrows(); }
  else add(id, w.x - 110 + j, w.y - 80 + j);
}
const qk = $('#qk'), qkp = $('#qkpanel');
$('#qkbtn').innerHTML = icon('bolt');
qkp.replaceChildren(el('h4', {textContent: 'Quick add'}),
  ...QUICK.map(([id, name, key]) => el('button', {onclick: () => { quick(id); qkp.hidden = true; $('#qkbtn').classList.remove('on'); }}, el('span', {innerHTML: icon(id === 'fit' ? 'fit' : id === 'arrow' ? 'arrow' : id)}), name, el('kbd', {textContent: key}))),
  el('h4', {textContent: 'General'}),
  ...[['Undo / redo', 'Ctrl Z / Y'], ['Duplicate', 'Ctrl D'], ['Select all', 'Ctrl A'], ['Delete', 'Del'], ['Pan', 'Space + drag'], ['Nudge', 'Arrow keys'], ['Deselect', 'Esc']]
    .map(([a, b]) => el('div', {class: 'row'}, a, el('kbd', {textContent: b}))));
$('#qkbtn').onclick = () => { qkp.hidden = !qkp.hidden; $('#qkbtn').classList.toggle('on', !qkp.hidden); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#qk')) { qkp.hidden = true; $('#qkbtn').classList.remove('on'); } }, true);
viewport.addEventListener('wheel', onWheel, {passive: false});
function onWheel(e) {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) zoomTo(zoom * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);   // Ctrl/Cmd + scroll (or pinch) zooms at the pointer
  else { pan.x -= e.deltaX; pan.y -= e.deltaY; setPan(); drawArrows(); }
}

// ---- Adding cards ----
const DEFAULTS = {note: '', heading: '', todo: '{"title":"","items":[{"t":"","d":false}]}', link: '{"url":"","title":""}', image: '', board: 'New board', comment: '',
  column: 'New column', table: '{"r":[["","",""],["","",""],["","",""],["","",""]]}', color: '{"hex":"#e8467c"}', document: '{"title":"","text":""}',
  audio: '{"url":""}', video: '{"url":""}', file: '{"url":"","name":"","size":0}', map: '{"q":""}'};
const SIZES = {heading: [320], image: [260], column: [280], table: [340], color: [170], document: [280, 320], audio: [300], video: [340, 230], map: [340, 260], sketch: [340, 240], link: [320], board: [170]};
async function add(type, x, y, content, size, into) {   // `into`: a column card to drop the new card into
  if (!boardId) return;
  const [w = 220, h = null] = size || SIZES[type] || [];
  const body = {board_id: boardId, type, x: Math.round(x), y: Math.round(y), z: type === 'column' ? 0 : zTop++, w, h,
    color: type === 'comment' ? 'blue' : '', content: content ?? DEFAULTS[type]};
  if (into && type !== 'column' && type !== 'sketch') {
    body.parent_id = into.id; body.x = 0; body.y = Math.max(0, ...[...cards.values()].filter(k => k.parent_id === into.id).map(k => k.y + 1));
  }
  const c = await q(() => api('/api/cards', 'POST', body));
  cards.set(c.id, c); render(c); node(c.id)?.classList.add('pop');
  if (type !== 'board') pushHist([{op: 'create', card: {...c}}]);
  setSel([c.id]); if (content == null || type === 'link' && !J(c).url) startEdit(node(c.id));
  return c;
}
document.querySelectorAll('[data-add]').forEach(b => {
  b.onclick = () => {
    const jitter = cards.size % 6 * 24, w = toWorld(innerWidth / 2, innerHeight / 2);
    add(b.dataset.add, w.x - 110 + jitter, w.y - 80 + jitter);
  };
  b.draggable = true;
  b.addEventListener('dragstart', e => { e.dataTransfer.setData('application/x-nc-add', b.dataset.add); e.dataTransfer.effectAllowed = 'copy'; });
});
viewport.addEventListener('dblclick', e => { if (e.target === viewport || e.target === world) { const w = toWorld(e.clientX, e.clientY); add('note', w.x - 110, w.y - 20); } });
addEventListener('hashchange', () => { boardId = parseHash(); pan = {x: 260, y: 90}; zoom = 1; boardId ? load() : showEmpty(); });

// ---- Projects: open tabs + the all-projects dashboard ----
const dash = $('#dash'), grid = $('#projgrid');
const goBoard = id => { if (parseHash() === id) { boardId = id; load(); } else location.hash = id; };
const keepTabs = () => {
  localStorage.setItem('tabs', JSON.stringify(tabs)); localStorage.setItem('lastIn', JSON.stringify(lastIn));
  boardId ? localStorage.setItem('last', boardId) : localStorage.removeItem('last');
};
async function refreshProjects() {
  projects = await api('/api/projects');
  tabs = tabs.filter(id => projects.some(p => p.id === id)); keepTabs(); paintTabs(); if (!dash.hidden) paintDash();
}
function leave(id) {   // a project went away (closed tab or deleted): move to a neighbour, or show the empty state
  const i = tabs.indexOf(id); if (i >= 0) tabs.splice(i, 1);
  if (id !== rootId) { keepTabs(); paintTabs(); return; }
  const nx = tabs[i] ?? tabs[i - 1];
  if (nx) { keepTabs(); goBoard(lastIn[nx] || nx); } else { boardId = null; keepTabs(); location.hash = ''; showEmpty(); }
}
function showEmpty() {
  closeDraw();
  world.innerHTML = LAYERS; cards.clear(); sel = new Set(); selArrow = null; bar.hidden = true; rootId = null; path = [];
  $('#crumbs').replaceChildren(); document.title = 'Notecanvas'; paintSel(); paintTabs(); openDash();
}
function openProject(id) { if (!tabs.includes(id)) tabs.push(id); closeDash(); goBoard(lastIn[id] || id); }
async function newProject() {
  const p = await api('/api/projects', 'POST', {title: 'Untitled project'});
  tabs.push(p.id); renaming = p.id; await refreshProjects(); closeDash(); goBoard(p.id);
}
async function renameProject(id, title) {
  const r = await api('/api/boards/' + id, 'PATCH', {title});
  if (path[0]?.id === id) { path[0].title = r.title; paintCrumbs(); document.title = path[path.length - 1].title + ' · Notecanvas'; }
  refreshProjects();
}
async function deleteProject(id) {
  const p = projects.find(x => x.id === id);
  if (!confirm(`Delete "${p?.title}" and everything inside it? This cannot be undone.`)) return;
  await api('/api/boards/' + id, 'DELETE'); delete lastIn[id]; dirty.delete(id);
  if (id === rootId) leave(id); else { tabs = tabs.filter(t => t !== id); keepTabs(); }
  refreshProjects();
}
let renaming = null, repainting = false;   // renaming: id of the tab whose title is being edited
function closeTab(id) {
  if (dirty.has(id) && !confirm(`"${projTitle(id)}" has changes you haven't saved to a file.\n\nPress Cancel and use Ctrl+S to save it first, or OK to close it anyway. (It stays in All projects.)`)) return;
  leave(id);
}
addEventListener('beforeunload', e => { if (dirty.size) { e.preventDefault(); e.returnValue = ''; } });
function paintTabs() {
  if (renaming && document.activeElement?.matches?.('#tabs input')) return;   // don't wipe a title being typed
  repainting = true;
  $('#tabs').replaceChildren(...tabs.map(id => {
    const title = el('span', {textContent: projTitle(id)});
    const finish = (inp, ok) => {
      if (repainting || renaming !== id) return; renaming = null;
      const v = inp.value.trim();
      if (ok && v && v !== projTitle(id)) renameProject(id, v); else paintTabs();
    };
    const tab = el('div', {class: 'tab' + (id === rootId ? ' on' : ''), title: 'Click to open · double-click to rename · middle-click to close', onclick: e => {
      if (e.detail >= 2) { renaming = id; if (id !== rootId) openProject(id); else paintTabs(); }
      else if (id !== rootId && !renaming) openProject(id);
    },
      onmousedown: e => { if (e.button === 1) e.preventDefault(); },   // no autoscroll cursor on middle-click
      onauxclick: e => { if (e.button === 1) { e.preventDefault(); closeTab(id); } }},
      el('span', {innerHTML: icon('board', 'sm'), style: 'display:grid'}), title,
      el('button', {innerHTML: icon('x', 'sm'), title: 'Close tab', onclick: e => { e.stopPropagation(); closeTab(id); }}));
    if (renaming === id) {
      const inp = el('input', {value: projTitle(id), onblur: () => finish(inp, true),
        onkeydown: k => { k.stopPropagation(); if (k.key === 'Enter') inp.blur(); else if (k.key === 'Escape') { inp.value = projTitle(id); finish(inp, false); } },
        onclick: e => e.stopPropagation(), ondblclick: e => e.stopPropagation()});
      title.replaceWith(inp); setTimeout(() => { inp.focus(); inp.select(); });
    }
    return tab;
  }), el('button', {class: 'newtab', innerHTML: icon('plus', 'sm'), title: 'New project', onclick: newProject}));
  repainting = false;
}
const projTitle = id => projects.find(p => p.id === id)?.title || 'Project';
function paintDash() {
  grid.replaceChildren(...(projects.length ? projects.map(p => el('div', {class: 'pt' + (p.id === rootId ? ' on' : ''), onclick: e => { if (!e.target.closest('input,button')) openProject(p.id); }},
    el('div', {class: 'pv', innerHTML: icon('board')}),
    el('input', {value: p.title, title: 'Rename', onchange: e => e.target.value.trim() ? renameProject(p.id, e.target.value) : (e.target.value = p.title),
      onkeydown: e => { if (e.key === 'Enter') e.target.blur(); e.stopPropagation(); }}),
    el('div', {class: 'meta'}, el('span', {textContent: `${p.n} card${p.n === 1 ? '' : 's'}${tabs.includes(p.id) ? ' · open' : ''}`}),
      el('button', {class: 'dl', innerHTML: icon('download', 'sm'), title: 'Save project to a file', onclick: () => saveProject(p.id)}),
      el('button', {innerHTML: icon('trash', 'sm'), title: 'Delete project', onclick: () => deleteProject(p.id)}))))
    : [el('div', {class: 'empty', textContent: 'No projects yet. Create one to get started.'})]));
}
async function openDash() { dash.hidden = false; paintDash(); await refreshProjects(); }
function closeDash() { dash.hidden = true; }
$('#projbtn').onclick = openDash; $('#closedash').onclick = closeDash; $('#newproj').innerHTML = icon('plus', 'sm') + 'New project'; $('#newproj').onclick = newProject;
$('#importproj').innerHTML = icon('upload', 'sm') + 'Open file'; $('#importproj').onclick = () => $('#projfile').click();
dash.addEventListener('pointerdown', e => { if (e.target === dash) closeDash(); });

// ---- Text formatting ----
const FONTS = [['Default', ''], ['Sans', 'Arial, Helvetica, sans-serif'], ['Serif', 'Georgia, "Times New Roman", serif'], ['Mono', 'Consolas, "Courier New", monospace'],
  ['Rounded', '"Trebuchet MS", Verdana, sans-serif'], ['Handwriting', '"Segoe Print", "Comic Sans MS", cursive'], ['Display', 'Impact, "Arial Black", sans-serif']];
const TEXTY = ['note', 'heading', 'label', 'todo', 'link', 'comment', 'document', 'table', 'column', 'board'];
$('#ffont').replaceChildren(...FONTS.map(([n, v]) => el('option', {value: v, textContent: n, style: v ? 'font-family:' + v : ''})));
const st = c => { try { return JSON.parse(c.style) || {}; } catch { return {}; } };
function applyStyle(n, c) {
  const s = st(c), S = n.style;
  S.fontFamily = s.f || ''; S.color = s.c || ''; S.fontStyle = s.i ? 'italic' : ''; S.textDecoration = s.u ? 'underline' : ''; S.textAlign = s.a || '';
  s.d ? n.setAttribute('dir', s.d) : n.removeAttribute('dir'); s.a ? n.dataset.a = s.a : delete n.dataset.a;   // no explicit direction: text follows its own script (CSS unicode-bidi: plaintext)
  s.s ? S.setProperty('--fs', s.s + 'px') : S.removeProperty('--fs');
  s.b === undefined ? S.removeProperty('--fw') : S.setProperty('--fw', s.b ? 700 : 400);
}
const fmtCards = () => [...sel].map(id => cards.get(id)).filter(c => c && TEXTY.includes(c.type) && node(c.id));
const isOn = (c, k) => k === 'b' ? (st(c).b ?? c.type === 'heading') : !!st(c)[k];
const hex = rgb => '#' + (rgb.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join('');
function paintFmt() {
  const list = fmtCards(), fb = $('#fmtbar'); fb.hidden = !list.length; if (fb.hidden) return;
  const c = list[0], s = st(c), cs = getComputedStyle(node(c.id));
  $('#ffont').value = FONTS.some(f => f[1] === (s.f || '')) ? s.f || '' : '';
  fb.querySelector('[data-fmt=reset]').title = list.every(c => c.type === 'label') ? 'Discard label' : 'Clear formatting';
  if (document.activeElement !== $('#fsize')) $('#fsize').value = s.s || Math.round(parseFloat(cs.fontSize));
  if (document.activeElement !== $('#fcolor')) $('#fcolor').value = s.c || hex(cs.color);
  fb.querySelectorAll('[data-fmt]').forEach(b => { const k = b.dataset.fmt; b.classList.toggle('on', k.startsWith('a:') ? (s.a || 'left') === k.slice(2) : k.startsWith('d:') ? s.d === k.slice(2) : k.length === 1 && isOn(c, k)); });
  const ed = inlineEd(), tc = titleCard();
  if (tc) { if (document.activeElement !== $('#fsize')) $('#fsize').value = Math.round(parseFloat(getComputedStyle(node(tc.id).querySelector('.ctitle')).fontSize)); }
  else if (ed && rtRange) {   // show the formatting at the caret / selection instead of the card's
    const a = rtRange.startContainer, e = a.nodeType === 1 ? a : a.parentElement, ce = e && getComputedStyle(e);
    if (ce) {
      if (document.activeElement !== $('#fsize')) $('#fsize').value = Math.round(parseFloat(ce.fontSize));
      if (document.activeElement !== $('#fcolor')) $('#fcolor').value = hex(ce.color);
      if (document.activeElement !== $('#ffont')) $('#ffont').value = FONTS.some(f => f[1] === ce.fontFamily) ? ce.fontFamily : '';
      const on = {b: +ce.fontWeight >= 600, i: ce.fontStyle === 'italic', u: ce.textDecorationLine.includes('underline') || !!e.closest('u'),
        left: ['left', 'start'].includes(ce.textAlign), center: ce.textAlign === 'center', right: ce.textAlign === 'right'};
      fb.querySelectorAll('[data-fmt]').forEach(b => { const k = b.dataset.fmt;
        if (k.length === 1) b.classList.toggle('on', on[k]); else if (k.startsWith('a:')) b.classList.toggle('on', on[k.slice(2)]);
        else if (k === 'ul' || k === 'ol') b.classList.toggle('on', !!e.closest(k)); });
    }
  } else fb.querySelectorAll('[data-fmt=ul],[data-fmt=ol]').forEach(b => b.classList.remove('on'));
}
function fmt(change) {   // change(style, card) -> new style object, or null to clear
  const list = fmtCards(); if (!list.length) return;
  saveMany(list.map(c => { const s = change(st(c), c); return {c, fields: {style: s ? JSON.stringify(s) : ''}}; }), 'fmt' + [...sel]);
  list.forEach(c => applyStyle(node(c.id), c)); paintFmt(); drawArrows();
}
const toggleFmt = k => {
  if (inline(() => document.execCommand({b: 'bold', i: 'italic', u: 'underline'}[k]))) return;
  const l = fmtCards(); if (l.length) { const on = !isOn(l[0], k); fmt(s => ({...s, [k]: on})); }
};
// With the caret or a selection inside a rich text card, formatting applies to just that part of the text.
const inlineEd = () => { const n = rtEd?.closest('.card.editing'); return rtEd?.isConnected && n && sel.size === 1 && sel.has(+n.id.slice(1)) ? rtEd : null; };
function inline(fn) {
  const ed = inlineEd(); if (!ed) return false;
  if (document.activeElement !== ed) { ed.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(rtRange); }
  document.execCommand('styleWithCSS', false, true); fn(ed); fixFonts(ed); paintFmt(); drawArrows(); return true;
}
const isBlock = n => /^(DIV|P|LI|UL|OL)$/.test(n.nodeName);
function selectLine(ed) {   // with only a caret, size changes apply to the whole line it is on
  if (!rtRange?.collapsed) return;
  let n = rtRange.startContainer; while (n !== ed && n.parentNode !== ed && !isBlock(n)) n = n.parentNode;
  const r = document.createRange();
  if (n === ed) r.selectNodeContents(ed);
  else if (isBlock(n)) r.selectNodeContents(n);
  else { let a = n, b = n; while (a.previousSibling && !isBlock(a.previousSibling)) a = a.previousSibling; while (b.nextSibling && !isBlock(b.nextSibling)) b = b.nextSibling; r.setStartBefore(a); r.setEndAfter(b); }
  if (!r.collapsed) rtRange = r;
}
function setSize(px) {
  pendingPx = px;
  const ed = inlineEd(); if (ed) selectLine(ed);
  inline(ed => { document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, '7'); fixFonts(ed); ed.dispatchEvent(new Event('input')); });
}
let lastField = null;   // the field (card text or card title) that last had focus
document.addEventListener('focusin', e => { const t = e.target.closest?.('.ctitle,.rt'); if (t) lastField = t; });
const titleCard = () => {
  const n = lastField?.classList.contains('ctitle') && lastField.isConnected && lastField.closest('.card.editing'); if (!n || sel.size !== 1 || !sel.has(+n.id.slice(1))) return null;
  const c = cards.get(+n.id.slice(1)); return c && st(c).t !== undefined ? c : null;
};
function setTitleSize(c, px) { save(c, {style: JSON.stringify({...st(c), ts: px})}); const t = node(c.id)?.querySelector('.ctitle'); if (t) t.style.fontSize = px + 'px'; drawArrows(); }
const LISTS = [['•  Bullets', 'ul', 'disc'], ['◦  Circles', 'ul', 'circle'], ['▪  Squares', 'ul', 'square'], ['–  Dashes', 'ul', '"– "'],
  ['1.  Numbers', 'ol', 'decimal'], ['a.  Letters', 'ol', 'lower-alpha'], ['A.  Capitals', 'ol', 'upper-alpha'], ['i.  Roman', 'ol', 'lower-roman']];
$('#flist').replaceChildren(el('option', {value: '', textContent: 'List…'}), ...LISTS.map(([n], i) => el('option', {value: i, textContent: n})));
function editorForList() {   // a selected rich card that isn't being edited yet starts editing with all its text selected
  if (inlineEd()) return true;
  const n = fmtCards().map(c => node(c.id)).find(n => n.querySelector('.rt')); if (!n) return false;
  setSel([+n.id.slice(1)]); startEdit(n);
  const ed = n.querySelector('.rt'), r = document.createRange(); r.selectNodeContents(ed); rtEd = ed; rtRange = r;
  return !!inlineEd();
}
const listCmd = kind => editorForList() && inline(() => document.execCommand(kind === 'ul' ? 'insertUnorderedList' : 'insertOrderedList'));
function listStyle(i) {
  const [, kind, css] = LISTS[i];
  if (!editorForList()) return;
  const findList = () => { const a = getSelection().anchorNode; return (a?.nodeType === 1 ? a : a?.parentElement)?.closest('ul,ol'); };
  inline(ed => {
    if (findList()?.tagName.toLowerCase() !== kind) document.execCommand(kind === 'ul' ? 'insertUnorderedList' : 'insertOrderedList');
    const l = findList(); if (l && ed.contains(l)) { l.style.listStyleType = css; ed.dispatchEvent(new Event('input')); }
  });
}
$('#fmtbar').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
$('#fmtbar').addEventListener('click', e => {
  const k = e.target.closest('[data-fmt]')?.dataset.fmt; if (!k) return;
  if (k === 'reset') { const l = fmtCards(); if (l.length && l.every(c => c.type === 'label')) deleteCards(l.map(c => c.id)); else fmt(s => s.t !== undefined ? {t: s.t, ...(s.ts ? {ts: s.ts} : {})} : null); }
  else if (k === 'ul' || k === 'ol') listCmd(k);
  else if (k.startsWith('a:')) { const j = {left: 'justifyLeft', center: 'justifyCenter', right: 'justifyRight'}[k.slice(2)]; if (!inline(() => document.execCommand(j))) fmt(s => ({...s, a: k.slice(2)})); }
  else if (k.startsWith('d:')) fmt(s => { const {d, ...r} = s; return s.d === k.slice(2) ? r : {...r, d: k.slice(2)}; });   // click again to go back to automatic
  else toggleFmt(k);
});
$('#flist').onchange = e => { if (e.target.value !== '') listStyle(+e.target.value); e.target.value = ''; };
$('#ffont').onchange = e => { if (!inline(() => document.execCommand('fontName', false, e.target.value || 'inherit'))) fmt(s => ({...s, f: e.target.value})); };
$('#fsize').oninput = e => { const v = +e.target.value; if (v >= 8 && v <= 160 && !inlineEd() && !titleCard()) fmt(s => ({...s, s: v})); };
$('#fsize').onchange = e => {
  const v = +e.target.value; if (!(v >= 8 && v <= 160)) return;
  const t = titleCard(); if (t) setTitleSize(t, v); else if (inlineEd()) setSize(v);
};
$('#fsize').onkeydown = e => { if (e.key === 'Enter') e.target.dispatchEvent(new Event('change')); };
$('#fcolor').oninput = e => { if (!inlineEd()) fmt(s => ({...s, c: e.target.value})); };
$('#fcolor').onchange = e => { if (inlineEd()) inline(() => document.execCommand('foreColor', false, e.target.value)); };
document.addEventListener('selectionchange', () => {
  const s = getSelection(), a = s.anchorNode, ed = (a?.nodeType === 1 ? a : a?.parentElement)?.closest?.('.rt');
  if (ed && s.rangeCount) { rtEd = ed; rtRange = s.getRangeAt(0).cloneRange(); if (!$('#fmtbar').hidden) paintFmt(); }
});

// ---- "More" card picker ----
const more = $('#more');
$('#moretool').onclick = e => { more.style.top = Math.min(innerHeight - 210, e.currentTarget.getBoundingClientRect().top - 10) + 'px'; more.hidden = !more.hidden; };
more.addEventListener('click', e => { if (e.target.closest('[data-add]')) more.hidden = true; });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#more,#moretool')) more.hidden = true; }, true);

// ---- Drawing tool: freehand pen on a see-through layer; saved as a movable "sketch" card ----
const dl = $('#drawlayer'), dsvg = $('#drawsvg'), dg = $('#drawg'), dbar = $('#drawbar'), dw = $('#dwidths');
const PEN = [2, 4, 7, 12], PALETTE = ['', '#e0463d', '#3b6fd8', '#2e9d57', '#e9922b'];
let penColor = '', penSize = 1;
const r1 = v => Math.round(v * 10) / 10;
const squiggle = (w, col = 'currentColor') => `<svg viewBox="0 0 32 20" width="32" height="20"><path d="M3 15c4-12 7-12 9-4s5 6 8-2 5-3 9 0" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/></svg>`;
function paintDrawView() { dg.setAttribute('transform', `translate(${pan.x} ${pan.y}) scale(${zoom})`); }
function rebuildDraw() { dg.replaceChildren(); drawing.strokes.forEach(s => drawStroke(dg, s)); paintDrawBar(); }
function paintDrawBar() {
  const D = drawing; if (!D) return;
  dbar.querySelectorAll('[data-dt]').forEach(b => b.classList.toggle('on', b.dataset.dt === D.tool));
  $('#dundo').disabled = !D.u.length; $('#dredo').disabled = !D.r.length;
  $('#dwidth').innerHTML = squiggle(PEN[penSize] * .8, penColor || 'currentColor');
  $('#dcolors').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', PALETTE[i] === penColor));
  dl.style.cursor = D.tool === 'eraser' ? 'cell' : 'crosshair';
}
function openDraw(card) {
  if (drawing || !boardId) return;
  clearSel(); setArrowMode(false);
  drawing = {card: card || null, strokes: [], u: [], r: [], tool: 'pen', cur: null, erasing: null, pan: null};
  if (card) {   // bring the card's strokes back to board coordinates, accounting for any resize
    const d = {w: card.w, h: card.h || 220, strokes: [], ...J(card)}, H = card.h || d.h;
    const s = Math.min(card.w / d.w, H / d.h), ox = (card.w - d.w * s) / 2 + card.x, oy = (H - d.h * s) / 2 + card.y;
    drawing.strokes = d.strokes.map(k => ({c: k.c, w: k.w, p: k.p.map(p => [r1(p[0] * s + ox), r1(p[1] * s + oy), r1((p[2] ?? k.w) * s)])}));
    if (node(card.id)) node(card.id).style.visibility = 'hidden';
  }
  dl.hidden = dbar.hidden = false; document.body.classList.add('drawing'); $('#drawtool').classList.add('on');
  paintDrawView(); rebuildDraw();
}
function closeDraw() {
  if (!drawing) return;
  if (drawing.card && node(drawing.card.id)) node(drawing.card.id).style.visibility = '';
  drawing = null; dl.hidden = dbar.hidden = dw.hidden = true; dg.replaceChildren();
  document.body.classList.remove('drawing'); $('#drawtool').classList.remove('on');
}
async function saveDraw() {
  const D = drawing; if (!D) return;
  const strokes = D.strokes, changed = D.u.length > 0;
  closeDraw();
  if (D.card && !changed) return;
  if (!strokes.length) { if (D.card) deleteCards([D.card.id]); return; }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) for (const p of s.p) {
    const h = (p[2] ?? s.w) / 2 + 4;
    x0 = Math.min(x0, p[0] - h); y0 = Math.min(y0, p[1] - h); x1 = Math.max(x1, p[0] + h); y1 = Math.max(y1, p[1] + h);
  }
  const x = Math.floor(x0), y = Math.floor(y0), w = Math.ceil(x1) - x, h = Math.ceil(y1) - y;
  const content = JSON.stringify({w, h, strokes: strokes.map(s => ({c: s.c, w: s.w, p: s.p.map(p => [r1(p[0] - x), r1(p[1] - y), r1(p[2] ?? s.w)])}))});
  if (D.card) { saveMany([{c: D.card, fields: {x, y, w, h, content}}]); render(D.card); clearSel(); }
  else { await add('sketch', x, y, content, [w, h]); clearSel(); }
}
function discardDraw() { closeDraw(); }
function drawUndo() { const D = drawing; if (D?.u.length) { D.r.push(D.strokes); D.strokes = D.u.pop(); rebuildDraw(); } }
function drawRedo() { const D = drawing; if (D?.r.length) { D.u.push(D.strokes); D.strokes = D.r.pop(); rebuildDraw(); } }
const checkpoint = () => { drawing.u.push(drawing.strokes.slice()); drawing.r.length = 0; };
function eraseAt(e) {
  const D = drawing, p = toWorld(e.clientX, e.clientY), rad = 10 / zoom;
  const keep = D.strokes.filter(s => !s.p.some(q => Math.hypot(q[0] - p.x, q[1] - p.y) < rad + (q[2] ?? s.w) / 2));
  if (keep.length === D.strokes.length) return;
  if (!D.erasing) { checkpoint(); D.erasing = true; }
  D.strokes = keep; rebuildDraw();
}
// Thickness follows pen speed a little: slower = thicker, faster = thinner
const speedFactor = v => 1.1 - 0.4 * Math.min(v / 2, 1);
dsvg.addEventListener('pointerdown', e => {
  const D = drawing; if (!D) return;
  dw.hidden = true;
  if (e.button === 1 || (spaceDown && e.button === 0)) { D.pan = {sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y}; dsvg.setPointerCapture(e.pointerId); e.preventDefault(); return; }
  if (e.button !== 0) return;
  dsvg.setPointerCapture(e.pointerId); e.preventDefault();
  if (D.tool === 'eraser') { D.erasing = false; eraseAt(e); D.down = true; return; }
  const p = toWorld(e.clientX, e.clientY), base = PEN[penSize];
  D.cur = {c: penColor, w: base, p: [[r1(p.x), r1(p.y), r1(base * .95)]]};
  D.g = drawStroke(dg, D.cur); D.last = {x: e.clientX, y: e.clientY, t: e.timeStamp}; D.v = 0;
});
dsvg.addEventListener('pointermove', e => {
  const D = drawing; if (!D) return;
  if (D.pan) { pan = {x: D.pan.ox + e.clientX - D.pan.sx, y: D.pan.oy + e.clientY - D.pan.sy}; setPan(); drawArrows(); return; }
  if (D.tool === 'eraser') { if (D.down) eraseAt(e); return; }
  if (!D.cur) return;
  for (const ev of (e.getCoalescedEvents?.() || [e])) {
    const dist = Math.hypot(ev.clientX - D.last.x, ev.clientY - D.last.y);
    if (dist < 1.5) continue;
    const v = dist / Math.max(ev.timeStamp - D.last.t, 1);
    D.v = D.v * .7 + v * .3; D.last = {x: ev.clientX, y: ev.clientY, t: ev.timeStamp};
    const prev = D.cur.p[D.cur.p.length - 1][2], wNow = prev + (PEN[penSize] * speedFactor(D.v) - prev) * .25, q = toWorld(ev.clientX, ev.clientY);
    D.cur.p.push([r1(q.x), r1(q.y), r1(wNow)]);
  }
  D.g.remove(); D.g = drawStroke(dg, D.cur);
});
const endDrawGesture = () => {
  const D = drawing; if (!D) return;
  if (D.pan) { D.pan = null; return; }
  D.down = false; D.erasing = null;
  if (D.cur) { checkpoint(); D.strokes.push(D.cur); D.cur = null; D.g = null; paintDrawBar(); }
};
dsvg.addEventListener('pointerup', endDrawGesture); dsvg.addEventListener('pointercancel', endDrawGesture);
dl.addEventListener('wheel', onWheel, {passive: false});
$('#drawtool').onclick = () => drawing ? saveDraw() : openDraw();
$('#dsave').onclick = saveDraw; $('#dcancel').onclick = discardDraw; $('#dundo').onclick = drawUndo; $('#dredo').onclick = drawRedo;
dbar.querySelectorAll('[data-dt]').forEach(b => { b.innerHTML = icon(b.dataset.dt === 'pen' ? 'pencil' : 'eraser'); b.onclick = () => { drawing.tool = b.dataset.dt; paintDrawBar(); }; });
$('#dundo').innerHTML = icon('undo'); $('#dredo').innerHTML = icon('redo');
$('#dcolors').replaceChildren(...PALETTE.map(col => el('button', {class: 'sc', style: `background:${col || 'var(--ink)'}`, title: 'Pen color',
  onclick: () => { penColor = col; if (drawing) { drawing.tool = 'pen'; paintDrawBar(); } }})));
$('#dcolor').oninput = e => { penColor = e.target.value; if (drawing) { drawing.tool = 'pen'; paintDrawBar(); } };
dw.replaceChildren(...PEN.map((w, i) => el('button', {innerHTML: squiggle(w * .8), title: ['Fine', 'Medium', 'Bold', 'Brush'][i], onclick: () => { penSize = i; dw.hidden = true; if (drawing) { drawing.tool = 'pen'; paintDrawBar(); } }})));
$('#dwidth').onclick = () => { dw.hidden = !dw.hidden; };
function drawKey(e) {
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.key === 'Escape') discardDraw();
  else if (mod && k === 'enter') saveDraw();
  else if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? drawRedo() : drawUndo(); }
  else if (mod && k === 'y') { e.preventDefault(); drawRedo(); }
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); spaceDown = true; document.body.classList.add('space'); }
  else if (!mod && k === 'p') { drawing.tool = 'pen'; paintDrawBar(); }
  else if (!mod && k === 'e') { drawing.tool = 'eraser'; paintDrawBar(); }
}

// ---- Save / open project files ----
const isProjectFile = f => /\.(nova|json|notecanvas)$/i.test(f.name) || f.type === 'application/json';
const safeName = s => (s || 'project').replace(/[\\/:*?"<>|]+/g, '').trim() || 'project';
function download(blob, name) {
  const a = el('a', {href: URL.createObjectURL(blob), download: name});
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function saveProject(id = rootId) {
  if (!id) return;
  Object.keys(timers).forEach(flush); await chain;   // make sure pending edits reach the database first
  dirty.delete(id);
  const r = await fetch(`/api/projects/${id}/export`);
  if (!r.ok) { dirty.add(id); alert('Could not save the project.'); return; }
  const d = await r.json();
  download(new Blob([JSON.stringify(d)], {type: 'application/json'}), safeName(d.title) + '.nova');
  toast(`Saved ${safeName(d.title)}.nova`);
}
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = el('div', {class: 'toast', textContent: msg}); document.body.append(t); setTimeout(() => t.remove(), 2400);
}
async function importProject(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { alert(`"${file.name}" is not a valid project file.`); return; }
  const r = await fetch('/api/projects/import', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(d)});
  const p = await r.json().catch(() => ({}));
  if (!r.ok) { alert(`"${file.name}": ${p.error || 'import failed'}`); return; }
  tabs.push(p.id); await refreshProjects(); closeDash(); goBoard(p.id);
}
const importFiles = files => files.reduce((pr, f) => pr.then(() => importProject(f)), Promise.resolve());
$('#projfile').onchange = e => { importFiles([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', e => {
  const files = [...(e.dataTransfer?.files || [])].filter(isProjectFile);
  if (files.length) { e.preventDefault(); importFiles(files); } else if (e.dataTransfer?.files.length) e.preventDefault();
});
const fm = $('#filemenu');
$('#filebtn').onclick = () => { fm.hidden = !fm.hidden; };
document.addEventListener('pointerdown', e => { if (!fm.hidden && !e.target.closest('#filemenu,#filebtn')) fm.hidden = true; }, true);
$('#msave').onclick = () => { fm.hidden = true; saveProject(); };
$('#mopen').onclick = () => { fm.hidden = true; $('#projfile').click(); };
$('#mexport').onclick = () => { fm.hidden = true; openExport(); };

// ---- Image / PDF export: draw a box on the board, pick format, resolution and quality ----
const xl = $('#exportlayer'), xbox = $('#xbox');
xl.addEventListener('wheel', onWheel, {passive: false});
function contentBounds() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const c of cards.values()) {
    if (c.type === 'arrow') { const E = ends(arrowData(c)); [E.a, E.b, E.p].forEach(p => add(p.x, p.y)); continue; }
    const r = rectOf(c.id); if (r) { add(r.x, r.y); add(r.x + r.w, r.y + r.h); }
  }
  return x0 > x1 ? null : {x: x0 - 24, y: y0 - 24, w: x1 - x0 + 48, h: y1 - y0 + 48};
}
function openExport() {
  if (!boardId || drawing || xp) return;
  closeDash(); clearSel(); setArrowMode(false);
  xp = {r: contentBounds()}; xl.hidden = false; paintX();
}
function closeExport() { xp = null; xl.hidden = true; document.body.classList.remove('exporting'); }
function xDims() {
  const r = xp.r, s = +$('#xscale').value;
  const k = Math.min(1, 16384 / (r.w * s), 16384 / (r.h * s), Math.sqrt(1.2e8 / (r.w * s * r.h * s)));
  return {s: s * k, w: Math.max(1, Math.floor(r.w * s * k)), h: Math.max(1, Math.floor(r.h * s * k)), capped: k < 1};
}
function paintX() {
  const r = xp.r, fmt = $('#xfmt').value, solid = fmt === 'jpeg' || fmt === 'pdf';
  $('#xqrow').hidden = fmt === 'png'; $('#xbg [value=transparent]').disabled = solid;
  if (solid && $('#xbg').value === 'transparent') $('#xbg').value = 'theme';
  $('#xqv').textContent = $('#xq').value + '%';
  xbox.hidden = !r;
  if (r) Object.assign(xbox.style, {left: r.x * zoom + pan.x + 'px', top: r.y * zoom + pan.y + 'px', width: r.w * zoom + 'px', height: r.h * zoom + 'px'});
  const info = $('#xinfo'); $('#xgo').disabled = !r;
  if (!r) { info.textContent = 'Nothing selected yet.'; info.className = ''; return; }
  const d = xDims();
  info.textContent = `Output: ${d.w} × ${d.h} px` + (d.capped ? ' (reduced to the maximum size the browser can render)' : '');
  info.className = d.capped ? 'warn' : '';
}
['xfmt', 'xscale', 'xq', 'xbg'].forEach(id => $('#' + id).addEventListener('input', () => xp && paintX()));
$('#xall').onclick = () => { xp.r = contentBounds(); paintX(); };
$('#xcancel').onclick = closeExport;
xl.addEventListener('pointerdown', e => {
  if (e.target.closest('#xpanel') || e.button !== 0) return;
  e.preventDefault(); xl.setPointerCapture(e.pointerId);
  const start = toWorld(e.clientX, e.clientY), r0 = xp.r && {...xp.r}, h = e.target.dataset?.h;
  const mode = h ? 'size' : e.target === xbox ? 'move' : 'new';
  if (mode === 'new') xp.r = {x: start.x, y: start.y, w: 0, h: 0};
  const move = ev => {
    const p = toWorld(ev.clientX, ev.clientY);
    if (mode === 'new') xp.r = {x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y)};
    else if (mode === 'move') xp.r = {...r0, x: r0.x + p.x - start.x, y: r0.y + p.y - start.y};
    else {
      let [a, b, c, d] = [r0.x, r0.y, r0.x + r0.w, r0.y + r0.h];
      if (h.includes('w')) a = p.x; if (h.includes('e')) c = p.x; if (h.includes('n')) b = p.y; if (h.includes('s')) d = p.y;
      xp.r = {x: Math.min(a, c), y: Math.min(b, d), w: Math.abs(c - a), h: Math.abs(d - b)};
    }
    paintX();
  };
  const up = () => {
    xl.removeEventListener('pointermove', move); xl.removeEventListener('pointerup', up); xl.removeEventListener('pointercancel', up);
    if (xp && xp.r && (xp.r.w < 8 || xp.r.h < 8)) xp.r = r0;
    if (xp) paintX();
  };
  xl.addEventListener('pointermove', move); xl.addEventListener('pointerup', up); xl.addEventListener('pointercancel', up);
});
function makePDF(jpg, pw, ph, wpt, hpt) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };
  const sc = Math.min(1, 14000 / Math.max(wpt, hpt)), W = +(wpt * sc).toFixed(2), H = +(hpt * sc).toFixed(2);
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>`);
  const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  obj(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  offs[5] = len;
  push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pw} /Height ${ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
  push(jpg); push('\nendstream\nendobj\n');
  const xref = len;
  push('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('') +
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, {type: 'application/pdf'});
}
async function renderRegion(r, fmt, scale, quality, bgMode) {
  document.body.classList.add('exporting');
  try {
    const solid = fmt === 'jpeg' || fmt === 'pdf';
    const bg = bgMode === 'white' ? '#ffffff' : bgMode === 'transparent' && !solid ? undefined : getComputedStyle(document.body).backgroundColor;
    const canvas = await htmlToImage.toCanvas(world, {width: Math.ceil(r.w), height: Math.ceil(r.h), pixelRatio: scale, backgroundColor: bg,
      style: {transform: `translate(${-r.x}px, ${-r.y}px)`, transformOrigin: '0 0'}});
    const blob = t => new Promise(res => canvas.toBlob(res, t, quality));
    if (fmt === 'pdf') {
      const jpg = new Uint8Array(await (await blob('image/jpeg')).arrayBuffer());
      return makePDF(jpg, canvas.width, canvas.height, r.w * .75, r.h * .75);
    }
    return await blob('image/' + fmt);
  } finally { document.body.classList.remove('exporting'); }
}
$('#xgo').onclick = async () => {
  const btn = $('#xgo'), fmt = $('#xfmt').value, d = xDims();
  btn.disabled = true; btn.textContent = 'Rendering…';
  try {
    const out = await renderRegion(xp.r, fmt, d.s, $('#xq').value / 100, $('#xbg').value);
    if (!out) throw new Error('empty result');
    download(out, `${safeName(path[path.length - 1]?.title)}.${fmt === 'jpeg' ? 'jpg' : fmt}`);
    closeExport();
  } catch (err) { console.error(err); alert('Export failed: ' + (err.message || err)); }
  finally { btn.textContent = 'Export'; if (xp) paintX(); }
};

// ---- Start: every launch opens a fresh blank canvas (earlier projects stay in All projects) ----
refreshProjects().then(async () => {
  for (const p of projects.filter(p => p.n === 0 && p.title === 'Untitled project')) await api('/api/boards/' + p.id, 'DELETE');
  const p = await api('/api/projects', 'POST', {title: 'Untitled project'});
  tabs = [p.id]; await refreshProjects(); boardId = p.id; goBoard(p.id);
});

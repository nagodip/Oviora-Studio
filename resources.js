const { ipcRenderer } = require('electron'), fs = require('fs'), path = require('path'), cp = require('child_process');
const $ = s => document.querySelector(s);
const S = { dir: '', file: '', doc: null, decl: false, sel: null, undo: [], bucket: false, color: '#7C3AED',
  colors: {}, strings: {}, dragNode: null, dragNew: null, dirty: false, land: false, parent: '', newDrawables: {} };
const SKIP = ['build', '.gradle', 'node_modules', '.git', '.idea', '.oviora-studio-backups'];
const DEV = { rounded: [360, 806, 38], sharp: [360, 806, 0], tablet: [600, 960, 14] };
const msg = t => $('#msg').textContent = t;
const rd = f => fs.readFileSync(f, 'utf8');
function walk(d, f, o = []) {
  let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return o; }
  for (const e of l) { const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SKIP.includes(e.name)) walk(p, f, o); } else if (f(p)) o.push(p); }
  return o;
}

/* ---------- XML helpers (the DOM itself is the source of truth) ---------- */
const g = (n, a) => n.getAttribute('android:' + a) || '';
const isC = n => /(Layout|ScrollView|CardView|RadioGroup|Group)$/.test(n.tagName) || n.children.length > 0;
const ser = () => new XMLSerializer().serializeToString(S.doc);
function parse(t) {
  const d = new DOMParser().parseFromString(t, 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new Error('XML parse error');
  return d;
}
const snap = () => { S.redo = []; S.undo.push(ser()); if (S.undo.length > 60) S.undo.shift(); S.dirty = true; };
const dp = v => { if (v.startsWith('@dimen/')) v = (S.dimens || {})[v.slice(7)] || ''; const m = /^(-?[\d.]+)(dp|dip|sp|px)?$/.exec(v); return m ? m[1] + 'px' : null; };
const NAMED = { white: '#fff', black: '#000', transparent: 'transparent' };
function css(c) {
  if (!c) return null;
  if (c[0] == '@') { const k = c.split('/')[1]; return S.colors[k] ? css(S.colors[k]) : (NAMED[k] || null); }
  if (/^#[0-9a-f]{8}$/i.test(c)) return '#' + c.slice(3) + c.slice(1, 3);
  return /^#[0-9a-f]{3,6}$/i.test(c) ? c : null;
}
const txt = v => v[0] == '@' ? (S.strings[v.split('/')[1]] || v) : v;
const src = () => { const o = path.join(S.dir, 'oviora'); return fs.existsSync(o) ? o : S.dir; };
const layouts = () => walk(src(), f => /[\\/]layout[^\\/]*[\\/][^\\/]+\.xml$/.test(f));
const drawable = ref => { const m = /^@drawable\/(\w+)$/.exec(ref); if (!m) return null;
  const mem = (S.newDrawables || {})[m[1]]; if (mem) { try { return parse(mem).documentElement; } catch (e) { return null; } }
  const f = walk(src(), f => path.basename(f) == m[1] + '.xml' && /[\\/](images|drawable[^\\/]*)[\\/]/.test(f))[0];
  try { return f ? parse(rd(f)).documentElement : null; } catch (e) { return null; } };
function shape(st, x) {
  const one = t => x.getElementsByTagName(t)[0], so = one('solid'), co = one('corners'), sk = one('stroke');
  st.background = so ? css(g(so, 'color')) : 'transparent'; if (!so) st.boxShadow = 'none';
  st.borderRadius = g(x, 'shape') == 'oval' ? '50%' : co ? (dp(g(co, 'radius')) || '0') : '0';
  if (sk) st.border = dp(g(sk, 'width')) + ' solid ' + css(g(sk, 'color'));
}
function shapeXml(o) {
  return '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="' + (o.oval ? 'oval' : 'rectangle') + '">\n' +
    (o.color ? '    <solid android:color="' + o.color + '"/>\n' : '') +
    (o.stroke ? '    <stroke android:width="' + o.stroke + 'dp" android:color="' + o.strokeColor + '"/>\n' : '') +
    (o.radius && !o.oval ? '    <corners android:radius="' + o.radius + 'dp"/>\n' : '') + '</shape>\n';
}
function ensureShape(o) {
  const t = s => String(s).replace(/^#/, '').replace(/\./g, 'p').replace(/[^A-Za-z0-9_]/g, '').toLowerCase();
  const name = 'bg_' + (o.color ? t(o.color) : 'none') + (o.stroke ? '_s' + t(o.stroke) + '_' + t(o.strokeColor || '') : '') + (o.oval ? '_oval' : o.radius ? '_r' + t(o.radius) : '');
  (S.newDrawables = S.newDrawables || {})[name] = shapeXml(o); return '@drawable/' + name;
}
function readShape(n) {
  const b = g(n, 'background'), o = { color: null, radius: 0, oval: false, stroke: 0, strokeColor: null, other: false };
  if (!b) return o;
  if (b[0] == '#' || b.startsWith('@color/')) { o.color = b; return o; }
  const x = drawable(b); if (!x || x.tagName != 'shape') { o.other = true; return o; }
  const one = t => x.getElementsByTagName(t)[0], so = one('solid'), co = one('corners'), sk = one('stroke');
  o.oval = g(x, 'shape') == 'oval'; if (so) o.color = g(so, 'color') || null;
  if (co) o.radius = parseFloat(g(co, 'radius')) || 0;
  if (sk) { o.stroke = parseFloat(g(sk, 'width')) || 0; o.strokeColor = g(sk, 'color'); }
  return o;
}
function applyShape(n, o) {
  if (!o.stroke && !o.radius && !o.oval) { if (o.color) n.setAttribute('android:background', o.color); else n.removeAttribute('android:background'); return; }
  n.setAttribute('android:background', ensureShape(o));
}
function drawDir() { // keep in sync with drawable()'s folder regex
  const l = walk(src(), f => /[\\/](images|drawable[^\\/]*)[\\/][^\\/]+\.xml$/.test(f));
  const f = l.find(f => /[\\/](images|drawable)[\\/][^\\/]+$/.test(f)) || l[0];
  return f ? path.dirname(f) : path.join(src(), 'drawable');
}
function icon(x) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 ' + g(x, 'viewportWidth') + ' ' + g(x, 'viewportHeight'));
  s.style.cssText = 'flex:none;width:' + dp(g(x, 'width')) + ';height:' + dp(g(x, 'height'));
  for (const p of x.getElementsByTagName('path')) {
    const e = document.createElementNS(NS, 'path'), fc = g(p, 'fillColor'), sc = g(p, 'strokeColor'); e.setAttribute('d', g(p, 'pathData'));
    e.setAttribute('fill', fc ? css(fc) || '#000' : sc ? 'none' : '#000'); // no fillColor and a stroke = outline only, like Android
    if (sc) { e.setAttribute('stroke', css(sc) || '#000'); e.setAttribute('stroke-width', g(p, 'strokeWidth') || '1'); e.setAttribute('stroke-linecap', g(p, 'strokeLineCap') || 'butt'); e.setAttribute('stroke-linejoin', g(p, 'strokeLineJoin') || 'miter'); }
    s.appendChild(e);
  }
  return s;
}
function loadRes() {
  S.colors = {}; S.strings = {}; S.dimens = {}; S.newDrawables = {};
  for (const f of walk(src(), f => /[\\/]values[\\/][^\\/]+\.xml$/.test(f))) rd(f).replace(/<dimen name="([^"]+)"[^>]*>([^<]*)</g, (m, a, b) => { S.dimens[a] = b.trim(); });
  for (const f of walk(src(), f => /[\\/]values[^\\/]*[\\/](colors|strings)\.xml$/.test(f))) {
    const o = /colors\.xml$/.test(f) ? S.colors : S.strings;
    rd(f).replace(/<(?:color|string) name="([^"]+)"[^>]*>([^<]*)</g, (m, a, b) => { o[a] = b; });
  }
}


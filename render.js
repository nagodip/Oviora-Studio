/* ---------- Canvas rendering (approximation of Android) ---------- */
function sides(n, k, st, c) {
  const all = dp(g(n, k)), m = { Left: ['Left', 'Start'], Top: ['Top'], Right: ['Right', 'End'], Bottom: ['Bottom'] };
  for (const s in m) { let v = all; for (const a of m[s]) { const x = dp(g(n, k + a)); if (x) v = x; } if (v) st[c + s] = v; }
}
function grav(gv, dir) {
  let h = null, v = null;
  for (const x of gv.split('|')) {
    if (x == 'center') h = v = 'center'; else if (x == 'center_horizontal') h = 'center'; else if (x == 'center_vertical') v = 'center';
    else if (x == 'right' || x == 'end') h = 'flex-end'; else if (x == 'left' || x == 'start') h = 'flex-start';
    else if (x == 'bottom') v = 'flex-end'; else if (x == 'top') v = 'flex-start';
  }
  return dir == 'column' ? { j: v, a: h } : { j: h, a: v };
}
const KNOWN = ['TextView', 'Button', 'EditText', 'ImageView', 'ImageButton', 'CheckBox', 'Switch', 'RadioButton', 'ProgressBar', 'View', 'Space', 'TextInputEditText'];
const layoutFile = name => layouts().filter(f => path.basename(f) == name + '.xml')
  .sort((a, b) => /[\\/]layout[\\/]/.test(b) - /[\\/]layout[\\/]/.test(a))[0];
function renderInclude(n, par, depth) {
  const name = (n.getAttribute('layout') || '').split('/')[1], f = name && layoutFile(name);
  let d;
  try {
    if (!f || depth > 5) throw 0;
    const root = parse(rd(f)).documentElement;
    for (const a of n.attributes) if (a.name != 'layout') root.setAttribute(a.name, a.value);
    d = render(root, par, depth + 1);
    d.querySelectorAll('.v').forEach(x => { x.draggable = false; x.onpointerdown = x.onclick = x.ondragstart = x.ondragover = x.ondragleave = x.ondrop = null; });
    d.ondblclick = e => { e.stopPropagation(); openScreen(f); };
    d.title = name + '.xml (double-click to edit)';
  } catch (e) { d = document.createElement('div'); d.className = 'v unk'; d.textContent = 'Include not found: ' + name; }
  d._n = n; d.classList.toggle('sel', n === S.sel);
  d.onclick = e => { e.stopPropagation(); if (!dragged) pick(n); };
  d.onpointerdown = e => startMove(e, n, d);
  d.ondragover = e => { e.preventDefault(); e.stopPropagation(); };
  d.ondrop = e => { e.preventDefault(); e.stopPropagation(); drop(n, e, d); };
  return d;
}
function render(n, par, depth = 0) {
  if (n.tagName == 'include') return renderInclude(n, par, depth);
  const tag = n.tagName.split('.').pop(), d = document.createElement('div'), st = d.style, c = isC(n);
  d.className = 'v'; d._n = n; d.draggable = false;
  const dir = (tag == 'LinearLayout' || tag == 'RadioGroup') ? (g(n, 'orientation') == 'vertical' ? 'column' : 'row') : (c ? 'column' : 'row');
  d._dir = dir; st.display = 'flex'; st.flexDirection = dir; st.alignItems = 'flex-start';
  if (c && tag != 'merge') { const lin = tag == 'LinearLayout' || tag == 'RadioGroup'; d.classList.add('ct', lin ? (dir == 'column' ? 'ct-col' : 'ct-row') : 'ct-fr'); d.dataset.k = lin ? (dir == 'column' ? 'Column' : 'Row') + ' · ' + tag : tag; }
  const pdir = par ? par._dir : 'column', wt = parseFloat(g(n, 'layout_weight')) || 0;
  const sz = (v, p, main) => {
    if (main && wt) return;
    if (v == 'match_parent' || v == 'fill_parent') { st[p] = '100%'; st[p == 'width' ? 'minWidth' : 'minHeight'] = '0'; }
    else { const x = dp(v); if (x) { st[p] = x; if (main) st.flexShrink = 0; } }
  };
  sz(g(n, 'layout_width'), 'width', pdir == 'row'); sz(g(n, 'layout_height'), 'height', pdir == 'column');
  if (wt) st.flex = wt + ' 1 0px';
  const lg = grav(g(n, 'layout_gravity'), pdir); if (lg.a) st.alignSelf = lg.a;
  sides(n, 'padding', st, 'padding'); sides(n, 'layout_margin', st, 'margin');
  if (tag == 'Button') { d.classList.add('btn'); st.justifyContent = st.alignItems = 'center'; }
  const t = txt(g(n, 'text') || g(n, 'hint'));
  if (!c) {
    if (tag == 'EditText' || tag == 'TextInputEditText') d.classList.add('edt');
    if (tag == 'ImageView' || tag == 'ImageButton') { d.classList.add('img'); d.textContent = '🖼'; }
    else if (tag == 'ProgressBar') d.textContent = '◌';
    else if (tag == 'CheckBox' || tag == 'RadioButton') d.textContent = '☐ ' + t;
    else if (!KNOWN.includes(tag)) { d.classList.add('unk'); d.textContent = '⟨' + tag + '⟩ ' + t; }
    else d.textContent = t;
  }
  if (tag == 'Button') { st.minWidth = dp(g(n, 'minWidth')) || '88px'; st.minHeight = dp(g(n, 'minHeight')) || '48px'; st.textTransform = 'uppercase'; st.fontWeight = '500'; st.boxShadow = '0 1px 4px #0004';
    const bs = n.getAttribute('style') || '';
    if (/borderless/i.test(bs)) { st.background = 'transparent'; st.color = '#7C3AED'; st.boxShadow = 'none'; } }
  const gr = grav(g(n, 'gravity'), dir); if (gr.j) st.justifyContent = gr.j; if (gr.a) st.alignItems = gr.a;
  const bg = css(g(n, 'background')); if (bg) st.background = bg;
  const sh = drawable(g(n, 'background')); if (sh && sh.tagName == 'shape') shape(st, sh);
  const rad = n.getAttribute('app:cornerRadius') || n.getAttribute('app:cardCornerRadius'); if (rad) { st.borderRadius = dp(rad) || '0'; if (n !== S.sel) st.overflow = 'hidden'; }
  const top = drawable(g(n, 'drawableTop'));
  if (top && top.tagName == 'vector') { st.flexDirection = 'column'; const gv = grav(g(n, 'gravity'), 'column'); st.justifyContent = gv.j || ''; st.alignItems = gv.a || 'center'; const sp = document.createElement('span'); sp.textContent = d.textContent; sp.style.margin = 'auto 0'; d.textContent = ''; d.append(icon(top), sp); }
  const tc = css(g(n, 'textColor')); if (tc) st.color = tc;
  const ts = dp(g(n, 'textSize')); if (ts) st.fontSize = ts;
  if (/bold/.test(g(n, 'textStyle'))) st.fontWeight = '700';
  if (/gone|invisible/.test(g(n, 'visibility'))) st.opacity = '.35';
  const al = parseFloat(g(n, 'alpha')); if (!isNaN(al)) st.opacity = al;
  const ro = parseFloat(g(n, 'rotation')); if (ro) st.transform = 'rotate(' + ro + 'deg)';
  if (n === S.sel) d.classList.add('sel');
  if (tag == 'merge') st.display = 'contents';
  const at = a => n.getAttribute(a);
  if (pdir == 'column' && (at('android:layout_alignParentBottom') == 'true' || (at('app:layout_constraintBottom_toBottomOf') == 'parent' && !at('app:layout_constraintTop_toTopOf') && !at('app:layout_constraintTop_toBottomOf')))) { st.marginTop = 'auto'; st.flexShrink = 0; }
  if (wt) { st.minHeight = st.minWidth = '0'; if (n !== S.sel) st.overflow = 'hidden'; }
  const fr = isFrame(n); if (fr) st.display = 'grid', st.alignContent = st.justifyContent = 'stretch', st.gridTemplate = '100% / 100%';
  for (const k of n.children) { const ch = render(k, tag == 'merge' && par ? par : d, depth);
    if (fr) { const lg2 = grav(g(k, 'layout_gravity'), 'row'); ch.style.gridArea = '1 / 1'; ch.style.justifySelf = lg2.j || 'start'; ch.style.alignSelf = lg2.a || 'start'; }
    d.appendChild(ch); }
  if (n === S.sel && par) addHandles(n, d);
  d.onclick = e => { e.stopPropagation(); if (!dragged) pick(n); };
  d.onpointerdown = e => startMove(e, n, d);
  d.ondragover = e => { e.preventDefault(); e.stopPropagation(); d.classList.add('over'); };
  d.ondragleave = () => d.classList.remove('over');
  d.ondrop = e => { e.preventDefault(); e.stopPropagation(); drop(n, e, d); };
  d.ondragend = () => document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
  return d;
}
let zoom = 1;
const setZoom = z => { zoom = Math.min(2.5, Math.max(.25, z)); applyDevice(); };
function fit() { const [w, h] = DEV[$('#dev').value], [a, b] = S.land ? [h, w] : [w, h], st = $('#stage'); setZoom(Math.min((st.clientWidth - 48) / (a + 16), (st.clientHeight - 48) / (b + 16))); }
function applyDevice() {
  let [w, h, r] = DEV[$('#dev').value]; if (S.land) [w, h] = [h, w];
  const gest = $('#navt').value == 'gesture', nb = $('#nbar');
  nb.className = 'bar' + (gest ? ' gesture' : ''); nb.innerHTML = gest ? '<i></i>' : '<span>☰</span><span>○</span><span>◁</span>';
  const s = $('#screen').style; s.width = w + 'px'; s.height = (h - 40 - (gest ? 24 : 48)) + 'px';
  $('#phone').style.borderRadius = r + 'px'; $('#phone').style.zoom = zoom;
  $('#zval').textContent = Math.round(zoom * 100) + '%';
  for (const [el, inp] of [['#sbar', '#csb'], ['#nbar', '#cnb']]) {
    const c = $(inp).value, [R, G, B] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    $(el).style.background = c; $(el).style.color = R * .3 + G * .59 + B * .11 > 150 ? '#111' : '#fff';
  }
}
function draw() {
  const sc = $('#screen'); sc.innerHTML = ''; sc.classList.toggle('bucket', S.bucket); applyDevice();
  if (!S.doc) return;
  const r = render(S.doc.documentElement, null); r.style.width = '100%'; r.style.height = '100%'; sc.appendChild(r);
}
function refresh() { draw(); layers(); props(); $('#bsave .t').textContent = S.dirty || S.bars ? 'Save •' : 'Save'; }


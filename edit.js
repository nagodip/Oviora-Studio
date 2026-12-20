/* ---------- Editing ---------- */
function pick(n) {
  if (S.bucket && n.tagName != 'include') { snap(); recolor(n, S.color); S.sel = n; refresh(); return; }
  S.sel = n; refresh();
}
function recolor(n, c) { // bucket: icons and vector shapes change tint; rounded/oval/outline shapes keep their form
  const img = /^(ImageView|ImageButton)$/.test(n.tagName), x = img && g(n, 'src') ? drawable(g(n, 'src')) : null;
  if (x && x.tagName == 'vector') return n.setAttribute('android:tint', c);
  const s = readShape(n);
  if (!s.other && (s.radius || s.oval || s.stroke)) return applyShape(n, s.stroke && !s.color ? { ...s, strokeColor: c } : { ...s, color: c });
  n.setAttribute('android:background', c);
}
function ids() { const s = new Set(); for (const e of S.doc.getElementsByTagName('*')) s.add(g(e, 'id')); return s; }
function mk(spec) {
  const e = S.doc.createElement(spec.tag), used = ids(), base = spec.tag.toLowerCase().split('.').pop(); let i = 1;
  while (used.has('@+id/' + base + '_' + i)) i++;
  e.setAttribute('android:id', '@+id/' + base + '_' + i);
  for (const k in spec.a) e.setAttribute('android:' + k, spec.a[k]);
  for (const k in (spec.x || {})) if (!k.startsWith('app:')) e.setAttribute(k, spec.x[k]);
  if (spec.r !== undefined || spec.oval) applyShape(e, { color: (spec.a || {}).background || '#7C3AED', radius: spec.r, oval: spec.oval });
  if (spec.outline) { applyShape(e, { color: null, stroke: 2, strokeColor: '#7C3AED', radius: spec.r || 8 }); e.setAttribute('android:textColor', '#7C3AED'); }
  return e;
}
function put(nn, t) {
  if (isC(t) || t.parentNode.nodeType == 9) t.appendChild(nn); else t.parentNode.insertBefore(nn, t);
}
// pointer position inside an element, in unzoomed px (works with old and new CSS zoom)
function local(el, e) {
  const r = el.getBoundingClientRect(), old = Math.abs(r.width - el.offsetWidth) < 2;
  return old ? { x: e.clientX / zoom - r.left, y: e.clientY / zoom - r.top } : { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
}
const isFrame = n => /(FrameLayout|CardView)$/.test(n.tagName);
// event position in the same space as getBoundingClientRect
const pt = (el, e) => unit(el) == 1 ? [e.clientX / zoom, e.clientY / zoom] : [e.clientX, e.clientY];
function drop(t, e, d) {
  if (!S.doc) return; let nn = S.dragNode; const root = S.doc.documentElement;
  if (!S.dragNew) {
    if (!nn || nn === root) return;
    if (nn === t || nn.contains(t)) { // dropped on itself: only meaningful inside a free-position frame
      if (!isFrame(nn.parentNode)) return;
      t = nn.parentNode; while (d && d._n !== t) d = d.parentElement; if (!d) return;
    }
  }
  if (!e.shiftKey) { // free placement (hold Shift to insert into a Row/Column in order)
    let h = t; while (h.nodeType == 1 && !isFree(h)) h = h.parentNode;
    const before = ser(), at0 = h.nodeType == 1 ? h : null, hv0 = at0 && viewOf(at0), p0 = hv0 && inFrame(hv0, ...pt(hv0, e));
    const host = at0 || freeHost(null); if (!host) return;
    const p = p0 || inFrame($('#screen').firstChild, ...pt($('#screen').firstChild, e));
    S.undo.push(before); S.redo = []; if (S.dragNew) nn = mk(S.dragNew);
    place(nn, host, p.x, p.y); S.sel = nn; S.dirty = true; S.dragNode = S.dragNew = null; return refresh();
  }
  const cont = isC(t) || t === root, pn = cont ? t : t.parentNode, box = cont ? d : d.parentElement;
  const vert = box._dir == 'column', before = el => { const p = local(el, e); return vert ? p.y < el.offsetHeight / 2 : p.x < el.offsetWidth / 2; };
  let ref = null;
  if (!cont) ref = before(d) ? t : t.nextElementSibling;
  else { const k = [...box.children].find(x => x._n && x._n !== nn && before(x)); if (k) ref = k._n; }
  const at = isFrame(pn) ? local(box, e) : null, grab = S.dragNew ? { x: 0, y: 0 } : (S.grab || { x: 0, y: 0 });
  if (nn && ref === nn) ref = nn.nextElementSibling;
  snap(); S.dirty = true; if (S.dragNew) nn = mk(S.dragNew);
  pn.insertBefore(nn, at ? null : ref);
  if (at) { // FrameLayout / Card: stay exactly where it was released
    const cs = getComputedStyle(box);
    for (const a of [...nn.attributes].map(a => a.name)) if (/^android:layout_margin\w*$|^android:layout_gravity$/.test(a)) nn.removeAttribute(a);
    nn.setAttribute('android:layout_marginLeft', Math.max(0, Math.round(at.x - grab.x - parseFloat(cs.paddingLeft))) + 'dp');
    nn.setAttribute('android:layout_marginTop', Math.max(0, Math.round(at.y - grab.y - parseFloat(cs.paddingTop))) + 'dp');
  }
  S.sel = nn; S.dragNode = S.dragNew = null; refresh();
}
function add(spec) {
  if (!S.doc) return; snap(); const nn = mk(spec), root = S.doc.documentElement;
  const t = S.sel ? (isC(S.sel) ? S.sel : S.sel.parentNode) : root;
  (t.nodeType == 9 ? root : t).appendChild(nn); S.sel = nn; refresh();
}
function del() {
  if (!S.sel || S.sel === S.doc.documentElement) return;
  snap(); S.sel.parentNode.removeChild(S.sel); S.sel = null; refresh();
}
function redo() { const t = (S.redo || []).pop(); if (!t) return; S.undo.push(ser()); S.doc = parse(t); S.sel = null; S.dirty = true; refresh(); }
function undo() {
  const t = S.undo.pop(); if (!t) return; (S.redo = S.redo || []).push(ser());
  S.doc = parse(t); S.sel = null; S.dirty = true; refresh();
}


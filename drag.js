/* ---------- Free positioning: pointer drag, resize, z-order ---------- */
const isFree = n => /(FrameLayout|CardView)$/.test(n.tagName) || n.tagName == 'merge';
const unit = el => Math.abs(el.getBoundingClientRect().width - el.offsetWidth) < 2 ? 1 : zoom;
const viewOf = n => [...$('#screen').querySelectorAll('.v')].find(x => x._n === n);
// offset of point (in element rect space) from the content box of a frame, in dp
function inFrame(frame, x, y) {
  const r = frame.getBoundingClientRect(), k = unit(frame), cs = getComputedStyle(frame);
  return { x: (x - r.left) / k - frame.clientLeft - parseFloat(cs.paddingLeft), y: (y - r.top) / k - frame.clientTop - parseFloat(cs.paddingTop) };
}
// nearest free container: the node's own frame parent, else the screen root (wrapped in a FrameLayout if needed)
function freeHost(n) {
  if (n && n.parentNode.nodeType == 1 && isFree(n.parentNode)) return n.parentNode;
  const root = S.doc.documentElement;
  if (isFree(root)) return root;
  if (root.tagName == 'layout') return null; // data-binding files are left alone
  const f = S.doc.createElement('FrameLayout');
  for (const a of [...root.attributes]) if (a.name.startsWith('xmlns')) { f.setAttributeNS(a.namespaceURI, a.name, a.value); root.removeAttributeNode(a); }
  f.setAttribute('android:layout_width', 'match_parent'); f.setAttribute('android:layout_height', 'match_parent');
  S.doc.replaceChild(f, root); f.appendChild(root);
  return f;
}
function place(n, host, x, y, w, h) {
  const drop_ = [...n.attributes].map(a => a.name).filter(a => /^(android:layout_(margin\w*|gravity|weight|align\w*|center\w*|to\w*Of|above|below|column|row)|app:layout_constraint\w*)$/.test(a));
  drop_.forEach(a => n.removeAttribute(a));
  if (w) n.setAttribute('android:layout_width', Math.round(w) + 'dp');
  if (h) n.setAttribute('android:layout_height', Math.round(h) + 'dp');
  n.setAttribute('android:layout_marginLeft', Math.max(0, Math.round(x)) + 'dp');
  n.setAttribute('android:layout_marginTop', Math.max(0, Math.round(y)) + 'dp');
  host.appendChild(n); // always last child, so the dropped item is drawn on top
}
let dragged = false;
function track(e, move, done) {
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let on = false, dx = 0, dy = 0;
  const mv = ev => { if (ev.pointerId != id) return; dx = (ev.clientX - x0) / zoom; dy = (ev.clientY - y0) / zoom;
    if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return; on = true; ev.preventDefault(); move(dx, dy); };
  const end = ev => { if (ev.pointerId != id) return;
    document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', end);
    if (!on) return; dragged = true; setTimeout(() => dragged = false); if (ev.type == 'pointerup') done(dx, dy, ev); else refresh(); };
  document.addEventListener('pointermove', mv, { passive: false }); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
}
function startMove(e, n, d) {
  if (e.button || S.bucket || n === S.doc.documentElement) return;
  e.stopPropagation();
  const base = d.style.transform;
  if (e.shiftKey && !isFree(n.parentNode)) { // Shift+drag a Row/Column child: reorder in order (normal drag = free placement)
    track(e, (dx, dy) => { d.style.transform = 'translate(' + dx + 'px,' + dy + 'px) ' + base; d.style.zIndex = 50; d.style.pointerEvents = 'none'; },
      (dx, dy, ev) => {
        const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.v');
        if (!el || !el._n) return refresh();
        const t = el._n; if (t === n || n.contains(t)) return refresh();
        const cont = isC(t) ? t : t.parentNode;
        S.dragNode = n; S.dragNew = null; S.grab = { x: 0, y: 0 };
        drop(t, { clientX: ev.clientX, clientY: ev.clientY, shiftKey: !isFree(cont) }, el);
        refresh();
      });
    return;
  }
  track(e, (dx, dy) => { d.style.transform = 'translate(' + dx + 'px,' + dy + 'px) ' + base; d.style.zIndex = 50; },
    (dx, dy) => {
      const a = d.getBoundingClientRect(), k = unit(d), w = d.offsetWidth, h = d.offsetHeight;
      const before = ser(), host = freeHost(n); if (!host) return refresh();
      S.undo.push(before); S.redo = [];
      const lifted = n.parentNode !== host, hv = viewOf(host) || $('#screen').firstChild;
      const p = inFrame(hv, a.left, a.top);
      // keep the on-screen size when the element leaves a layout that was sizing it
      const fixed = v => lifted && /match_parent|fill_parent|^0/.test(g(n, v));
      const W = fixed('layout_width') ? w : 0, H = fixed('layout_height') ? h : 0;
      place(n, host, Math.min(p.x, hv.clientWidth - w), Math.min(p.y, hv.clientHeight - h), W, H);
      S.sel = n; S.dirty = true; refresh();
    });
}
function startResize(e, n, d, axis) {
  e.preventDefault(); e.stopPropagation();
  const w0 = d.offsetWidth, h0 = d.offsetHeight; let w = w0, h = h0;
  track(e, (dx, dy) => {
    if (axis != 'h') d.style.width = d.style.minWidth = (w = Math.max(8, Math.round(w0 + dx))) + 'px';
    if (axis != 'w') d.style.height = d.style.minHeight = (h = Math.max(8, Math.round(h0 + dy))) + 'px';
    d.style.flex = 'none';
  }, () => {
    snap(); n.removeAttribute('android:layout_weight');
    if (axis != 'h') n.setAttribute('android:layout_width', w + 'dp');
    if (axis != 'w') n.setAttribute('android:layout_height', h + 'dp');
    S.dirty = true; refresh();
  });
}
function layer(n, step) {
  const p = n.parentNode, list = [...p.children], i = list.indexOf(n), j = i + step;
  if (j < 0 || j >= list.length) return;
  snap(); p.insertBefore(n, step > 0 ? list[j].nextSibling : list[j]);
  [...p.children].forEach((c, z) => c.setAttribute('android:translationZ', z * 4 + 'dp')); // Buttons ignore child order without this
  S.dirty = true; refresh();
}
function addHandles(n, d) {
  for (const a of ['w', 'h', 'wh']) { const h = document.createElement('i'); h.className = 'rh rh-' + a;
    h.onpointerdown = e => startResize(e, n, d, a); h.onclick = e => e.stopPropagation(); d.appendChild(h); }
  if (!isFree(n.parentNode)) return;
  const bar = document.createElement('span'); bar.className = 'zb';
  for (const [t, s, title] of [['▲', 1, 'Bring forward'], ['▼', -1, 'Send backward']]) { const b = document.createElement('b'); b.textContent = t; b.title = title;
    b.onpointerdown = e => e.stopPropagation(); b.onclick = e => { e.stopPropagation(); layer(n, s); }; bar.appendChild(b); }
  d.appendChild(bar);
}
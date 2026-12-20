/* Left rail, icons on every button, panel toggle. Runs after renderer.js (uses its $ helper). */
(() => {
  try { document.body.classList.add(process.platform); } catch (e) {}
  const IC = {
    design: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M12 12L3 7M12 12l9-5"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    package: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    sync: '<path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    screens: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
    layers: '<path d="M12 2L2 7l10 5 10-5z"/><path d="M2 17l10 5 10-5M2 12l10 5 10-5"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    terminal: '<path d="M4 17l6-6-6-6M12 19h8"/>',
    rotate: '<path d="M1 4v6h6"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M4 20v-7a4 4 0 0 1 4-4h16"/>',
    fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    play: '<path d="M5 3l14 9-14 9z"/>',
    bucket: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2"/>',
    pointer: '<path d="M3 3l7 17 2.5-7.5L20 10z"/>',
    type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    box: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    row: '<rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="13" y="4" width="8" height="16" rx="1.5"/>',
    column: '<rect x="4" y="3" width="16" height="8" rx="1.5"/><rect x="4" y="13" width="16" height="8" rx="1.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
  };
  // logo: look next to index.html first, then the original folder on this PC
  const LOGO = ['logo.png'];
  document.querySelectorAll('img[data-logo]').forEach(img => {
    let i = 0; img.onerror = () => { if (++i < LOGO.length) img.src = LOGO[i]; else img.remove(); }; img.src = LOGO[0];
  });
  const svg = k => IC[k] ? '<svg class="ico" viewBox="0 0 24 24">' + IC[k] + '</svg>' : '';
  const addIcon = el => { if (el.dataset.i && !el.querySelector(':scope > svg.ico')) el.insertAdjacentHTML('afterbegin', svg(el.dataset.i)); };
  document.querySelectorAll('[data-i]').forEach(addIcon);

  // icons for the Basic elements in the toolbox
  const BI = { Button: 'pointer', Text: 'type', Input: 'edit', Image: 'image', Box: 'box', Row: 'row', Column: 'column' };
  document.querySelectorAll('#toolbox details').forEach(d => {
    if (d.querySelector('summary').textContent.trim() != 'Basic') return;
    d.querySelectorAll('.tb').forEach(b => { const k = BI[b.textContent.trim()]; if (k) b.insertAdjacentHTML('afterbegin', svg(k)); });
  });

  // "Delete element" button is re-created on every selection
  new MutationObserver(() => { const b = $('#delb'); if (b && !b.dataset.i) { b.dataset.i = 'trash'; addIcon(b); } })
    .observe($('#props'), { childList: true });

  // left rail: click a button -> its panel opens; click the active one again -> panel closes (more canvas space)
  const main = $('#main'); let cur = 'design';
  const show = () => {
    document.querySelectorAll('.pnl').forEach(x => x.hidden = x.dataset.p != cur);
    document.querySelectorAll('#rail .rb[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p == cur && !main.classList.contains('closed')));
  };
  document.querySelectorAll('#rail .rb[data-p]').forEach(b => b.onclick = () => {
    if (cur == b.dataset.p) main.classList.toggle('closed'); else { cur = b.dataset.p; main.classList.remove('closed'); }
    show();
  });
  $('#rsw').onclick = () => $('#bswitch').click();
  show();
})();

/* ---------- Settings: theme (light/dark) + accent colour ---------- */
(() => {
  const root = document.documentElement, KEY = 'oviora-studio-theme';
  const MODES = {
    light: { pg: '#F6F5FC', bg: '#F6F6F9', sf: '#FFFFFF', sfr: '255 255 255', sf2: '#FAF9FF', bd: '#EBE8F5', bd2: '#EEEAF8', tx: '#1F2030', mu: '#6B7080', mu2: '#8B8BA0', dis: '#B4B4C4', dot: '#CFC8EA' },
    dark:  { pg: '#0E0E13', bg: '#14141B', sf: '#1A1A23', sfr: '26 26 35', sf2: '#13131A', bd: '#2C2C3A', bd2: '#252532', tx: '#E8E8F2', mu: '#9A9AB0', mu2: '#7C7C92', dis: '#555566', dot: '#2A2A38' }
  };
  const NEUTRAL = { pg: '#F4F4F5', bg: '#F4F4F5', sf2: '#FAFAFA', bd: '#E4E4E7', bd2: '#ECECEF', mu: '#6B6B75', mu2: '#8B8B95', dis: '#B4B4BC', dot: '#D4D4D8' };
  const ACC = {
    purple: { n: 'Purple', ac: '#7C3AED', d: '#6D28D9', dd: '#A78BFA', rgb: '124 58 237' },
    green:  { n: 'Green',  ac: '#059669', d: '#047857', dd: '#34D399', rgb: '5 150 105' },
    pink:   { n: 'Pink',   ac: '#DB2777', d: '#BE185D', dd: '#F472B6', rgb: '219 39 119' },
    mono:   { n: 'Black',  ac: '#18181B', d: '#18181B', dd: '#F4F4F5', rgb: '24 24 27', neutral: true }
  };
  let st = { mode: 'light', acc: 'purple' };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  if (!MODES[st.mode]) st.mode = 'light'; if (!ACC[st.acc]) st.acc = 'purple';

  const ico = p => '<svg class="ico" viewBox="0 0 24 24">' + p + '</svg>';
  const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  const MOON = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
  const btn = document.getElementById('bset'), pop = document.createElement('div');
  pop.id = 'setm'; pop.hidden = true;
  pop.innerHTML = '<h5>Appearance</h5><div class="seg"><button data-m="light">' + ico(SUN) + 'Light</button><button data-m="dark">' + ico(MOON) + 'Dark</button></div>'
    + '<h5>Accent colour</h5><div class="accs">' + Object.keys(ACC).map(k => '<button class="ac" data-a="' + k + '"><i style="background:' + ACC[k].ac + '"></i>' + ACC[k].n + '</button>').join('') + '</div>';
  document.body.appendChild(pop);

  function apply() {
    const A = ACC[st.acc], dk = st.mode == 'dark', M = Object.assign({}, MODES[st.mode]);
    if (!dk && A.neutral) Object.assign(M, NEUTRAL);
    const inv = dk && A.neutral; // black accent on a dark theme -> light accent with dark text
    const v = { '--ac': inv ? '#F4F4F5' : A.ac, '--ac-d': dk ? A.dd : A.d, '--ac-rgb': inv ? '244 244 245' : A.rgb, '--on-ac': inv ? '#18181B' : '#FFFFFF',
      '--pg': M.pg, '--bg': M.bg, '--sf': M.sf, '--sf-rgb': M.sfr, '--sf2': M.sf2, '--bd': M.bd, '--bd2': M.bd2, '--tx': M.tx, '--mu': M.mu, '--mu2': M.mu2, '--dis': M.dis, '--dot': M.dot };
    for (const k in v) root.style.setProperty(k, v[k]);
    root.dataset.mode = st.mode; root.style.colorScheme = st.mode;
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    pop.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m == st.mode));
    pop.querySelectorAll('[data-a]').forEach(b => b.classList.toggle('on', b.dataset.a == st.acc));
    document.dispatchEvent(new Event('oviora-theme'));
    try { require('electron').ipcRenderer.send('titlebar', { color: M.pg, symbol: v['--ac-d'] }); } catch (e) {}
  }
  pop.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.mode = b.dataset.m; apply(); });
  pop.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { st.acc = b.dataset.a; apply(); });
  const close = () => { pop.hidden = true; btn.classList.remove('on'); };
  btn.onclick = () => {
    if (!pop.hidden) return close();
    const r = btn.getBoundingClientRect();
    pop.style.top = (r.bottom + 8) + 'px';
    pop.style.left = Math.max(8, Math.min(r.left + r.width / 2 - 130, innerWidth - 268)) + 'px';
    pop.hidden = false; btn.classList.add('on');
  };
  document.addEventListener('mousedown', e => { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key == 'Escape' && !pop.hidden) close(); });
  apply();
})();

/* ---------- Browser behaviour off: no select / copy / right-click, except in the terminal output ---------- */
(() => {
  const el = t => t && (t.nodeType == 1 ? t : t.parentElement);
  const inTerm = t => { t = el(t); return !!(t && t.closest('#tout,#txt,#tinr')); };
  const inField = t => { t = el(t); return !!(t && t.closest('input,textarea,select')); };
  const ok = t => inTerm(t) || inField(t); // text boxes stay normal so typing/editing values works
  document.addEventListener('selectstart', e => { if (!ok(e.target)) e.preventDefault(); }, true);
  document.addEventListener('contextmenu', e => { if (!inTerm(e.target)) e.preventDefault(); }, true);
  ['copy', 'cut'].forEach(n => document.addEventListener(n, e => { if (!ok(e.target)) e.preventDefault(); }, true));
  document.addEventListener('keydown', e => { if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() == 'a' && !ok(document.activeElement)) e.preventDefault(); }, true);
})();

/* ---------- Right-click menu on canvas elements: selects the element, then quick actions ---------- */
(() => {
  const st = document.createElement('style');
  st.textContent = `
  #cm{position:fixed;z-index:10000;min-width:190px;max-width:260px;background:var(--sf);color:var(--tx);border:1px solid var(--bd);border-radius:var(--r);box-shadow:0 8px 24px #0003;padding:4px;font:13px system-ui,sans-serif}
  #cm[hidden]{display:none}
  #cm .cmh{padding:6px 10px 4px;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #cm button{display:flex;align-items:center;width:100%;padding:7px 10px;border:0;background:none;color:inherit;border-radius:6px;font:inherit;text-align:left;cursor:pointer}
  #cm button:hover{background:var(--tint)}
  #cm button.dn{color:#EF4444}
  #cm button .k{margin-left:auto;padding-left:16px;color:var(--mu2);font-size:11px}
  #cm hr{border:0;border-top:1px solid var(--bd);margin:4px 0}
  #cm input.cmi{width:100%;box-sizing:border-box;margin:2px 0 4px;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);color:inherit;font:inherit;outline:none}
  #cm input.cmi:focus{border-color:var(--ac)}
  #cmc{position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0}`;
  document.head.appendChild(st);

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const menu = el('div'); menu.id = 'cm'; menu.hidden = true; document.body.appendChild(menu);
  const colorIn = el('input'); colorIn.type = 'color'; colorIn.id = 'cmc'; document.body.appendChild(colorIn);

  let node = null, colorMode = 'fill', snapped = false;
  const hide = () => { menu.hidden = true; };
  const shortId = n => g(n, 'id').replace(/^@\+?id\//, '');
  const hasText = n => n.tagName != 'include' && !isC(n) && (n.hasAttribute('android:text') || n.hasAttribute('android:hint') || /(TextView|Button|EditText|CheckBox|RadioButton)$/.test(n.tagName));
  const item = (label, act, cls, key) => { const b = el('button', cls, label); b.dataset.a = act; if (key) b.append(el('span', 'k', key)); return b; };

  function build(n) {
    const root = n === S.doc.documentElement, inc = n.tagName == 'include';
    menu.replaceChildren(el('div', 'cmh', n.tagName.split('.').pop() + (shortId(n) ? ' #' + shortId(n) : '')));
    if (!inc) menu.append(item('Change Color', 'fill'));
    if (hasText(n)) menu.append(item('Text Color', 'tcolor'), item('Edit Text', 'text'));
    if (root) return;
    menu.append(item('Rename (ID)', 'rename'), item('Duplicate', 'dup'));
    if (isFree(n.parentNode)) menu.append(item('Bring Forward', 'up'), item('Send Backward', 'down'));
    menu.append(el('hr'), item('Delete', 'del', 'dn', 'Del'));
  }

  document.addEventListener('contextmenu', e => {
    if (typeof S === 'undefined' || !S.doc) return;
    let v = e.target.closest && e.target.closest('#screen .v');
    // an included layout draws its own inner views: climb to the element that belongs to this screen
    while (v && (!v._n || v._n.ownerDocument !== S.doc)) v = v.parentElement && v.parentElement.closest('.v');
    if (!v) return hide();
    node = v._n; S.sel = node; refresh();      // right-click selects first (no bucket fill here)
    build(node);
    menu.hidden = false;
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(e.clientX, innerWidth - w - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(e.clientY, innerHeight - h - 8)) + 'px';
  });

  // close
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target)) hide(); }, true);
  document.addEventListener('keydown', e => { if (e.key == 'Escape' && !menu.hidden) hide(); });
  addEventListener('blur', hide); addEventListener('resize', hide);
  document.addEventListener('wheel', e => { if (!menu.hidden && !menu.contains(e.target)) hide(); }, { passive: true });

  // small inline input inside the menu (prompt() does not exist in Electron)
  function ask(label, value, apply) {
    const lb = el('div', 'cmh', label), inp = el('input', 'cmi'); inp.value = value; inp.spellcheck = false;
    menu.replaceChildren(lb, inp); inp.focus(); inp.select();
    inp.onkeydown = e => {
      e.stopPropagation();
      if (e.key == 'Escape') return hide();
      if (e.key != 'Enter') return;
      const err = apply(inp.value);
      if (err) { lb.textContent = err; lb.style.color = '#EF4444'; } else hide();
    };
  }

  function pickColor(mode) {
    colorMode = mode; snapped = false;
    const r = menu.getBoundingClientRect(); colorIn.style.left = r.left + 'px'; colorIn.style.top = r.top + 'px';
    colorIn.value = /^#[0-9a-f]{6}$/i.test(S.color) ? S.color : '#7C3AED';
    hide(); colorIn.click();
  }
  colorIn.oninput = () => {
    if (!node || node.ownerDocument !== S.doc) return;
    if (!snapped) { snap(); snapped = true; }   // one undo step per colour choice
    if (colorMode == 'tcolor') node.setAttribute('android:textColor', colorIn.value); else recolor(node, colorIn.value);
    S.sel = node; refresh();
  };

  function duplicate(n) {
    snap(); const c = n.cloneNode(true), used = ids();
    for (const e of [c, ...c.getElementsByTagName('*')]) {   // the copy and its children get fresh ids
      const id = g(e, 'id'); if (!id) continue;
      const base = id.replace(/^@\+?id\//, '').replace(/_\d+$/, ''); let i = 1;
      while (used.has('@+id/' + base + '_' + i)) i++;
      const nid = '@+id/' + base + '_' + i; used.add(nid); e.setAttribute('android:id', nid);
    }
    if (isFree(n.parentNode)) for (const a of ['android:layout_marginLeft', 'android:layout_marginTop'])
      c.setAttribute(a, Math.round((parseFloat(n.getAttribute(a)) || 0) + 16) + 'dp');
    n.parentNode.insertBefore(c, n.nextSibling); S.sel = c; refresh();
  }

  menu.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !node || node.ownerDocument !== S.doc) return;
    const a = b.dataset.a, n = node;
    if (a == 'fill' || a == 'tcolor') return pickColor(a);
    if (a == 'rename') return ask('Rename (ID)', shortId(n), v => {
      v = v.trim().replace(/[^A-Za-z0-9_]/g, '_'); if (!v) return 'Enter a name';
      if (/^\d/.test(v)) v = 'v_' + v;
      if (v === shortId(n)) return null;
      for (const x of S.doc.getElementsByTagName('*')) if (x !== n && shortId(x) === v) return 'This ID is already used';
      snap(); n.setAttribute('android:id', '@+id/' + v); refresh(); return null;
    });
    if (a == 'text') {
      const at = n.hasAttribute('android:text') || !n.hasAttribute('android:hint') ? 'android:text' : 'android:hint';
      return ask('Edit Text', n.getAttribute(at) || '', v => { snap(); v ? n.setAttribute(at, v) : n.removeAttribute(at); refresh(); return null; });
    }
    hide();
    if (a == 'dup') duplicate(n);
    else if (a == 'up') layer(n, 1);
    else if (a == 'down') layer(n, -1);
    else if (a == 'del') { S.sel = n; del(); }
  });
})();
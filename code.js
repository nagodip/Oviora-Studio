/* ===== Code mode: workspace tree + code editor (CodeMirror 5); the phone preview moves to the right ===== */
(() => {
  const main = $('#main'), panel = document.querySelector('.pnl[data-p="code"]'), tree = $('#ftree');
  const HIDE = ['.git', '.gradle', '.idea', 'node_modules', '.oviora-studio-backups'];
  let tabs = [], active = null, cm = null, CM = null, loadErr = '', lastZoom = 1, loading = false;
  const open = new Set();
  let sel = null; // the file or folder last clicked in the tree
  const on = () => main.classList.contains('code');
  const root = () => projRoot();
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const read = f => rd(f).replace(/\r\n/g, '\n');
  const exists = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
  const svg = p => '<svg class="ico" viewBox="0 0 24 24">' + p + '</svg>';
  const I_DIR = svg('<path d="M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>');
  const I_EDIT = svg('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>');
  const I_TRASH = svg('<path d="M3 6h18M19 6l-1 14H6L5 6M9 6V4h6v2"/>');
  const I_FILE = svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5"/>');

  /* ---------- styles: everything uses the app's theme variables ---------- */
  function addStyles() {
    let css = '';
    try {
      CM = require('codemirror');
      for (const m of ['mode/xml/xml', 'mode/clike/clike', 'mode/javascript/javascript', 'mode/properties/properties',
        'addon/edit/matchbrackets', 'addon/edit/closebrackets', 'addon/edit/closetag', 'addon/fold/xml-fold',
        'addon/selection/active-line', 'addon/comment/comment', 'addon/dialog/dialog', 'addon/search/searchcursor',
        'addon/search/search']) require('codemirror/' + m);
      const lib = path.dirname(require.resolve('codemirror'));
      css = rd(path.join(lib, 'codemirror.css')) + rd(path.join(lib, '..', 'addon', 'dialog', 'dialog.css'));
    } catch (e) { CM = null; loadErr = String(e.message || e).split('\n')[0]; }
    const st = document.createElement('style');
    st.textContent = css + `
#codewrap{display:none;flex-direction:column;min-width:0;min-height:0;background:var(--sf);border-radius:16px;box-shadow:0 6px 24px rgb(var(--ac-rgb) / .09),0 0 0 1px var(--bd);overflow:hidden}
#main.code{grid-template-columns:250px minmax(0,1fr) 340px;grid-template-rows:minmax(0,1fr)}
#main.code.closed{grid-template-columns:minmax(0,1fr) 340px}
#main.code>#lp{grid-column:1;grid-row:1}
#main.code>#codewrap{display:flex;grid-column:2;grid-row:1}
#main.code>#stage{grid-column:3;grid-row:1}
#main.code.closed>#codewrap{grid-column:1}#main.code.closed>#stage{grid-column:2}
#main.code>.col:not(#lp){display:none}
#ctabs{display:flex;gap:4px;padding:8px 8px 6px;overflow-x:auto;flex:none;border-bottom:1px solid var(--bd2)}
.ctab{display:flex;align-items:center;gap:6px;padding:4px 6px 4px 12px;border-radius:10px;cursor:pointer;white-space:nowrap;color:var(--mu)}
.ctab.on{background:var(--tint);color:var(--ac-d);font-weight:600}
.ctab i{font-style:normal;width:16px;text-align:center;border-radius:5px}.ctab i:hover{background:var(--tint2)}
#cnote{display:none;padding:5px 12px;font-size:11.5px;color:#d97706;background:var(--sf2);flex:none}
#cbody{flex:1;min-height:0;position:relative}
#cempty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;white-space:pre-line;color:var(--mu2);padding:20px}
#ftree .fr{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:8px;cursor:pointer;white-space:nowrap}
#ftree .fr:hover{background:var(--tint2)}#ftree .fr.on{background:var(--tint);color:var(--ac-d);font-weight:600}
#ftree .tw{width:10px;flex:none;color:var(--mu2)}#ftree .dir>.ico{color:var(--ac)}#ftree .fr>.ico{width:15px;height:15px}
#ftree .fr.sel:not(.on){background:var(--tint2)}
#ftree .act{margin-left:auto;display:none;gap:2px;position:sticky;right:0}#ftree .fr:hover .act{display:flex}
#ftree .act span{display:flex;padding:2px;border-radius:5px;color:var(--mu);background:var(--sf)}#ftree .act span:hover{color:var(--ac-d)}
#ftree .act .ico{width:13px;height:13px}
.fhead{display:flex;align-items:center;gap:4px}.fhead span{flex:1}.fhead button{height:24px;width:26px;padding:0;display:flex;align-items:center;justify-content:center}
#cask{position:fixed;inset:0;background:#0008;z-index:50;display:flex;align-items:center;justify-content:center}
#cask>div{width:340px;padding:18px;border-radius:14px;background:var(--sf);display:flex;flex-direction:column;gap:10px}
#cask small{color:#dc2626}#cask p{display:flex;justify-content:flex-end;gap:8px;margin:0}#cask .go{background:var(--ac);color:var(--on-ac)}
#cbody .CodeMirror{position:absolute;inset:0;height:auto;font:13px/1.6 Consolas,"Cascadia Mono",monospace;background:var(--sf2);color:var(--tx)}
#cbody .CodeMirror *:not(input){user-select:none}
#cmenubar{display:flex;gap:2px;padding:6px 8px 0;flex:none}
#cmenubar button{height:24px;box-shadow:none;background:transparent;color:var(--mu);font-weight:600}#cmenubar button:hover{background:var(--tint2);color:var(--ac-d)}
#cmenu{position:fixed;z-index:45;min-width:230px;padding:6px;border-radius:12px;background:var(--sf);box-shadow:0 12px 40px rgb(var(--ac-rgb) / .22),0 0 0 1px var(--bd)}
#cmenu button{display:flex;justify-content:space-between;align-items:center;gap:20px;width:100%;height:28px;box-shadow:none;background:transparent;text-align:left}
#cmenu button:hover{background:var(--tint)}#cmenu button:disabled{color:var(--dis);background:transparent;cursor:default}
#cmenu small{color:var(--mu2)}#cmenu hr{border:0;border-top:1px solid var(--bd2);margin:4px 0}
#cstat{flex:none;padding:3px 12px;font-size:11px;color:var(--mu);border-top:1px solid var(--bd2);white-space:pre;text-align:right;min-height:21px}
.cm-s-ov .CodeMirror-gutters{background:var(--sf);border-right:1px solid var(--bd2)}
.cm-s-ov .CodeMirror-linenumber{color:var(--mu2)}
.cm-s-ov .CodeMirror-cursor{border-left:2px solid var(--ac-d)}
.cm-s-ov .CodeMirror-selected,.cm-s-ov.CodeMirror-focused .CodeMirror-selected{background:rgb(var(--ac-rgb) / .24)}
.cm-s-ov .CodeMirror-activeline-background{background:var(--tint2)}
.cm-s-ov .CodeMirror-matchingbracket{color:inherit!important;outline:1px solid var(--ac)}
.cm-s-ov .CodeMirror-dialog{background:var(--sf);color:var(--tx);border-color:var(--bd)}
.cm-s-ov span.cm-keyword,.cm-s-ov span.cm-tag{color:var(--ac-d);font-weight:600}
.cm-s-ov span.cm-string,.cm-s-ov span.cm-string-2{color:#15803d}
.cm-s-ov span.cm-number,.cm-s-ov span.cm-atom{color:#b45309}
.cm-s-ov span.cm-comment{color:var(--mu2);font-style:italic}
.cm-s-ov span.cm-attribute,.cm-s-ov span.cm-property{color:#0e7490}
.cm-s-ov span.cm-def,.cm-s-ov span.cm-meta{color:#be185d}
.cm-s-ov span.cm-type,.cm-s-ov span.cm-variable-3{color:#1d4ed8}
.cm-s-ov span.cm-error{color:#dc2626}
:root[data-mode="dark"] .cm-s-ov span.cm-string,:root[data-mode="dark"] .cm-s-ov span.cm-string-2{color:#86efac}
:root[data-mode="dark"] .cm-s-ov span.cm-number,:root[data-mode="dark"] .cm-s-ov span.cm-atom{color:#fcd34d}
:root[data-mode="dark"] .cm-s-ov span.cm-attribute,:root[data-mode="dark"] .cm-s-ov span.cm-property{color:#67e8f9}
:root[data-mode="dark"] .cm-s-ov span.cm-def,:root[data-mode="dark"] .cm-s-ov span.cm-meta{color:#f9a8d4}
:root[data-mode="dark"] .cm-s-ov span.cm-type,:root[data-mode="dark"] .cm-s-ov span.cm-variable-3{color:#93c5fd}`;
    document.head.appendChild(st);
  }

  const MODE = f => {
    const e = path.extname(f).toLowerCase();
    return e == '.xml' || e == '.html' || e == '.svg' ? 'xml' : e == '.java' ? 'text/x-java' : e == '.kt' ? 'text/x-kotlin'
      : e == '.js' ? 'javascript' : e == '.json' ? 'application/json' : e == '.gradle' ? 'text/x-java' : e == '.properties' ? 'properties' : null;
  };

  /* ---------- tabs ---------- */
  const isDirty = t => t.doc.getValue() !== t.saved;
  const linked = () => tabs.find(t => t.file === S.file); // the tab of the layout shown in the phone preview
  function paint() {
    const bar = $('#ctabs'); bar.innerHTML = '';
    for (const t of tabs) {
      const d = document.createElement('div'); d.className = 'ctab' + (t == active ? ' on' : ''); d.title = t.file;
      d.innerHTML = '<span>' + esc(path.basename(t.file)) + '</span><i>' + (isDirty(t) ? '●' : '×') + '</i>';
      d.onclick = () => show(t);
      d.querySelector('i').onclick = e => { e.stopPropagation(); closeTab(t); };
      bar.appendChild(d);
    }
    bar.hidden = !tabs.length; $('#cempty').hidden = !!active;
    if (cm) cm.getWrapperElement().style.display = active ? '' : 'none';
    const note = $('#cnote'); note.style.display = active && active.bad ? 'block' : 'none';
    note.textContent = '⚠ The XML has an error. The preview shows the last valid version.';
    tree.querySelectorAll('.fr').forEach(r => r.classList.toggle('on', !!active && r.dataset.f === active.file));
    status();
  }
  function show(t) {
    active = t;
    if (cm.getDoc() !== t.doc) cm.swapDoc(t.doc);
    if (t.file !== S.file && layouts().includes(t.file)) switchScreen(t.file);
    paint(); setTimeout(() => { cm.refresh(); cm.focus(); }, 0);
  }
  function switchScreen(f) {
    // unsaved work that already lives in a tab is kept, so no question is needed
    if (linked() && !linked().bad) loadFile(f); else openScreen(f);
  }
  function openFile(f) {
    if (!CM) return msg('Editor not installed: npm install codemirror@5');
    let t = tabs.find(x => x.file === f);
    if (!t) {
      let buf;
      try { if (fs.statSync(f).size > 2e6) return msg('File is too large to edit: ' + path.basename(f)); buf = fs.readFileSync(f); }
      catch (e) { return msg('Could not open: ' + e.message); }
      if (buf.includes(0)) return msg('This is not a text file: ' + path.basename(f));
      const raw = buf.toString('utf8'), text = raw.replace(/\r\n/g, '\n');
      t = { file: f, saved: text, crlf: raw.includes('\r\n'), doc: CM.Doc(text, MODE(f)), bad: false, ser: null, timer: 0 };
      t.doc.on('change', (d, c) => { if (c.origin != 'setValue') typed(t); });
      tabs.push(t);
      if (f === S.file && S.doc) { t.ser = ser(); if (S.dirty) t.doc.setValue(designText()); }
    }
    show(t);
  }
  function closeTab(t) {
    if (isDirty(t)) {
      if (!confirm(path.basename(t.file) + ' has unsaved changes. Close without saving?')) return;
      if (t.file === S.file) { S.dirty = false; tabs.splice(tabs.indexOf(t), 1); loadFile(t.file); tabs.push(t); }
    }
    const i = tabs.indexOf(t); tabs.splice(i, 1); clearTimeout(t.timer);
    if (t == active) { active = null; if (tabs.length) return show(tabs[Math.max(0, i - 1)]); }
    paint();
  }

  /* ---------- keep the XML tab and the designer in step ---------- */
  const designText = () => { const t = ser(); return S.decl && !t.startsWith('<?xml') ? '<?xml version="1.0" encoding="utf-8"?>\n' + t : t; };
  function typed(t) { // code -> phone preview
    paint();
    if (t.file !== S.file) return;
    clearTimeout(t.timer); t.timer = setTimeout(() => apply(t), 300);
  }
  function apply(t) {
    clearTimeout(t.timer);
    if (t.file !== S.file) return;
    let d;
    try { d = parse(t.doc.getValue().replace(/^\s+/, '')); } catch (e) { t.bad = true; return paint(); }
    t.bad = false; S.doc = d; S.sel = null; S.undo = []; S.redo = []; S.dirty = isDirty(t); t.ser = ser();
    refresh(); paint();
  }
  function fromDesign() { // phone preview -> code
    const t = linked();
    if (loading || !t || t.bad || !S.doc) return; // opening a file is not a design change
    const now = ser();
    if (now === t.ser) return;
    t.ser = now;
    const pos = t.doc.getCursor(); t.doc.setValue(designText()); t.doc.setCursor(pos); paint();
  }

  /* ---------- reload from disk / save ---------- */
  function reload() { // files changed by the terminal, feature cards, etc.
    for (const t of tabs) {
      if (isDirty(t) || !exists(t.file)) continue;
      const text = read(t.file);
      if (text === t.saved) continue;
      t.saved = text; t.doc.setValue(text);
      if (t.file === S.file) apply(t);
    }
    paint();
  }
  function writeTab(t) {
    const text = t.doc.getValue();
    if (exists(t.file)) {
      if (read(t.file) !== t.saved && !confirm(path.basename(t.file) + ' was changed on disk. Overwrite it anyway?')) return false;
      backup(t.file);
    }
    fs.writeFileSync(t.file, t.crlf ? text.replace(/\n/g, '\r\n') : text);
    t.saved = text; return true;
  }
  const designSave = save;
  save = function () {
    const l = linked();
    if (l && l.timer) apply(l);
    if (l && l.bad && !confirm(path.basename(l.file) + ' contains invalid XML. Save it anyway?')) return false;
    try {
      for (const t of tabs) if (isDirty(t) && !writeTab(t)) return false;
    } catch (e) { alert('Save failed: ' + e.message); return false; }
    if (!l) { // the open layout has no code tab: the designer saves it as before
      if (S.file && S.doc && (S.dirty || S.bars || !on())) return designSave();
    } else {
      try { saveDrawables(); if (S.bars) saveBars(); } catch (e) { alert('Save failed: ' + e.message); return false; }
      S.dirty = false;
    }
    refresh(); health(); msg('✔ Saved'); return true;
  };
  $('#bsave').onclick = () => save();

  /* ---------- undo / redo / delete belong to the editor while in code mode ---------- */
  const u0 = undo, r0 = redo, d0 = del;
  undo = () => on() ? active && cm.undo() : u0();
  redo = () => on() ? active && cm.redo() : r0();
  del = () => { if (!on()) d0(); };
  $('#bundo').onclick = () => undo(); $('#bredo').onclick = () => redo();

  /* ---------- workspace tree ---------- */
  function drawTree() {
    const top = tree.parentElement.scrollTop; tree.innerHTML = '';
    if (!S.dir) return;
    const add = (dir, depth) => {
      let list; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
      list.sort((a, b) => b.isDirectory() - a.isDirectory() || a.name.localeCompare(b.name));
      for (const e of list) {
        if (e.isDirectory() && HIDE.includes(e.name)) continue;
        const p = path.join(dir, e.name), d = e.isDirectory(), r = document.createElement('div');
        r.className = 'fr' + (d ? ' dir' : '') + (active && active.file === p ? ' on' : ''); r.dataset.f = p; r.title = p;
        r.style.paddingLeft = (6 + depth * 12) + 'px';
        r.innerHTML = '<span class="tw">' + (d ? (open.has(p) ? '▾' : '▸') : '') + '</span>' + (d ? I_DIR : I_FILE) + '<span>' + esc(e.name) + '</span>';
        if (sel === p) r.classList.add('sel');
        r.onclick = () => { sel = p; if (!d) { openFile(p); return drawTree(); } if (!open.delete(p)) open.add(p); drawTree(); };
        const act = document.createElement('span'); act.className = 'act';
        for (const [icon, title, fn] of [[I_EDIT, 'Rename', renameItem], [I_TRASH, 'Delete', deleteItem]]) {
          const b = document.createElement('span'); b.innerHTML = icon; b.title = title;
          b.onclick = ev => { ev.stopPropagation(); fn(p); }; act.appendChild(b);
        }
        r.appendChild(act);
        tree.appendChild(r);
        if (d && open.has(p)) add(p, depth + 1);
      }
    };
    add(root(), 0); tree.parentElement.scrollTop = top;
  }

  /* ---------- new / rename / delete ---------- */
  const inside = (p, dir) => p === dir || p.startsWith(dir + path.sep);
  function ask(title, value, done) { // window.prompt() does not exist in Electron
    const bg = document.createElement('div'); bg.id = 'cask';
    bg.innerHTML = '<div><b></b><input type="text" spellcheck="false"><small></small><p><button>Cancel</button><button class="go">OK</button></p></div>';
    bg.querySelector('b').textContent = title;
    const inp = bg.querySelector('input'), [no, yes] = bg.querySelectorAll('button'), close = () => bg.remove();
    const go = () => { try { done(inp.value.trim()); close(); } catch (e) { bg.querySelector('small').textContent = e.message; } };
    no.onclick = close; yes.onclick = go;
    inp.onkeydown = e => { e.stopPropagation(); if (e.key == 'Enter') go(); if (e.key == 'Escape') close(); };
    inp.value = value; document.body.appendChild(bg); inp.focus();
    const dot = value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 ? dot : value.length);
  }
  function target(dir, name, old) {
    if (!name || name == '.' || name == '..' || /[\\/:*?"<>|]/.test(name)) throw new Error('Enter a valid name without \\ / : * ? " < > |');
    const p = path.join(dir, name);
    if (fs.existsSync(p) && !(old && p.toLowerCase() === old.toLowerCase())) throw new Error(name + ' already exists');
    return p;
  }
  function starter(file) { // initial content for a new file
    const name = path.basename(file, path.extname(file));
    if (file.endsWith('.java')) {
      const main = path.join(S.dir, 'oviora', 'java', 'MainActivity.java');
      const pkg = exists(main) && (/^\s*package\s+([\w.]+)\s*;/m.exec(rd(main)) || [])[1];
      return (pkg ? 'package ' + pkg + ';\n\n' : '') + 'public class ' + name + ' {\n}\n';
    }
    if (file.endsWith('.xml') && /^layout/.test(path.basename(path.dirname(file))))
      return '<?xml version="1.0" encoding="utf-8"?>\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"\n    android:orientation="vertical">\n</LinearLayout>\n';
    return '';
  }
  function drawScreens() { // keep the Screens panel in step with the layout files
    const el = $('#screens'); el.innerHTML = '';
    for (const f of layouts()) {
      const r = document.createElement('div'); r.className = 'ly scr'; r.dataset.f = f; r.textContent = path.basename(f);
      r.style.color = f == S.file ? 'var(--ac)' : ''; r.onclick = () => openScreen(f); el.appendChild(r);
    }
  }
  const changed = () => { drawScreens(); drawTree(); paint(); health(); };
  function newItem(isDir) {
    if (!S.dir) return;
    const dir = sel && fs.existsSync(sel) ? (fs.statSync(sel).isDirectory() ? sel : path.dirname(sel)) : root();
    ask('New ' + (isDir ? 'folder' : 'file') + ' in ' + (path.relative(root(), dir) || path.basename(dir)), '', name => {
      const p = target(dir, name);
      if (isDir) fs.mkdirSync(p); else fs.writeFileSync(p, starter(p), { flag: 'wx' });
      open.add(dir); sel = p; changed(); if (!isDir) openFile(p);
    });
  }
  function renameItem(old) {
    ask('Rename ' + path.basename(old), path.basename(old), name => {
      const p = target(path.dirname(old), name, old);
      if (p === old) return;
      fs.renameSync(old, p);
      const moved = f => inside(f, old) ? p + f.slice(old.length) : f;
      for (const t of tabs) { t.file = moved(t.file); t.doc.modeOption = MODE(t.file); }
      if (cm && active) { cm.setOption('mode', MODE(active.file)); active.doc = cm.getDoc(); }
      S.file = moved(S.file); sel = moved(sel || old);
      for (const d of [...open]) if (inside(d, old)) { open.delete(d); open.add(moved(d)); }
      changed(); msg('Renamed to ' + name);
    });
  }
  function deleteItem(p) {
    const dirty = tabs.some(t => inside(t.file, p) && isDirty(t));
    if (!confirm('Delete ' + path.basename(p) + '?' + (dirty ? '\nIts unsaved changes will be lost.' : '') + '\nA copy is kept in .oviora-studio-backups.')) return;
    try {
      const bin = path.join(S.dir, '.oviora-studio-backups', 'deleted-' + Date.now()); fs.mkdirSync(bin, { recursive: true });
      fs.renameSync(p, path.join(bin, path.basename(p)));
    } catch (e) { return alert('Delete failed: ' + e.message); }
    tabs = tabs.filter(t => !inside(t.file, p));
    if (active && !tabs.includes(active)) { active = null; if (tabs.length) { active = tabs[0]; cm.swapDoc(active.doc); } }
    if (S.file && inside(S.file, p)) {
      S.file = ''; S.doc = null; S.sel = null; S.dirty = false; S.undo = []; S.redo = [];
      const next = layouts()[0]; if (next) loadFile(next); else refresh();
    }
    sel = null; changed(); msg('Deleted ' + path.basename(p));
  }

  /* ---------- File / Edit / View menus and status line ---------- */
  const view = { wrap: false, size: 13 };
  try { Object.assign(view, JSON.parse(localStorage.getItem('codeView') || '{}')); } catch (e) {}
  function applyView() {
    if (!cm) return;
    cm.setOption('lineWrapping', view.wrap); cm.getWrapperElement().style.fontSize = view.size + 'px'; cm.refresh();
    try { localStorage.setItem('codeView', JSON.stringify(view)); } catch (e) {}
  }
  const zoomText = d => { view.size = Math.min(24, Math.max(10, view.size + d)); applyView(); };
  function status() {
    const el = $('#cstat');
    if (!active || !cm) return void (el.textContent = '');
    const p = cm.getCursor(), m = cm.getMode().name;
    el.textContent = 'Ln ' + (p.line + 1) + ', Col ' + (p.ch + 1) + '   ' + (m == 'clike' ? 'Java' : m == 'null' ? 'Plain text' : m.toUpperCase()) + '   ' + (active.crlf ? 'CRLF' : 'LF');
  }
  function saveOne(t) {
    if (!t) return;
    if (t.file === S.file) return save(); // the layout on screen also has shapes and bar colours to write
    try { if (isDirty(t) && writeTab(t)) { paint(); health(); msg('✔ Saved: ' + t.file); } } catch (e) { alert('Save failed: ' + e.message); }
  }
  function saveAs() {
    const t = active; if (!t) return;
    ask('Save As (path inside the project)', path.relative(root(), t.file), name => {
      const p = path.resolve(root(), name);
      if (!name || !inside(p, root()) || p === root()) throw new Error('Choose a path inside the project');
      if (fs.existsSync(p)) throw new Error('A file with this name already exists');
      const text = t.doc.getValue(), wasLayout = t.file === S.file;
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, t.crlf ? text.replace(/\n/g, '\r\n') : text, { flag: 'wx' });
      tabs.splice(tabs.indexOf(t), 1); active = null;
      if (wasLayout) { S.dirty = false; loadFile(t.file); } // the original stays as it was on disk
      open.add(path.dirname(p)); sel = p; changed(); openFile(p);
    });
  }
  function revert() {
    const t = active; if (!t || !exists(t.file)) return;
    if (isDirty(t) && !confirm('Discard unsaved changes in ' + path.basename(t.file) + '?')) return;
    t.saved = read(t.file); t.doc.setValue(t.saved);
    if (t.file === S.file) apply(t);
    paint();
  }
  function closeAll() { for (const t of [...tabs]) if (tabs.includes(t)) closeTab(t); }
  function goLine() {
    if (!active) return;
    ask('Go to line (1 - ' + cm.lineCount() + ')', '', v => {
      const n = parseInt(v, 10);
      if (!(n >= 1 && n <= cm.lineCount())) throw new Error('Enter a line number in range');
      cm.setCursor(n - 1, 0); cm.scrollIntoView(null, 120); setTimeout(() => cm.focus(), 0);
    });
  }
  const clip = fn => async () => { try { await fn(); } catch (e) { msg('Clipboard is not available: ' + e.message); } cm.focus(); };
  const run = name => () => { cm.focus(); cm.execCommand(name); };
  const MENUS = {
    File: [['New File', '', () => newItem(false)], ['New Folder', '', () => newItem(true)], null,
      ['Save', '', () => saveOne(active), 1], ['Save As...', 'Ctrl+Shift+S', saveAs, 1], ['Save All', 'Ctrl+S', () => save()], ['Revert File', '', revert, 1], null,
      ['Close File', 'Ctrl+W', () => closeTab(active), 1], ['Close All', '', closeAll, 1]],
    Edit: [['Undo', 'Ctrl+Z', () => cm.undo(), 1], ['Redo', 'Ctrl+Y', () => cm.redo(), 1], null,
      ['Cut', 'Ctrl+X', clip(async () => { await navigator.clipboard.writeText(cm.getSelection()); cm.replaceSelection(''); }), 1],
      ['Copy', 'Ctrl+C', clip(() => navigator.clipboard.writeText(cm.getSelection())), 1],
      ['Paste', 'Ctrl+V', clip(async () => cm.replaceSelection(await navigator.clipboard.readText())), 1],
      ['Select All', 'Ctrl+A', run('selectAll'), 1], null,
      ['Find', 'Ctrl+F', run('findPersistent'), 1], ['Replace', 'Ctrl+H', run('replace'), 1], ['Go to Line', 'Ctrl+G', goLine, 1], null,
      ['Toggle Comment', 'Ctrl+/', run('toggleComment'), 1],
      ['Re-indent File', '', () => cm.operation(() => { for (let i = 0; i < cm.lineCount(); i++) cm.indentLine(i, 'smart'); }), 1]],
    View: [['Toggle Word Wrap', '', () => { view.wrap = !view.wrap; applyView(); }], ['Bigger Text', 'Ctrl+=', () => zoomText(1)], ['Smaller Text', 'Ctrl+-', () => zoomText(-1)]]
  };
  const closeMenu = () => { const m = $('#cmenu'); if (m) m.remove(); };
  function menus() {
    for (const name in MENUS) {
      const b = document.createElement('button'); b.textContent = name;
      b.onclick = () => {
        const was = $('#cmenu') && $('#cmenu').dataset.n; closeMenu(); if (was == name) return;
        const m = document.createElement('div'), r = b.getBoundingClientRect(); m.id = 'cmenu'; m.dataset.n = name;
        m.style.left = r.left + 'px'; m.style.top = (r.bottom + 4) + 'px';
        for (const it of MENUS[name]) {
          if (!it) { m.appendChild(document.createElement('hr')); continue; }
          const [label, key, fn, needsFile] = it, x = document.createElement('button');
          x.innerHTML = '<span></span><small></small>'; x.firstChild.textContent = label; x.lastChild.textContent = key;
          x.disabled = !!needsFile && !active; x.onclick = () => { closeMenu(); fn(); }; m.appendChild(x);
        }
        document.body.appendChild(m);
      };
      $('#cmenubar').appendChild(b);
    }
    document.addEventListener('mousedown', e => { if (!e.target.closest('#cmenu,#cmenubar')) closeMenu(); });
    // capture phase: handle these before the designer's own Ctrl+S handler sees them
    document.addEventListener('keydown', e => {
      if (e.key == 'Escape') closeMenu();
      if (!on() || main.classList.contains('tool') || !e.ctrlKey || $('#cask')) return;
      const k = e.key.toLowerCase();
      const fn = k == 's' && e.shiftKey ? saveAs : k == 'w' ? () => active && closeTab(active) : k == 'g' ? goLine
        : k == 'h' ? () => active && run('replace')() : k == '=' || k == '+' ? () => zoomText(1) : k == '-' ? () => zoomText(-1) : null;
      if (fn) { e.preventDefault(); e.stopImmediatePropagation(); fn(); }
    }, true);
  }

  /* ---------- wrap existing app functions ---------- */
  const refresh0 = refresh;
  refresh = function () { refresh0(); fromDesign(); };
  const load0 = loadFile;
  loadFile = function (f) {
    loading = true; try { load0(f); } finally { loading = false; }
    const t = linked();
    if (t) { if (isDirty(t)) apply(t); else { t.ser = S.doc && ser(); t.bad = false; } }
  };
  const health0 = health;
  health = function () { health0.apply(this, arguments); reload(); if (on()) drawTree(); };
  const project0 = openProject;
  openProject = function (dir) {
    if (tabs.some(isDirty) && !confirm('You have unsaved code changes. Switch projects without saving?')) return;
    tabs = []; active = null; sel = null; open.clear();
    project0(dir);
    for (const d of [['oviora'], ['oviora', 'java'], ['oviora', 'layout']]) open.add(path.join(root(), ...d));
    drawTree(); paint();
  };

  /* ---------- switching between Design and Code ---------- */
  function mode() {
    const code = !panel.hidden;
    if (code === on()) return;
    if (code) lastZoom = zoom;
    main.classList.toggle('code', code);
    if (code) { reload(); drawTree(); paint(); setTimeout(() => { fit(); if (cm) cm.refresh(); }, 0); }
    else { if (linked() && linked().timer) apply(linked()); setZoom(lastZoom); }
  }

  addStyles();
  if (CM) {
    cm = CM($('#cbody'), {
      theme: 'ov', lineNumbers: true, indentUnit: 4, tabSize: 4, matchBrackets: true, autoCloseBrackets: true,
      autoCloseTags: true, styleActiveLine: true,
      extraKeys: { 'Ctrl-/': 'toggleComment', 'Ctrl-F': 'findPersistent', Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('    ') }
    });
    new ResizeObserver(() => cm.refresh()).observe($('#cbody'));
    cm.on('cursorActivity', status); cm.on('swapDoc', status);
    applyView();
  }
  $('#cempty').textContent = CM ? 'Select a file from the Workspace to start editing'
    : 'The code editor is not installed.\nRun this in the Studio folder: npm install codemirror@5\nThen restart Studio.\n(' + loadErr + ')';
  menus();
  // used by the Build and Resources views (tools.js)
  window.OvCode = {
    isDirty: f => tabs.some(t => t.file === f && isDirty(t)),
    goto(file, line) {
      openFile(file);
      if (!cm || !active || active.file !== file) return;
      setTimeout(() => { const n = Math.max(0, Math.min(line - 1, cm.lineCount() - 1)); cm.setCursor(n, 0); cm.scrollIntoView(null, 120); cm.focus(); }, 30);
    }
  };
  // the logo above the Design button opens the File menu
  const logo = $('#rlogo');
  logo.title = 'File menu';
  logo.style.cssText += ';cursor:pointer;-webkit-app-region:no-drag'; // a drag area would swallow the click
  logo.onclick = () => {
    if (!S.dir) return msg('Open a project first');
    if (!on() || main.classList.contains('tool')) document.querySelector('#rail [data-p="code"]').click();
    setTimeout(() => {
      closeMenu(); $('#cmenubar button').click();
      const m = $('#cmenu'), r = logo.getBoundingClientRect();
      if (m) { m.style.left = (r.right + 6) + 'px'; m.style.top = r.top + 'px'; }
    }, 50);
  };
  $('#fnew').onclick = () => newItem(false);
  $('#fdir').onclick = () => newItem(true);
  $('#frefresh').onclick = () => { reload(); drawTree(); };
  new MutationObserver(mode).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('focus', () => { if (on()) { reload(); drawTree(); } });
  window.addEventListener('beforeunload', e => { if (tabs.some(isDirty) && !confirm('You have unsaved code changes. Close anyway?')) e.returnValue = false; });
  paint();
})();
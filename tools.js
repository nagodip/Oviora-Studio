/* ===== Top bar views: Resources, Build, Logcat ===== */
(() => {
  const main = $('#main');
  const view = document.createElement('div'); view.id = 'tview'; main.appendChild(view);
  const st = document.createElement('style');
  st.textContent = `
#tview{display:none}
#main.tool{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr)}
#main.tool>*{display:none!important}
#main.tool>#tview{display:flex!important;flex-direction:column;grid-column:1;grid-row:1;min-height:0;background:var(--sf);border-radius:16px;box-shadow:0 0 0 1px var(--bd);overflow:hidden}
.tpage{display:none;flex-direction:column;gap:10px;flex:1;min-height:0;padding:14px}.tpage.on{display:flex}
.tbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tbar b{font-size:14px;margin-right:6px}.tbar .grow{flex:1}
.tbar .go{background:var(--ac);color:var(--on-ac)}
.tlog{flex:1;min-height:0;overflow:auto;margin:0;padding:10px 12px;background:var(--sf2);border-radius:10px;box-shadow:inset 0 0 0 1px var(--bd2);font:12px/1.55 Consolas,"Cascadia Mono",monospace;white-space:pre-wrap;word-break:break-word;user-select:text}
.tlog *{user-select:text}.tlog .E,.tlog .F{color:#dc2626}.tlog .W{color:#d97706}.tlog .I{color:#16a34a}.tlog .D,.tlog .V{color:var(--mu)}
#problems{max-height:35%;overflow:auto;flex:none}
.prob{padding:6px 10px;margin:3px 0;border-radius:8px;background:var(--bg);cursor:pointer}.prob:hover{background:var(--tint)}
.prob b{color:#dc2626;margin-right:8px}.prob.warning b{color:#d97706}
#rescols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;flex:1;min-height:0}
#rescols section>b{display:block;margin-bottom:6px}
#rescols section{overflow:auto;background:var(--sf2);border-radius:12px;padding:10px;box-shadow:inset 0 0 0 1px var(--bd2)}
.rrow{display:flex;align-items:center;gap:6px;margin:5px 0}.rrow label{width:36%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mu)}
.rrow input[type=text]{flex:1;min-width:0}.rrow i{width:22px;height:22px;flex:none;border-radius:6px;box-shadow:0 0 0 1px var(--bd)}
.rrow img{width:36px;height:36px;object-fit:contain;background:var(--bg);border-radius:6px}.rrow span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.radd{display:flex;gap:6px;margin-top:10px}.radd input{min-width:0;flex:1}`;
  document.head.appendChild(st);

  const h = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const button = (text, fn, cls) => { const b = h('button', text, cls); b.onclick = fn; return b; };
  const bar = (title, ...items) => { const d = h('div', null, 'tbar'); d.append(h('b', title), ...items); return d; };
  const root = () => projRoot();
  const pages = {};
  for (const k of ['res', 'build', 'log']) { pages[k] = h('div', null, 'tpage'); view.appendChild(pages[k]); }
  let current = 'design';

  function go(v) {
    if (v != 'design' && !S.dir) return msg('Open a project first');
    current = v; main.classList.toggle('tool', v != 'design');
    for (const k in pages) pages[k].classList.toggle('on', k == v);
    document.querySelectorAll('.nav [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v == v));
    if (v == 'res') drawRes();
    if (v == 'design') setTimeout(() => { if (main.classList.contains('code')) fit(); }, 0);
  }
  document.querySelectorAll('.nav [data-v]').forEach(b => b.onclick = () => go(b.dataset.v));
  document.querySelectorAll('#rail .rb[data-p]').forEach(b => b.addEventListener('click', () => {
    if (current != 'design') { go('design'); setTimeout(() => { if (main.classList.contains('closed')) b.click(); }, 0); }
  }));
  // keys must not edit the hidden design while another view is open
  const d0 = del, u0 = undo, r0 = redo;
  del = () => { if (current == 'design') d0(); };
  undo = () => { if (current == 'design') u0(); };
  redo = () => { if (current == 'design') r0(); };

  function kill(c) {
    if (!c) return;
    if (process.platform == 'win32') cp.exec('taskkill /pid ' + c.pid + ' /t /f'); else try { process.kill(-c.pid); } catch (e) { c.kill(); }
  }
  function addLine(box, text, cls) {
    const end = box.scrollTop + box.clientHeight >= box.scrollHeight - 40;
    box.appendChild(h('div', text, cls));
    while (box.childElementCount > 3000) box.firstChild.remove();
    if (end) box.scrollTop = box.scrollHeight;
  }
  function lines(stream, fn) { // whole lines only, even when output arrives in pieces
    let rest = '';
    stream.setEncoding('utf8');
    stream.on('data', x => { const l = (rest + x).split(/\r?\n/); rest = l.pop(); l.forEach(fn); });
    stream.on('end', () => { if (rest) fn(rest); });
  }

  /* ---------- Build ---------- */
  let proc = null, apk = null;
  const out = h('pre', null, 'tlog'), problems = h('div'), state = h('span'); problems.id = 'problems';
  const bBuild = button('Build APK', () => build('build'), 'go'), bRun = button('Build & Run', () => build('br'));
  const bStop = button('Stop', () => kill(proc)), bApk = button('Show APK', () => require('electron').shell.showItemInFolder(apk));
  bStop.disabled = bApk.disabled = true;
  pages.build.append(bar('Build', bBuild, bRun, bStop, bApk, h('span', null, 'grow'), state), problems, out);

  function findApk(dir, since, best = { t: 0, f: null }, depth = 0) {
    let l = []; try { l = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return best; }
    for (const e of l) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth < 7 && !['.git', 'node_modules', '.oviora-studio-backups'].includes(e.name)) findApk(p, since, best, depth + 1); }
      else if (e.name.endsWith('.apk')) { const t = fs.statSync(p).mtimeMs; if (t >= since && t > best.t) { best.t = t; best.f = p; } }
    }
    return best;
  }
  function source(file) { // prefer the file you edit (oviora/) over a generated copy
    const own = walk(path.join(root(), 'oviora'), f => path.basename(f) == path.basename(file));
    const full = path.resolve(root(), file);
    if (own.includes(full)) return full;
    return own[0] || (fs.existsSync(full) ? full : null);
  }
  const PROBLEM = /((?:[A-Za-z]:)?[^:\n"']+\.(?:java|xml)):(\d+):(?:\d+:)?\s*(?:(error|warning):)?\s*(.*)$/i;
  function problem(line) {
    const m = PROBLEM.exec(line.replace(/\x1b\[[0-9;]*m/g, ''));
    if (!m) return;
    const file = source(m[1].trim()); if (!file) return;
    const kind = (m[3] || 'error').toLowerCase(), d = h('div', null, 'prob ' + kind);
    d.append(h('b', kind), h('span', path.basename(file) + ':' + m[2] + '  ' + m[4]));
    d.onclick = () => { document.querySelector('#rail [data-p="code"]').click(); if (main.classList.contains('closed')) main.classList.remove('closed'); setTimeout(() => window.OvCode.goto(file, +m[2]), 50); };
    problems.appendChild(d);
  }
  function build(cmd) {
    if (proc || !save()) return;
    out.textContent = ''; problems.textContent = ''; apk = null; bApk.disabled = true;
    const since = Date.now() - 2000, started = Date.now();
    addLine(out, '> oviora ' + cmd);
    proc = cp.spawn('oviora ' + cmd + ' --plain', [], { cwd: root(), shell: true, detached: process.platform != 'win32' });
    proc.stdin.end(); bBuild.disabled = bRun.disabled = true; bStop.disabled = false; state.textContent = 'Building...';
    const on = l => { addLine(out, l.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')); problem(l); };
    lines(proc.stdout, on); lines(proc.stderr, on);
    proc.on('error', e => addLine(out, 'Could not start: ' + e.message, 'E'));
    proc.on('close', code => {
      proc = null; bBuild.disabled = bRun.disabled = false; bStop.disabled = true;
      const secs = Math.round((Date.now() - started) / 1000);
      state.textContent = code === 0 ? '✔ Finished in ' + secs + 's' : '✖ Failed (code ' + code + ')';
      if (code === 0) { apk = findApk(root(), since).f; bApk.disabled = !apk; if (apk) addLine(out, 'APK: ' + apk, 'I'); }
      msg('Build: ' + state.textContent);
    });
  }

  /* ---------- Resources ---------- */
  const NAME = /^[a-z][a-z0-9_]*$/;
  const valuesFile = kind => walk(src(), f => new RegExp('[\\\\/]values[\\\\/]' + kind + 's\\.xml$').test(f))[0] || path.join(src(), 'values', kind + 's.xml');
  const decode = v => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\\(['"])/g, '$1');
  const encode = v => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/(['"])/g, '\\$1');
  const entry = (kind, name) => new RegExp('(<' + kind + '\\s+name="' + name + '"[^>]*>)([^<]*)(</' + kind + '>)');
  function writeValues(kind, change) {
    const f = valuesFile(kind);
    if (window.OvCode.isDirty(f)) return alert('Save ' + path.basename(f) + ' in the code editor first.');
    const old = fs.existsSync(f) ? rd(f) : '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
    const next = change(old);
    if (next === old) return;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (fs.existsSync(f)) backup(f);
    fs.writeFileSync(f, next);
    reloadRes(); msg('✔ Saved: ' + path.basename(f));
  }
  function reloadRes() {
    const pending = S.newDrawables; loadRes(); S.newDrawables = pending; // keep shapes that are not saved yet
    refresh(); health(); drawRes();
  }
  const validColor = v => /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v);
  function used(kind, name) {
    const rx = new RegExp('(@' + kind + '/|R\\.' + kind + '\\.)' + name + '\\b');
    return walk(src(), f => /\.(xml|java)$/.test(f)).some(f => rx.test(rd(f)));
  }
  const confirmDelete = (kind, name) => confirm('Delete ' + name + '?' + (used(kind, name) ? '\nIt is still used in the project, so the build may fail.' : ''));
  function valueSection(kind, title) {
    const box = h('section'); box.appendChild(h('b', title));
    const f = valuesFile(kind), text = fs.existsSync(f) ? rd(f) : '';
    const rx = new RegExp('<' + kind + '\\s+name="([\\w.]+)"[^>]*>([^<]*)</' + kind + '>', 'g');
    for (let m; (m = rx.exec(text));) {
      const [, name, raw] = m, row = h('div', null, 'rrow'), label = h('label', name); label.title = name;
      const inp = h('input'); inp.type = 'text'; inp.value = kind == 'string' ? decode(raw) : raw.trim();
      inp.onchange = () => {
        if (kind == 'color' && !validColor(inp.value.trim())) return alert('Use a colour like #RRGGBB or #AARRGGBB');
        const v = kind == 'string' ? encode(inp.value) : inp.value.trim();
        writeValues(kind, t => t.replace(entry(kind, name), (a, o, x, c) => o + v + c));
      };
      row.appendChild(label);
      if (kind == 'color') { const sw = h('i'); sw.style.background = css(raw.trim()) || 'transparent'; row.appendChild(sw); }
      row.append(inp, button('✕', () => { if (confirmDelete(kind, name)) writeValues(kind, t => t.replace(new RegExp('[ \\t]*' + entry(kind, name).source + '\\r?\\n?'), '')); }));
      box.appendChild(row);
    }
    const add = h('div', null, 'radd'), n = h('input'), v = h('input');
    n.type = v.type = 'text'; n.placeholder = 'name'; v.placeholder = kind == 'color' ? '#7C3AED' : 'text';
    add.append(n, v, button('Add', () => {
      const name = n.value.trim(), val = v.value.trim();
      if (!NAME.test(name)) return alert('Name: small letters, digits and _ only, starting with a letter');
      if (kind == 'color' && !validColor(val)) return alert('Use a colour like #RRGGBB or #AARRGGBB');
      writeValues(kind, t => {
        if (entry(kind, name).test(t)) { alert(name + ' already exists'); return t; }
        const line = '    <' + kind + ' name="' + name + '">' + (kind == 'string' ? encode(val) : val) + '</' + kind + '>\n';
        if (t.includes('</resources>')) return t.replace('</resources>', () => line + '</resources>');
        alert('No </resources> tag found in ' + kind + 's.xml'); return t;
      });
    }));
    box.appendChild(add); return box;
  }
  function imageSection() {
    const box = h('section'); box.appendChild(h('b', 'Images'));
    for (const f of walk(src(), f => /[\\/](images|drawable[^\\/]*)[\\/][^\\/]+\.(png|jpe?g|webp|gif)$/i.test(f))) {
      const row = h('div', null, 'rrow'), img = h('img'), name = path.basename(f, path.extname(f));
      img.src = require('url').pathToFileURL(f).href;
      row.append(img, h('span', path.basename(f)), button('✕', () => {
        if (!confirmDelete('drawable', name)) return;
        const bin = path.join(S.dir, '.oviora-studio-backups', 'deleted-' + Date.now()); fs.mkdirSync(bin, { recursive: true });
        fs.renameSync(f, path.join(bin, path.basename(f))); reloadRes();
      }));
      box.appendChild(row);
    }
    const inp = h('input'); inp.type = 'file'; inp.accept = '.png,.jpg,.jpeg,.webp,.gif'; inp.hidden = true;
    inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      const ext = path.extname(file.name).toLowerCase();
      const base = 'img_' + (path.basename(file.name, path.extname(file.name)).toLowerCase().replace(/[^a-z0-9_]+/g, '_').slice(0, 30) || 'photo');
      try {
        const dir = drawDir(); fs.mkdirSync(dir, { recursive: true });
        let name = base, i = 1;
        while (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.xml'].some(e => fs.existsSync(path.join(dir, name + e)))) name = base + '_' + i++;
        fs.writeFileSync(path.join(dir, name + ext), Buffer.from(await file.arrayBuffer()));
        reloadRes(); msg('Image added: @drawable/' + name);
      } catch (e) { alert('Could not add the image: ' + e.message); }
    };
    box.append(inp, button('Add image', () => inp.click()));
    return box;
  }
  function drawRes() {
    const cols = h('div'); cols.id = 'rescols';
    const old = [...pages.res.querySelectorAll('section')].map(s => s.scrollTop);
    cols.append(valueSection('color', 'Colors'), valueSection('string', 'Strings'), imageSection());
    pages.res.replaceChildren(bar('Resources', h('span', null, 'grow'), button('Refresh', drawRes)), cols);
    cols.querySelectorAll('section').forEach((s, i) => s.scrollTop = old[i] || 0);
  }

  /* ---------- Logcat ---------- */
  let logp = null, pids = [], timer = null;
  const logbox = h('pre', null, 'tlog'), level = h('select'), find = h('input'), only = h('input'), label = h('label');
  for (const [v, t] of [['V', 'Verbose'], ['D', 'Debug'], ['I', 'Info'], ['W', 'Warning'], ['E', 'Error']]) { const o = h('option', t); o.value = v; level.appendChild(o); }
  find.type = 'text'; find.placeholder = 'Filter text'; only.type = 'checkbox'; only.checked = true; label.append(only, ' This app only');
  const lStart = button('Start', startLog, 'go'), lStop = button('Stop', () => kill(logp));
  lStop.disabled = true;
  pages.log.append(bar('Logcat', lStart, lStop, button('Clear', () => logbox.textContent = ''), level, find, label), logbox);

  function adb() {
    const exe = process.platform == 'win32' ? 'adb.exe' : 'adb';
    for (const d of [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk')]) {
      if (d && fs.existsSync(path.join(d, 'platform-tools', exe))) return path.join(d, 'platform-tools', exe);
    }
    return 'adb';
  }
  const pkg = () => { try { return (/^\s*package\s+([\w.]+)\s*;/m.exec(rd(path.join(root(), 'oviora', 'java', 'MainActivity.java'))) || [])[1]; } catch (e) { return null; } };
  const levelOf = l => (/^([VDIWEF])\//.exec(l) || [])[1];
  function visible(text, lv, pid) {
    const order = 'VDIWEF';
    if (order.indexOf(lv) < order.indexOf(level.value)) return false;
    if (only.checked && !pids.includes(pid)) return false;
    return !find.value || text.toLowerCase().includes(find.value.toLowerCase());
  }
  let all = []; // kept so that changing a filter also applies to older lines
  function show(x) { if (visible(x.text, x.lv, x.pid)) addLine(logbox, x.text, x.lv); }
  function redraw() { logbox.textContent = ''; all.forEach(show); }
  level.onchange = only.onchange = find.oninput = redraw;
  function startLog() {
    if (logp) return;
    const tool = adb(), name = pkg();
    all = []; pids = []; logbox.textContent = '';
    only.disabled = !name; if (!name) only.checked = false;
    const pidof = () => name && cp.execFile(tool, ['shell', 'pidof', name], (e, o) => {
      // pids of earlier runs stay in the list, so the crash that closed the app is still shown
      const fresh = String(o || '').trim().split(/\s+/).filter(p => p && !pids.includes(p));
      if (fresh.length) { pids.push(...fresh); redraw(); }
    });
    pidof(); timer = setInterval(pidof, 1500);
    logp = cp.spawn(tool, ['logcat', '-v', 'brief', '-T', '300'], { detached: process.platform != 'win32' });
    lStart.disabled = true; lStop.disabled = false;
    lines(logp.stdout, l => {
      const x = { text: l, lv: levelOf(l) || 'I', pid: (/\(\s*(\d+)\):/.exec(l) || [])[1] };
      all.push(x); if (all.length > 5000) all.shift();
      show(x);
    });
    lines(logp.stderr, l => addLine(logbox, l, 'E'));
    logp.on('error', e => addLine(logbox, 'adb was not found. Install Android platform-tools, or set ANDROID_HOME. (' + e.message + ')', 'E'));
    logp.on('close', () => { logp = null; clearInterval(timer); lStart.disabled = false; lStop.disabled = true; });
  }
  window.addEventListener('beforeunload', () => { clearInterval(timer); kill(logp); kill(proc); });

  const project0 = openProject;
  openProject = function (dir) {
    kill(logp); kill(proc); out.textContent = ''; problems.textContent = ''; state.textContent = ''; logbox.textContent = ''; apk = null; bApk.disabled = true;
    go('design'); project0(dir);
  };
})();
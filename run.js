const log = (t, add) => { $('#log').textContent = add ? $('#log').textContent + t : t; };
$('#bnew').onclick = () => { $('#s2').hidden = false; };
$('#bopen').onclick = async () => { const d = await ipcRenderer.invoke('pick-folder'); if (d) openProject(d); };
$('#bpar').onclick = async () => { const d = await ipcRenderer.invoke('pick-folder'); if (d) { S.parent = d; $('#ppar').textContent = d; } };
$('#create').onclick = () => {
  const n = $('#pn').value.trim();
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(n) || !S.parent) return log('Enter a name (letters/numbers) and choose a folder first.');
  log('oviora create ' + n + ' ...\n');
  const c = cp.spawn('oviora', ['create', n], { cwd: S.parent, shell: true }), o = x => log(x.toString(), 1);
  c.stdout.on('data', o); c.stderr.on('data', o);
  c.on('close', code => {
    const p = path.join(S.parent, n);
    if (code === 0 && fs.existsSync(p)) { ovLog('oviora create ' + n); openProject(p); } else log('\nCreate failed (code ' + code + '). Folder: ' + p, 1);
  });
};
$('#dev').onchange = draw; $('#rot').onclick = () => { S.land = !S.land; draw(); };
$('#zin').onclick = () => setZoom(zoom + .1); $('#zout').onclick = () => setZoom(zoom - .1); $('#zfit').onclick = fit;
$('#stage').addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); setZoom(zoom - Math.sign(e.deltaY) * .1); } }, { passive: false });
const BARS = [['#csb', 'statusBarColor'], ['#cnb', 'navigationBarColor']];
const styleFile = () => walk(src(), f => /[\\/]values[\\/](styles|themes)\.xml$/.test(f))[0];
for (const id of ['csb', 'cnb']) $('#' + id).oninput = () => { S.bars = true; applyDevice(); $('#bsave .t').textContent = 'Save •'; };
for (const id of ['navt']) { const el = $('#' + id); try { el.value = localStorage.getItem(id) || el.value; } catch (e) {} el.oninput = () => { localStorage.setItem(id, el.value); applyDevice(); }; }
const tick = () => $('#clock').textContent = new Date().toTimeString().slice(0, 5); tick(); setInterval(tick, 10000);
/* ===== Terminal dock: Run output + a real command line (Terminal button in the left rail) ===== */
const T = { cwd: null, root: null, proc: null, hist: [], hi: 0, h: 240, prevH: 0 };
try { T.h = parseInt(localStorage.getItem('termH')) || 240; } catch (e) {}
// Real terminal = xterm.js (screen) + node-pty (a real PowerShell/bash behind it). Falls back to the simple terminal if not installed.
let PTY = null, XTERM = null, FITA = null;
try {
  const a = ipcRenderer.sendSync('pty-available'); if (!a.ok) throw new Error(a.err || 'node-pty missing (main process)');
  PTY = true; XTERM = require('@xterm/xterm'); FITA = require('@xterm/addon-fit');
} catch (e) { T.perr = String(e.message || e).split('\n')[0]; }
// the shell itself runs in main.js; here we only talk to it through IPC
const PTYS = new Map();   // pty id -> tab
const TABS = []; let tabSeq = 0;
const cur = () => TABS.find(t => t.on);
ipcRenderer.on('pty-data', (e, id, d) => {
  const t = PTYS.get(id); if (t && t.term) t.term.write(d);
  // Bridge opened from Studio: once it says it is in chat mode, hand the AI the project context (one line, sent once)
  if (t && t.kind == 'bridge' && t.ctxLine && !t.ctxSent) {
    t.ctxBuf = (t.ctxBuf + d).slice(-4000);
    if (/chat mode/i.test(t.ctxBuf.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''))) {
      t.ctxSent = true;
      setTimeout(() => { try { if (t.pty) t.pty.write(t.ctxLine + '\r'); } catch (x) {} }, 700);
    }
  }
});
ipcRenderer.on('pty-exit', (e, id, code) => {
  const t = PTYS.get(id); PTYS.delete(id);
  if (t && t.pty && t.pty.id === id) { t.pty = null; t.dead = true; if (t.term) t.term.write('\r\n\x1b[33m[' + t.name + ' closed (exit ' + code + ') - press any key to start it again]\x1b[0m\r\n'); }
});
const REALX = !!(PTY && XTERM && FITA), WIN = process.platform == 'win32';
const RT = () => REALX && !T.broken;
const SHELL = WIN ? ['powershell.exe', ['-NoLogo', '-ExecutionPolicy', 'Bypass']] : [process.env.SHELL || 'bash', []];
const SHNAME = WIN ? 'PowerShell' : path.basename(SHELL[0]);
const psq = x => "'" + String(x).replace(/'/g, "''") + "'", shq = x => "'" + String(x).replace(/'/g, "'\\''") + "'";
const cdLine = r => WIN ? 'Set-Location -LiteralPath ' + psq(r) : 'cd ' + shq(r);
function fitTerm() { const t = cur(); if (!t || $('#term').hidden) return; requestAnimationFrame(() => { try { t.fa.fit(); } catch (e) {} }); }
// ---------- Bridge context: tells the AI where it is and what this Oviora project looks like ----------
const AUTO_CTX = true;   // false = never auto-send the context message into the Bridge chat
let BRIDGE_LINE = '';
const OVI_LOG = [];   // oviora commands run from Studio this session
const ovLog = l => { OVI_LOG.push(new Date().toTimeString().slice(0, 5) + '  ' + l); if (OVI_LOG.length > 30) OVI_LOG.shift(); };
function bridgeContext(root) {
  const ex = p => { try { return fs.existsSync(p); } catch (e) { return false; } };
  const ls = p => { try { return fs.readdirSync(p); } catch (e) { return []; } };
  const yn = b => b ? 'yes' : 'NO';
  let cfg = null; try { cfg = JSON.parse(fs.readFileSync(path.join(root, 'oviora.config.json'), 'utf8')); } catch (e) {}
  const name = (cfg && cfg.appName) || path.basename(root);
  const ws = path.join(root, 'oviora'), apk = path.join(root, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  const logs = ls(path.join(root, '.oviora', 'logs')).sort();
  let apkLine = 'NO (not built yet - run: oviora build)';
  try { const s = fs.statSync(apk); apkLine = 'yes (' + (s.size / 1048576).toFixed(1) + ' MB, built ' + s.mtime.toLocaleString() + ')'; } catch (e) {}
  const files = d => { const a = ls(path.join(ws, d)); return a.length ? a.join(', ') : '(empty)'; };
  const L = [];
  L.push('# Oviora project context (auto-generated by Oviora Studio, ' + new Date().toLocaleString() + ')');
  L.push('You are inside an Oviora project opened in Oviora Studio. Work only inside this project folder.');
  L.push('');
  L.push('## STRICT RULES (read first)');
  L.push('- Run Oviora ONLY as `oviora <command>` from the project folder below (the terminal already starts there).');
  L.push('- NEVER run node, npm, npx, gradle, gradlew, adb, java or sdkmanager yourself, and NEVER run .js files of Oviora. Oviora runs these tools internally; running them by hand fails with "not found" or missing dependencies.');
  L.push('- NEVER cd into node_modules, the Oviora install folder, or any folder outside this project.');
  L.push('- If a command fails: run `oviora doctor` / `oviora status` and read the newest file in .oviora/logs. Do not try workaround commands.');
  L.push('- Reading and editing files inside oviora/ is fine.');
  L.push('');
  L.push('## Where you are');
  L.push('- Project name: ' + name + (cfg && path.basename(root) != name ? '  (folder name: ' + path.basename(root) + ')' : ''));
  L.push('- Project folder: ' + root);
  if (cfg) L.push('- Package: ' + cfg.packageName + '  |  Language: ' + cfg.language + '  |  UI: ' + cfg.ui + '  |  Oviora version: ' + cfg.ovioraVersion);
  L.push('');
  L.push('## Already done (detected from the folder)');
  L.push('- oviora create: ' + (cfg ? 'done (oviora.config.json exists)' : 'NOT found - this folder is not an Oviora project'));
  L.push('- oviora/ workspace: ' + yn(ex(ws)) + '   (layout: ' + yn(ex(path.join(ws, 'layout'))) + ', java: ' + yn(ex(path.join(ws, 'java'))) + ', images: ' + yn(ex(path.join(ws, 'images'))) + ', values: ' + yn(ex(path.join(ws, 'values'))) + ', firebase: ' + yn(ex(path.join(ws, 'firebase'))) + ')');
  L.push('- Synced to app/src/main: ' + yn(ex(path.join(root, 'app', 'src', 'main', 'AndroidManifest.xml'))));
  L.push('- google-services.json in oviora/firebase: ' + yn(ex(path.join(ws, 'firebase', 'google-services.json'))));
  L.push('- Debug APK: ' + apkLine);
  if (logs.length) L.push('- Last error log: .oviora/logs/' + logs[logs.length - 1]);
  L.push('');
  L.push('## Commands run from Studio in this session');
  if (OVI_LOG.length) OVI_LOG.forEach(x => L.push('- ' + x)); else L.push('- (none yet)');
  L.push('');
  L.push('## Files in the workspace right now');
  L.push('- oviora/layout: ' + files('layout'));
  L.push('- oviora/java: ' + files('java'));
  L.push('- oviora/values: ' + files('values'));
  L.push('- oviora/images: ' + ls(path.join(ws, 'images')).length + ' files');
  L.push('');
  L.push('## Folder structure');
  L.push(name + '/');
  L.push('  oviora.config.json      project settings (appName, packageName, ...)');
  L.push('  oviora/                 SOURCE OF TRUTH - edit only here');
  L.push('    layout/               activity_main.xml, header.xml, bottom_navigation.xml');
  L.push('    java/                 MainActivity.java');
  L.push('    images/               drawables (vector icons, shape backgrounds, pictures)');
  L.push('    values/               colors.xml, styles.xml');
  L.push('    firebase/             google-services.json');
  L.push('  app/src/main/...        GENERATED by `oviora sync` - never edit by hand');
  L.push('  app/build/outputs/apk/debug/app-debug.apk   the built APK');
  L.push('  .oviora/logs/           error logs of failed commands');
  L.push('  settings.gradle, build.gradle, gradle.properties, app/build.gradle   Gradle files');
  L.push('');
  L.push('## Rules');
  L.push('- Edit files in oviora/, then run `oviora br` (sync + build + install + launch). Changes made in app/src/main are overwritten by the next sync.');
  L.push('- Deleted files in oviora/ are NOT auto-restored: use `oviora restore` (missing files only) or `oviora restore --force` (backs up oviora/ first).');
  L.push('- Commands: oviora doctor | analyze | sync | build | run | br | mr | status | mirror | restore');
  L.push('- Run `oviora analyze` after XML/Java edits to catch mistakes before building.');
  BRIDGE_LINE = ('[Oviora Studio context] Project name: ' + name + '. Project folder: ' + root + '. '
    + 'Already done: oviora create ' + (cfg ? 'yes' : 'NO') + ', oviora/ workspace ' + yn(ex(ws)) + ', synced to app/src/main ' + yn(ex(path.join(root, 'app', 'src', 'main', 'AndroidManifest.xml'))) + ', firebase google-services.json ' + yn(ex(path.join(ws, 'firebase', 'google-services.json'))) + ', APK built ' + yn(ex(apk)) + '. '
    + (OVI_LOG.length ? 'Commands run from Studio: ' + OVI_LOG.map(x => x.slice(7)).join('; ') + '. ' : '')
    + 'STRICT RULES: run Oviora only as: oviora <command>, from this project folder. Never run node, npm, npx, gradle, gradlew, adb, java or sdkmanager yourself, never run Oviora .js files, and never cd into node_modules, the Oviora install folder, or any folder outside this project. If a command fails, run oviora doctor and oviora status and read the newest file in .oviora/logs, do not try workaround commands. '
    + 'Project layout: oviora/ is the source of truth (layout, java, images, values, firebase); app/src/main is generated by oviora sync, never edit it by hand. After editing oviora/ run oviora analyze, then oviora br. '
    + 'Reply with only the word ready and wait for my task; do not run any command yet.').replace(/[\r\n]+/g, ' ');
  try { fs.mkdirSync(path.join(root, '.oviora'), { recursive: true }); } catch (e) {}
  const file = path.join(root, '.oviora', 'bridge-context.md');
  try { fs.writeFileSync(file, L.join('\n') + '\n', 'utf8'); } catch (e) {}
  return { BRIDGE_PROJECT_NAME: name, BRIDGE_PROJECT_DIR: root, BRIDGE_CONTEXT_FILE: file };
}
function shellSpawn(tab) {
  const root = projRoot(), br = tab.kind == 'bridge';
  // Bridge tab: PowerShell without the profile (no ESP-IDF banner), runs `bridge`, and stays open afterwards.
  // The Studio project folder is passed on so Bridge starts there and its risk check treats it as "inside workspace".
  const args = br ? ['-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-NoExit', '-Command', 'bridge'] : SHELL[1];
  const env = br ? Object.assign({ BRIDGE_START_DIR: root, AITB_EXTRA_WS: [process.env.AITB_EXTRA_WS, root].filter(Boolean).join(';') }, bridgeContext(root)) : undefined;
  const r = ipcRenderer.sendSync('pty-spawn', { file: SHELL[0], args, cols: tab.term.cols || 100, rows: tab.term.rows || 14, cwd: root, env });
  if (r.error) throw new Error(r.error);
  const id = r.id;
  PTYS.set(id, tab);
  tab.pty = { id, write: d => ipcRenderer.send('pty-write', id, d), resize: (c, rw) => ipcRenderer.send('pty-resize', id, c, rw), kill: () => ipcRenderer.send('pty-kill', id) };
  tab.dead = false; tab.root2 = root;
  tab.ctxLine = br && AUTO_CTX ? BRIDGE_LINE : ''; tab.ctxSent = false; tab.ctxBuf = '';
}
function termCss() {
  if (T.cssDone) return; T.cssDone = true;
  let css = '';
  try { css = fs.readFileSync(path.join(path.dirname(require.resolve('@xterm/xterm')), '..', 'css', 'xterm.css'), 'utf8'); } catch (e) { T.cssErr = e.message; }
  const st = document.createElement('style');
  st.textContent = css + '\n#tinr[hidden]{display:none}#txt .xterm{height:100%}#txt .xterm-viewport{background-color:var(--sf2)!important}';
  document.head.appendChild(st);
}
// terminal colours follow the app theme (light/dark + accent), see Settings in ui.js
function termTheme() {
  const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim(), dk = document.documentElement.dataset.mode == 'dark';
  return { background: v('--sf2'), foreground: v('--tx'), cursor: v('--ac-d'), cursorAccent: v('--sf2'), selectionBackground: 'rgba(' + v('--ac-rgb').split(/\s+/).join(',') + ',.3)',
    black: dk ? '#9A9AB0' : '#1F2030', red: dk ? '#f87171' : '#dc2626', green: dk ? '#4ade80' : '#16a34a', yellow: dk ? '#facc15' : '#b45309', blue: dk ? '#60a5fa' : '#2563eb',
    magenta: v('--ac-d'), cyan: dk ? '#22d3ee' : '#0891b2', white: v('--mu'),
    brightBlack: v('--mu2'), brightRed: '#ef4444', brightGreen: '#22c55e', brightYellow: '#d97706', brightBlue: '#3b82f6', brightMagenta: v('--ac-d'), brightCyan: '#06b6d4', brightWhite: v('--tx') };
}
document.addEventListener('oviora-theme', () => { for (const t of TABS) { try { t.term.options.theme = termTheme(); } catch (e) {} } });
const TAB_ICON_SH = '<svg class="ico" viewBox="0 0 24 24"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>';
const TAB_ICON_AI = '<svg class="ico" viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15v4M17 17h4"/></svg>';
function renderTabs() {
  const h = $('#ttabs'); h.textContent = '';
  for (const t of TABS) {
    const b = document.createElement('div'); b.className = 'ttab' + (t.on ? ' on' : '') + (t.kind == 'bridge' ? ' br' : '');
    const ic = document.createElement('span'); ic.style.display = 'flex'; ic.innerHTML = t.kind == 'bridge' ? TAB_ICON_AI : TAB_ICON_SH; b.appendChild(ic);
    const n = document.createElement('span'); n.textContent = t.name; b.appendChild(n);
    const x = document.createElement('i'); x.textContent = '\u00d7'; x.title = 'Close this terminal';
    x.onclick = e => { e.stopPropagation(); closeTab(t); }; b.appendChild(x);
    b.onclick = () => activate(t); h.appendChild(b);
  }
  $('#tbridge').hidden = !RT() || !WIN || TABS.some(t => t.kind == 'bridge');   // one AI Bridge entry point: the tab itself (+ copies the selected tab)
  const on = h.querySelector('.ttab.on'); if (on) { try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }   // many tabs: keep the selected one visible
}
$('#ttabs').addEventListener('wheel', e => { if (e.deltaY) { e.currentTarget.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });   // mouse wheel scrolls the tab row sideways
function activate(tab) {
  for (const t of TABS) { t.on = t === tab; t.box.hidden = t !== tab; }
  renderTabs(); termLabel(); fitTerm();
  if (tab.term) { try { tab.term.focus(); } catch (e) {} }
}
function newTab(kind) {
  termCss();
  const br = kind == 'bridge', n = TABS.filter(x => x.kind == (br ? 'bridge' : 'shell')).length + 1;
  const tab = { id: ++tabSeq, kind: br ? 'bridge' : 'shell', name: br ? (n > 1 ? 'AI Bridge ' + n : 'AI Bridge') : SHNAME + (n > 1 ? ' ' + n : ''), on: false, dead: false, pty: null, term: null, fa: null };
  tab.box = document.createElement('div'); tab.box.className = 'tpane'; $('#txt').appendChild(tab.box);
  TABS.push(tab); activate(tab);                       // visible first, so xterm can measure it
  try {
    const term = new XTERM.Terminal({
      fontFamily: 'Consolas, "Cascadia Mono", monospace', fontSize: 13, lineHeight: 1.2, cursorBlink: true, scrollback: 5000,
      theme: termTheme()
    });
    const fa = new FITA.FitAddon(); term.loadAddon(fa); term.open(tab.box); tab.term = term; tab.fa = fa;
    try { fa.fit(); } catch (e) {}
    term.onData(d => { if (tab.pty) tab.pty.write(d); else if (tab.dead) { try { shellSpawn(tab); } catch (e) { term.write('\r\n' + e.message + '\r\n'); } } });
    term.onResize(r => { try { if (tab.pty) tab.pty.resize(r.cols, r.rows); } catch (e) {} });
    term.attachCustomKeyEventHandler(e => {
      if (e.type == 'keydown' && e.ctrlKey && e.key == '`') return false;
      if (e.type == 'keydown' && e.ctrlKey && !e.shiftKey && e.key.toLowerCase() == 'c' && term.hasSelection()) { navigator.clipboard.writeText(term.getSelection()); term.clearSelection(); return false; }
      return true;
    });
    shellSpawn(tab);
  } catch (e) {                                          // roll back the half-made tab
    try { if (tab.term) tab.term.dispose(); } catch (x) {}
    tab.box.remove(); TABS.splice(TABS.indexOf(tab), 1);
    if (TABS.length) activate(TABS[TABS.length - 1]); else renderTabs();
    throw e;
  }
  setTimeout(fitTerm, 80); setTimeout(fitTerm, 400);
  activate(tab);
  return tab;
}
function closeTab(tab) {
  const i = TABS.indexOf(tab); if (i < 0) return;
  if (tab.pty) { PTYS.delete(tab.pty.id); try { tab.pty.kill(); } catch (e) {} }
  try { tab.term.dispose(); } catch (e) {}
  tab.box.remove(); TABS.splice(i, 1);
  if (!TABS.length) { renderTabs(); return termClose(); }
  if (tab.on) activate(TABS[Math.max(0, i - 1)]); else renderTabs();
}
function shellTab() {   // a normal PowerShell tab (never the Bridge tab: text typed there would go to the AI)
  let t = cur(); if (t && t.kind == 'shell') return t;
  t = TABS.find(x => x.kind == 'shell'); if (t) { activate(t); return t; }
  return newTab('shell');
}
window.addEventListener('beforeunload', () => { for (const t of TABS) { try { if (t.pty) t.pty.kill(); } catch (e) {} } });
const projRoot = () => path.basename(S.dir) == 'oviora' ? path.join(S.dir, '..') : S.dir;
const termCwd = () => { const r = projRoot(); if (T.root !== r) { T.root = r; T.cwd = null; } return T.cwd || r; };
const refit = () => { try { fit(); } catch (e) {} fitTerm(); };
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
function termWrite(t, cls) {
  const o = $('#tout'), end = o.scrollTop + o.clientHeight >= o.scrollHeight - 40;
  t = String(t).replace(ANSI, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const sp = document.createElement('span'); if (cls) sp.className = cls; sp.textContent = t; o.appendChild(sp);
  T.len = (T.len || 0) + t.length;
  while (T.len > 120000 && o.firstChild) { T.len -= o.firstChild.textContent.length; o.removeChild(o.firstChild); }
  if (end || cls == 'tcmd') o.scrollTop = o.scrollHeight;
}
function termLabel() {
  const c = termCwd(); $('#tcwd').textContent = RT() ? SHNAME + '  -  ' + c : c; $('#tcwd').title = c;
  $('#tps').textContent = path.basename(c) + ' ›';
}
function setH(h) {
  h = Math.max(110, Math.min(h, window.innerHeight - 230)); T.h = h; $('#term').style.height = h + 'px';
  try { localStorage.setItem('termH', h); } catch (e) {}
  fitTerm();
}
function tabUi(on) { $('#ttabs').hidden = $('#tplus').hidden = !on; $('#tbridge').hidden = !on || !WIN || TABS.some(t => t.kind == 'bridge'); }
function termOpen(focus) {
  $('#term').hidden = false; $('#rterm').classList.add('on'); setH(T.h); termLabel();
  tabUi(RT());
  if (RT()) {
    $('#tout').hidden = true; $('#tinr').hidden = true; $('#txt').hidden = false;
    $('#tstop').disabled = false; $('#tstop').title = 'Send Ctrl+C';
    try { if (!TABS.length) newTab('shell'); } catch (e) {
      T.broken = true; tabUi(false); $('#txt').hidden = true; $('#tout').hidden = false; $('#tinr').hidden = false;
      termWrite('The real terminal could not start: ' + (e && e.message ? e.message : e) + '\nUsing the simple terminal instead.\n', 'terr');
      refit(); return;
    }
    const r = projRoot(), t = cur();
    if (t && t.kind == 'shell' && t.pty && t.root2 !== r) { t.root2 = r; t.pty.write(cdLine(r) + '\r'); }
    if (focus && t && t.term) t.term.focus();
  } else {
    if (!$('#tout').firstChild) {
      termWrite('Simple terminal (the real PowerShell terminal is not installed yet).\n', 'tmu');
      termWrite('To get it: open PowerShell in the Studio folder and run\n  npm install node-pty @xterm/xterm @xterm/addon-fit\nthen restart Studio.\n', 'tmu');
      if (T.perr) termWrite('(' + T.perr + ')\n', 'tmu');
    }
    if (focus) $('#tin').focus();
  }
  refit();
}
function termClose() { $('#term').hidden = true; $('#rterm').classList.remove('on'); refit(); }
function setRunning(on, label) { $('#tstop').disabled = !on; $('#tstate').textContent = on ? 'Running: ' + label : ''; }
function termStop() {
  const c = T.proc; if (!c) return;
  if (process.platform == 'win32') cp.exec('taskkill /pid ' + c.pid + ' /t /f'); else c.kill();
}
function termRun(cmdline, o) {
  o = o || {};
  if (T.proc) return termWrite('A command is already running. Press Stop (or Ctrl+C) first.\n', 'terr');
  const cwd = o.cwd || termCwd(), show = o.show || cmdline;
  termWrite(path.basename(cwd) + ' › ' + show + '\n', 'tcmd');
  const m = cmdline.match(/^cd(?:\s+(.*))?$/i);
  if (!o.cwd && m) {
    const t = (m[1] || '').trim().replace(/^"(.*)"$/, '$1');
    if (!t) return termWrite(cwd + '\n');
    const np = path.resolve(cwd, t);
    try { if (fs.statSync(np).isDirectory()) { T.cwd = np; termLabel(); return; } } catch (e) {}
    return termWrite('The folder does not exist: ' + np + '\n', 'terr');
  }
  if (/^(cls|clear)$/i.test(cmdline)) { $('#tout').textContent = ''; T.len = 0; return; }
  const c = cp.spawn(cmdline, [], { cwd, shell: true });
  T.proc = c; setRunning(true, show);
  if (o.noStdin) c.stdin.end(); else c.stdin.on('error', () => {});
  c.stdout.on('data', x => termWrite(x)); c.stderr.on('data', x => termWrite(x));
  c.on('error', e => termWrite('Could not start: ' + e.message + '\n', 'terr'));
  c.on('close', code => {
    T.proc = null; setRunning(false);
    const r = code === 0 ? '✔ ' + show + ' finished' : '✖ ' + show + ' failed (code ' + code + ')';
    termWrite('\n' + r + '\n\n', code === 0 ? 'tok' : 'terr'); msg(r);
  });
}
$('#rterm').onclick = () => { if ($('#term').hidden) termOpen(true); else termClose(); };
$('#tclose').onclick = termClose;
$('#tclear').onclick = () => { const t = cur(); if (RT() && t) { t.term.clear(); t.term.focus(); } else { $('#tout').textContent = ''; T.len = 0; $('#tin').focus(); } };
$('#tstop').onclick = () => { const t = cur(); if (RT()) { if (t && t.pty) t.pty.write('\x03'); if (t && t.term) t.term.focus(); } else termStop(); };
$('#tplus').onclick = () => { if (!RT()) return msg('Tabs need the real terminal (node-pty).'); try { termOpen(false); const c0 = cur(); newTab(c0 ? c0.kind : 'shell'); } catch (e) { msg('Could not open a terminal: ' + e.message); } };
$('#tbridge').onclick = () => { if (!RT()) return msg('AI Bridge needs the real terminal (node-pty).'); try { termOpen(false); newTab('bridge'); } catch (e) { msg('Could not open AI Bridge: ' + e.message); } };
$('#tsm').onclick = () => { setH(T.h - 60); refit(); };
$('#tbg').onclick = () => { setH(T.h + 60); refit(); };
$('#tmx').onclick = () => { if (T.prevH) { setH(T.prevH); T.prevH = 0; } else { T.prevH = T.h; setH(9999); } refit(); };
$('#trs').onmousedown = e => {
  e.preventDefault();
  const mv = ev => setH(window.innerHeight - 22 - 8 - ev.clientY);
  const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); refit(); };
  document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
};
$('#tout').onclick = () => { if (!String(window.getSelection())) $('#tin').focus(); };
$('#tin').onkeydown = e => {
  const el = e.target, k = e.key;
  if (k == 'Enter') {
    const v = el.value; el.value = '';
    if (T.proc) { termWrite(v + '\n', 'tcmd'); try { T.proc.stdin.write(v + '\n'); } catch (er) {} return; }
    if (!v.trim()) return; T.hist.push(v.trim()); T.hi = T.hist.length; termRun(v.trim());
  } else if (k == 'ArrowUp') { if (T.hi > 0) el.value = T.hist[--T.hi]; e.preventDefault(); }
  else if (k == 'ArrowDown') { T.hi = Math.min(T.hi + 1, T.hist.length); el.value = T.hist[T.hi] || ''; e.preventDefault(); }
  else if (e.ctrlKey && k.toLowerCase() == 'c' && T.proc && !String(window.getSelection())) { termStop(); e.preventDefault(); }
  else if (e.ctrlKey && k.toLowerCase() == 'l') { $('#tout').textContent = ''; T.len = 0; e.preventDefault(); }
};
document.addEventListener('keydown', e => { if (e.ctrlKey && e.key == '`') { e.preventDefault(); $('#rterm').click(); } });
window.addEventListener('resize', () => { if (!$('#term').hidden) setH(T.h); });

// Oviora commands (Save & Run button + "Oviora" menu) print into the same terminal.
const CMDS = ['doctor', 'analyze', 'sync', 'build', 'run', 'br', 'mr', 'status', 'mirror', 'restore', 'restore --force'];
const NEEDSAVE = ['analyze', 'sync', 'build', 'run', 'br', 'mr'];
function runOvi(args) {
  if (args[1] == '--force' && !confirm('Reset ALL default files? (your oviora/ is backed up first)')) return;
  if (NEEDSAVE.includes(args[0]) && !save()) return;
  const line = 'oviora ' + args.join(' '); ovLog(line);
  if (RT()) {
    termOpen(true);
    const t = shellTab(); if (!t.pty) shellSpawn(t);
    const r = projRoot(); t.root2 = r;
    t.pty.write(cdLine(r) + (WIN ? '; ' : ' && ') + line + '\r');
    return msg('Running ' + line + '...');
  }
  if (T.proc) { termOpen(true); return termWrite('A command is already running. Press Stop first.\n', 'terr'); }
  termOpen(false); msg('Running ' + line + '...');
  termRun('oviora ' + args.concat('--plain').join(' '), { cwd: projRoot(), show: line, noStdin: true });
}
$('#brun').onclick = () => runOvi(['br']);
$('#bcmd').onclick = () => {
  let m = $('#cmdm'); if (m) return m.remove();
  m = document.createElement('div'); m.id = 'cmdm';
  m.style.cssText = 'position:fixed;right:16px;top:90px;z-index:30;background:var(--sf);border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:4px;box-shadow:0 8px 30px #0003';
  for (const a of CMDS) { const b = document.createElement('button'); b.textContent = 'oviora ' + a; b.onclick = () => { m.remove(); runOvi(a.split(' ')); }; m.appendChild(b); }
  document.body.appendChild(m);
};
$('#bundo').onclick = undo; $('#bredo').onclick = redo; $('#bsave').onclick = save;
$('#bswitch').onclick = () => { $('#start').hidden = false; $('#start').style.display = 'flex'; };
document.addEventListener('keydown', e => {
  const inp = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (e.ctrlKey && e.key.toLowerCase() == 's') { e.preventDefault(); save(); }
  else if (e.ctrlKey && e.key == 'z' && !inp) undo();
  else if (e.ctrlKey && e.key == 'y' && !inp) redo();
  else if (e.key == 'Delete' && !inp) del();
});
applyDevice();
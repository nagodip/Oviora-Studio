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
    if (code === 0 && fs.existsSync(p)) openProject(p); else log('\nCreate failed (code ' + code + '). Folder: ' + p, 1);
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
ipcRenderer.on('pty-data', (e, id, d) => { const t = PTYS.get(id); if (t && t.term) t.term.write(d); });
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
function shellSpawn(tab) {
  const root = projRoot(), br = tab.kind == 'bridge';
  // Bridge tab: PowerShell without the profile (no ESP-IDF banner), runs `bridge`, and stays open afterwards.
  // The Studio project folder is passed on so Bridge starts there and its risk check treats it as "inside workspace".
  const args = br ? ['-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-NoExit', '-Command', 'bridge'] : SHELL[1];
  const env = br ? { BRIDGE_START_DIR: root, AITB_EXTRA_WS: [process.env.AITB_EXTRA_WS, root].filter(Boolean).join(';') } : undefined;
  const r = ipcRenderer.sendSync('pty-spawn', { file: SHELL[0], args, cols: tab.term.cols || 100, rows: tab.term.rows || 14, cwd: root, env });
  if (r.error) throw new Error(r.error);
  const id = r.id;
  PTYS.set(id, tab);
  tab.pty = { id, write: d => ipcRenderer.send('pty-write', id, d), resize: (c, rw) => ipcRenderer.send('pty-resize', id, c, rw), kill: () => ipcRenderer.send('pty-kill', id) };
  tab.dead = false; tab.root2 = root;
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
function renderTabs() {
  const h = $('#ttabs'); h.textContent = '';
  for (const t of TABS) {
    const b = document.createElement('div'); b.className = 'ttab' + (t.on ? ' on' : '') + (t.kind == 'bridge' ? ' br' : '');
    const n = document.createElement('span'); n.textContent = t.name; b.appendChild(n);
    const x = document.createElement('i'); x.textContent = '\u00d7'; x.title = 'Close this terminal';
    x.onclick = e => { e.stopPropagation(); closeTab(t); }; b.appendChild(x);
    b.onclick = () => activate(t); h.appendChild(b);
  }
}
function activate(tab) {
  for (const t of TABS) { t.on = t === tab; t.box.hidden = t !== tab; }
  renderTabs(); termLabel(); fitTerm();
  if (tab.term) { try { tab.term.focus(); } catch (e) {} }
}
function newTab(kind) {
  termCss();
  const br = kind == 'bridge', n = TABS.filter(x => x.kind == (br ? 'bridge' : 'shell')).length + 1;
  const tab = { id: ++tabSeq, kind: br ? 'bridge' : 'shell', name: br ? (n > 1 ? 'Bridge ' + n : 'Bridge') : SHNAME + (n > 1 ? ' ' + n : ''), on: false, dead: false, pty: null, term: null, fa: null };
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
function tabUi(on) { $('#ttabs').hidden = $('#tplus').hidden = !on; $('#tbridge').hidden = !on || !WIN; }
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
$('#tplus').onclick = () => { if (!RT()) return msg('Tabs need the real terminal (node-pty).'); try { termOpen(false); newTab('shell'); } catch (e) { msg('Could not open a terminal: ' + e.message); } };
$('#tbridge').onclick = () => { if (!RT()) return msg('Bridge needs the real terminal (node-pty).'); try { termOpen(false); newTab('bridge'); } catch (e) { msg('Could not open Bridge: ' + e.message); } };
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
  const line = 'oviora ' + args.join(' ');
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
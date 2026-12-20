/* ---------- Start screen v2: new card design, recent projects (saved on disk), New Project wizard ---------- */
(() => {
  const os = require('os'), { shell } = require('electron');
  const DOCS_URL = 'https://oviora-builder.netlify.app/docs', ISSUES_URL = 'https://oviora-builder.netlify.app/docs';   // paste your Documentation and issue-tracker links here (empty = button shows a note)
  const WIN = process.platform == 'win32', MAX_RECENT = 20;
  const start = $('#start'); if (!start) return;

  /* ===== saved state: ~/.oviora-studio/state.json (recent projects + last save location) ===== */
  const DIR = path.join(os.homedir(), '.oviora-studio'), FILE = path.join(DIR, 'state.json');
  const state = { parent: path.join(os.homedir(), 'OvioraProjects'), projects: [] };
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (Array.isArray(j.projects)) state.projects = j.projects.filter(p => p && typeof p.dir == 'string').slice(0, MAX_RECENT);
    if (typeof j.parent == 'string' && j.parent) state.parent = j.parent;
  } catch (e) { if (e.code != 'ENOENT') { try { fs.renameSync(FILE, FILE + '.bad'); } catch (e2) {} } } // unreadable file: keep a copy, start clean
  function persist() {
    try { fs.mkdirSync(DIR, { recursive: true }); const t = FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(state, null, 1)); fs.renameSync(t, FILE); } // write + rename: never a half-written file
    catch (e) { note('Could not save the recent projects list: ' + e.message); }
  }
  S.parent = state.parent;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rootOf = d => path.basename(d) == 'oviora' ? path.dirname(d) : d;
  const keyOf = d => WIN ? path.resolve(d).toLowerCase() : path.resolve(d);
  const pkgOf = dir => {
    for (const f of [path.join(dir, 'oviora', 'java', 'MainActivity.java'), path.join(dir, 'java', 'MainActivity.java')]) {
      try { const m = /^\s*package\s+([\w.]+)\s*;/m.exec(fs.readFileSync(f, 'utf8')); if (m) return m[1]; } catch (e) {}
    }
    return '';
  };
  function record(dir) {
    const root = rootOf(dir);
    state.projects = state.projects.filter(p => keyOf(p.dir) !== keyOf(dir));
    state.projects.unshift({ dir, name: path.basename(root), pkg: pkgOf(root), last: Date.now() });
    state.projects.length = Math.min(state.projects.length, MAX_RECENT);
    persist();
  }
  // every successful open (New, Existing, Recent, Switch) is remembered
  const open0 = openProject;
  openProject = function (dir) {
    const r = open0.apply(this, arguments);
    try { if (S.dir === dir && layouts().length) record(dir); } catch (e) {}
    return r;
  };
  function ago(t) {
    const s = Math.max(0, (Date.now() - t) / 1000); if (!t || s < 60) return 'Just now';
    const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24), u = (n, w) => n + ' ' + w + (n == 1 ? '' : 's') + ' ago';
    return m < 60 ? u(m, 'minute') : h < 24 ? u(h, 'hour') : d < 30 ? u(d, 'day') : new Date(t).toLocaleDateString();
  }
  let VER = ''; try { VER = require(path.join(__dirname, 'package.json')).version || ''; } catch (e) {}

  /* ===== look ===== */
  const css = document.createElement('style');
  css.textContent = `
  #start{overflow:auto;padding:20px}
  #start .sx{width:min(860px,100%);max-height:calc(100vh - 40px);overflow:auto;margin:auto;padding:28px 32px 18px;border-radius:24px;color:var(--tx);font-size:13.5px;
    background:rgb(var(--sf-rgb) / .9);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);border:1px solid rgb(var(--sf-rgb) / .6);box-shadow:0 30px 80px rgb(20 8 50 / .38);position:relative}
  #start .sx *{box-sizing:border-box}
  #start .sx h1{margin:0;font-size:30px;line-height:1.1;font-weight:750;letter-spacing:-.3px;color:var(--tx)}
  #start .sx h2{margin:4px 0 4px;font-size:21px;font-weight:700}
  #start .sx h3{margin:0;font-size:16px;font-weight:700;display:flex;align-items:center;gap:8px}
  #start .sx p{margin:0}.sx .sub{color:var(--mu)}
  #start .sx .ico{width:18px;height:18px}
  .sx-head{display:flex;align-items:center;gap:18px}
  .sx-head .clogo{display:block;height:84px;max-width:140px;object-fit:contain;margin:0}
  .sx-head .tag{margin-top:4px;color:var(--mu);font-size:15px}
  .sx .ver{display:inline-block;margin-top:8px;padding:2px 10px;border-radius:999px;background:var(--tint);color:var(--ac-d);font-size:12px;font-weight:600}
  .sx-theme{margin-left:auto;align-self:flex-start;display:flex;gap:2px;padding:3px;border-radius:12px;background:var(--bg);box-shadow:0 0 0 1px var(--bd)}
  #start .sx .sx-theme button{padding:6px 10px;box-shadow:none;background:none;color:var(--mu)}
  #start .sx .sx-theme button.on{background:var(--ac);color:var(--on-ac)}
  #start .sx .sx-x{position:absolute;top:12px;right:12px;padding:6px;border-radius:10px;box-shadow:none;background:none;color:var(--mu)}
  .sx section[hidden],.sx footer[hidden],.sx [hidden]{display:none!important}
  #start .sx button{font:inherit;cursor:pointer;height:auto;border:0;border-radius:12px;color:var(--tx);background:var(--sf);box-shadow:0 0 0 1px var(--bd);padding:9px 14px;display:inline-flex;align-items:center;justify-content:center;gap:8px;transition:background .15s,box-shadow .15s,transform .05s}
  #start .sx button:hover{background:var(--tint2);box-shadow:0 0 0 1px rgb(var(--ac-rgb) / .45)}
  #start .sx button:active{transform:translateY(1px)}
  #start .sx button:disabled{opacity:.4;cursor:default;transform:none}
  #start .sx button:focus-visible,#start .sx input:focus-visible,#start .sx summary:focus-visible,.sx-row:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
  #start .sx button.pri{background:var(--ac);color:var(--on-ac);box-shadow:0 6px 18px rgb(var(--ac-rgb) / .35);font-weight:600}
  #start .sx button.pri:hover{filter:brightness(1.08);background:var(--ac)}
  #start .sx button.big{height:46px;padding:0 22px;font-size:15px;border-radius:14px}
  #start .sx button.lnk{background:none;box-shadow:none;padding:6px 8px;color:var(--mu)}
  #start .sx button.lnk:hover{color:var(--ac-d);background:var(--tint2)}
  .sx-actions{display:flex;gap:12px;margin:22px 0 18px;flex-wrap:wrap}
  .sx-rh{display:flex;align-items:center;justify-content:space-between;padding-top:16px;border-top:1px solid var(--bd);margin-bottom:6px}
  .sx-list{max-height:min(34vh,300px);overflow:auto;margin:0 -8px;padding:0 8px}
  .sx-row{display:grid;grid-template-columns:38px minmax(0,1.3fr) minmax(0,1.4fr) 132px 34px 34px;gap:12px;align-items:center;padding:9px 10px;border-radius:14px;cursor:pointer}
  .sx-row:hover{background:var(--tint2)}
  .sx-row .fi{width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:var(--tint);color:var(--ac-d)}
  .sx-row .nm{min-width:0}.sx-row .nm b{display:block;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sx-row small{color:var(--mu);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sx-row .pa{color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 12px;border-left:1px solid var(--bd);border-right:1px solid var(--bd)}
  .sx-row .tm{color:var(--mu);display:flex;align-items:center;gap:6px;white-space:nowrap}.sx-row .tm .ico{width:15px;height:15px}
  #start .sx .ib{width:34px;height:34px;padding:0;border-radius:10px}
  #start .sx .ib.go{color:var(--ac-d)}#start .sx .ib.go .ico{fill:currentColor}
  .sx-row.miss{opacity:.6}.sx-row.miss .tm{color:#dc2626}
  .sx-empty{text-align:center;color:var(--mu);padding:26px 10px}.sx-empty b{display:block;color:var(--tx);margin:8px 0 2px;font-size:14.5px}
  .sx-empty .ico{width:30px;height:30px;color:var(--ac-d)}
  .sx footer{display:flex;justify-content:center;flex-wrap:wrap;gap:2px;margin-top:14px;padding:6px;border-radius:14px;background:var(--tint2)}
  .sx-note{min-height:18px;margin-top:8px;text-align:center;color:var(--mu);font-size:12.5px}
  .sx-back{margin-bottom:8px}
  .sx .f{margin-top:14px}.sx .f label{display:flex;align-items:center;gap:8px;font-weight:650;margin-bottom:5px}
  .sx .f label i{font-style:normal;font-weight:600;font-size:11px;padding:1px 8px;border-radius:999px;background:var(--tint);color:var(--ac-d)}
  .sx .f label i.o{background:var(--bg);color:var(--mu)}
  .sx input[type=text]{width:100%;height:42px;padding:0 12px;border:0;border-radius:12px;background:var(--sf);color:var(--tx);box-shadow:0 0 0 1px var(--bd);font:inherit}
  .sx input[type=text]:focus{box-shadow:0 0 0 2px var(--ac)}
  .sx input[aria-invalid=true]{box-shadow:0 0 0 2px #dc2626}
  .sx .row{display:flex;gap:8px;align-items:center}.sx .row input{flex:1;min-width:0}
  .sx small.h{display:block;margin-top:5px;color:var(--mu);font-size:12px;min-height:16px}.sx small.h.err{color:#dc2626}
  .sx details.opt{margin-top:16px;border-radius:14px;box-shadow:0 0 0 1px var(--bd);background:var(--sf2)}
  .sx details.opt summary{cursor:pointer;padding:11px 14px;font-weight:650;display:flex;gap:8px;align-items:center}
  .sx details.opt .in{padding:0 14px 14px}
  .sx .actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}
  .sx-steps{list-style:none;margin:18px 0 6px;padding:0;display:grid;gap:10px}
  .sx-steps li{display:flex;align-items:center;gap:12px;color:var(--mu)}
  .sx-steps li.now,.sx-steps li.done{color:var(--tx)}.sx-steps li.fail{color:#dc2626}
  .sx-steps .dot{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;box-shadow:0 0 0 2px var(--bd) inset}
  .sx-steps .dot .ico{width:14px;height:14px;stroke-width:3}
  .sx-steps .done .dot{background:#16a34a;color:#fff;box-shadow:none}.sx-steps .fail .dot{background:#dc2626;color:#fff;box-shadow:none}
  .sx-steps .now .dot{border:2px solid var(--bd);border-top-color:var(--ac);box-shadow:none;animation:sxspin .8s linear infinite}
  @keyframes sxspin{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){.sx-steps .now .dot{animation:none}}
  .sx-err{margin:10px 0;padding:10px 12px;border-radius:12px;background:rgb(220 38 38 / .1);color:#dc2626}
  .sx pre{max-height:180px;overflow:auto;margin:8px 0 0;padding:10px;border-radius:10px;background:var(--bg);color:var(--mu);white-space:pre-wrap;font-size:12px}
  .sx table{border-collapse:collapse;width:100%;margin-top:12px}.sx td{padding:8px 4px;border-top:1px solid var(--bd)}
  .sx td:first-child{width:38%}.sx kbd{padding:2px 7px;border-radius:6px;background:var(--bg);box-shadow:0 0 0 1px var(--bd);font:12px ui-monospace,Consolas,monospace}
  @media (max-width:820px){.sx-row{grid-template-columns:38px minmax(0,1fr) 120px 34px 34px}.sx-row .pa{display:none}}
  @media (max-width:560px){#start .sx{padding:20px 18px 14px}.sx-head .clogo{height:56px}.sx-head h1{font-size:23px}.sx-row{grid-template-columns:38px minmax(0,1fr) 34px 34px}.sx-row .tm{display:none}}`;
  document.head.appendChild(css);

  const I = {
    plus: '<path d="M12 5v14M5 12h14"/>', folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', play: '<path d="M7 4l13 8-13 8z"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    book: '<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
    keys: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    bug: '<path d="M8 8h8v6a4 4 0 0 1-8 0z"/><path d="M9 4l1.5 2M15 4l-1.5 2M4 10h4M16 10h4M4 17l4-2M20 17l-4-2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>'
  };
  const ic = k => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + I[k] + '</svg>';

  /* ===== card ===== */
  const logo = start.querySelector('img[data-logo]');   // keep the logo element ui.js already loaded
  const sx = document.createElement('div'); sx.className = 'sx';
  sx.innerHTML = `
  <button class="sx-x" data-act="close" title="Close" aria-label="Close" hidden>${ic('x')}</button>
  <header class="sx-head"><div class="lg"></div><div><h1>Oviora Studio</h1><p class="tag">Build and design Android apps with ease</p>${VER ? '<span class="ver">v' + esc(VER) + '</span>' : ''}</div>
    <div class="sx-theme" role="group" aria-label="Theme"><button data-act="theme" data-m="light" title="Light" aria-label="Light theme">${ic('sun')}</button><button data-act="theme" data-m="dark" title="Dark" aria-label="Dark theme">${ic('moon')}</button></div></header>

  <section data-v="home">
    <div class="sx-actions"><button class="pri big" data-act="new">${ic('plus')}New Project</button><button class="big" data-act="open">${ic('folder')}Open Existing Project</button></div>
    <div class="sx-rh"><h3>${ic('clock')}Recent Projects</h3><button class="lnk" data-act="clear">${ic('trash')}<span>Clear All</span></button></div>
    <div class="sx-list"></div>
  </section>

  <section data-v="new">
    <button class="lnk sx-back" data-act="home">${ic('back')}Back</button>
    <h2>New project</h2><p class="sub">Only the name and package ID are required.</p>
    <div class="f"><label for="sx-name">Project name <i>required</i></label><input type="text" id="sx-name" placeholder="MyApp" autocomplete="off" spellcheck="false"><small class="h" data-e="name">Letters, numbers and underscore. Start with a letter.</small></div>
    <div class="f"><label for="sx-pkg">Package ID <i>required</i></label><input type="text" id="sx-pkg" placeholder="com.app.myapp" autocomplete="off" spellcheck="false"><small class="h" data-e="pkg">Example: com.app.myapp</small></div>
    <div class="f"><label for="sx-dir">Save in</label><div class="row"><input type="text" id="sx-dir" readonly><button data-act="browse">Browse…</button></div><small class="h" data-e="dir"></small></div>
    <details class="opt"><summary>Firebase <i class="o" style="font-style:normal;font-size:11px;padding:1px 8px;border-radius:999px;background:var(--bg);color:var(--mu)">optional</i></summary><div class="in">
      <div class="row"><button data-act="gs">Choose google-services.json</button><span id="sx-gsn" class="sub">No file chosen</span><button class="lnk" data-act="gsx" hidden>Remove</button></div>
      <small class="h" data-e="gs"></small>
      <small class="h">Admin SDK keys are server secrets, so they are never added to an app.</small></div></details>
    <input type="file" id="sx-file" accept=".json,application/json" hidden>
    <div class="actions"><button data-act="home">Cancel</button><button class="pri big" data-act="create">Create project</button></div>
  </section>

  <section data-v="busy">
    <h2 id="sx-bt"></h2><p class="sub">This runs in the background. Please keep this window open.</p>
    <ol class="sx-steps" id="sx-steps"></ol><div class="sx-err" id="sx-err" hidden></div>
    <details id="sx-det"><summary>Show details</summary><pre id="sx-log"></pre></details>
    <div class="actions"><button data-act="cancel" id="sx-cancel">Cancel</button><button class="pri" data-act="new" id="sx-fback" hidden>Back</button></div>
  </section>

  <section data-v="keys">
    <button class="lnk sx-back" data-act="home">${ic('back')}Back</button><h2>Keyboard shortcuts</h2>
    <table>${[['Ctrl + S', 'Save'], ['Ctrl + Z', 'Undo'], ['Ctrl + Y', 'Redo'], ['Delete', 'Delete the selected element'], ['Right-click', 'Element menu: color, rename, duplicate, delete'],
      ['Shift + drag', 'Reorder inside a Row or Column (normal drag places freely)'], ['Ctrl + scroll', 'Zoom the canvas'], ['Ctrl + `', 'Show or hide the terminal'], ['Esc', 'Close menus and this window']]
      .map(r => '<tr><td><kbd>' + esc(r[0]) + '</kbd></td><td>' + esc(r[1]) + '</td></tr>').join('')}</table>
  </section>

  <section data-v="about">
    <button class="lnk sx-back" data-act="home">${ic('back')}Back</button><h2>About Oviora Studio</h2>
    <p class="sub">A visual layout editor for Oviora Android projects.${VER ? ' Version ' + esc(VER) + '.' : ''}</p>
    <p class="sub" style="margin-top:10px">Recent projects are saved in<br><kbd>${esc(FILE)}</kbd></p>
  </section>

  <footer><button class="lnk" data-act="docs">${ic('book')}Documentation</button><button class="lnk" data-act="keys">${ic('keys')}Keyboard Shortcuts</button><button class="lnk" data-act="issue">${ic('bug')}Report an Issue</button><button class="lnk" data-act="about">${ic('info')}About</button></footer>
  <div class="sx-note" aria-live="polite"></div>`;
  if (logo) sx.querySelector('.lg').replaceWith(logo); else sx.querySelector('.lg').remove();
  start.replaceChildren(sx);

  const q = s => sx.querySelector(s), qa = s => [...sx.querySelectorAll(s)];
  const $name = q('#sx-name'), $pkg = q('#sx-pkg'), $dir = q('#sx-dir'), $file = q('#sx-file');
  let view = 'home', noteT = 0, clearT = 0, proc = null, runId = 0, curRoot = '', gs = null; const touched = {};

  function note(t) { q('.sx-note').textContent = t || ''; clearTimeout(noteT); if (t) noteT = setTimeout(() => q('.sx-note').textContent = '', 5000); }
  const canLeave = what => !(S.dir && S.dirty) || confirm('You have unsaved changes in the current project. ' + what + ' anyway?');
  const hideStart = () => { start.hidden = true; start.style.display = 'none'; };
  const isOpen = () => !start.hidden && start.style.display !== 'none';

  function syncTheme() { const m = document.documentElement.dataset.mode || 'light'; qa('[data-act=theme]').forEach(b => { b.classList.toggle('on', b.dataset.m == m); b.setAttribute('aria-pressed', b.dataset.m == m); }); }
  document.addEventListener('oviora-theme', syncTheme);

  function show(v) {
    view = v; qa('section[data-v]').forEach(s => s.hidden = s.dataset.v != v);
    q('footer').hidden = v == 'busy'; q('.sx-x').hidden = !(S.dir && v != 'busy'); note('');
    if (v == 'home') renderHome(); if (v == 'new') { $dir.value = state.parent; check(false); }
    syncTheme(); const f = q('section:not([hidden]) input[type=text]:not([readonly])'); if (f && v == 'new') f.focus();
  }

  function renderHome() {
    const L = state.projects; q('[data-act=clear]').hidden = !L.length;
    q('.sx-list').innerHTML = L.length ? L.map((p, i) => {
      const miss = !fs.existsSync(p.dir);
      return `<div class="sx-row${miss ? ' miss' : ''}" data-act="go" data-i="${i}" tabindex="0" role="button" aria-label="Open ${esc(p.name)}">
        <span class="fi">${ic('folder')}</span><span class="nm"><b>${esc(p.name)}</b><small>${esc(p.pkg || '')}</small></span>
        <span class="pa" title="${esc(p.dir)}">${esc(p.dir)}</span><span class="tm">${miss ? 'Folder not found' : ic('clock') + esc(ago(p.last))}</span>
        <button class="ib go" data-act="go" data-i="${i}" title="Open" aria-label="Open ${esc(p.name)}"${miss ? ' disabled' : ''}>${ic('play')}</button>
        <button class="ib" data-act="rm" data-i="${i}" title="Remove from list (files are not deleted)" aria-label="Remove ${esc(p.name)} from list">${ic('trash')}</button></div>`;
    }).join('') : `<div class="sx-empty">${ic('folder')}<b>No recent projects yet</b>Create a new project or open an existing one. It will show up here.</div>`;
    const c = q('[data-act=clear] span'); c.textContent = 'Clear All'; clearTimeout(clearT);
  }

  /* ===== New Project form ===== */
  const PKG_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
  const RESERVED = new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null'.split(' '));
  const suggest = n => { const s = n.toLowerCase().replace(/[^a-z0-9]/g, ''); return s ? 'com.app.' + s : ''; };
  function check(showAll) {
    const name = $name.value.trim(), pkg = $pkg.value.trim(), parent = state.parent, E = {};
    if (!name) E.name = 'Enter a project name.';
    else if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) E.name = 'Use letters, numbers and underscore only, and start with a letter.';
    else if (parent && fs.existsSync(path.join(parent, name))) E.name = 'A folder named "' + name + '" already exists in this location.';
    if (!pkg) E.pkg = 'Enter a package ID, for example com.app.myapp.';
    else if (!PKG_RE.test(pkg)) E.pkg = 'Use lowercase letters, numbers and dots, like com.app.myapp. Each part starts with a letter.';
    else { const bad = pkg.split('.').find(s => RESERVED.has(s)); if (bad) E.pkg = '"' + bad + '" is a reserved word and cannot be used in a package ID.'; }
    if (!parent) E.dir = 'Choose where to save the project.';
    if (gs && pkg && !E.pkg && !gs.pkgs.includes(pkg)) E.gs = 'This file is for ' + gs.pkgs.join(', ') + ', not ' + pkg + '.';
    const hint = { name: 'Letters, numbers and underscore. Start with a letter.', pkg: 'Example: com.app.myapp', dir: name && parent && !E.name ? 'Will be created at: ' + path.join(parent, name) : '', gs: '' };
    let first = null;
    for (const k of ['name', 'pkg', 'dir', 'gs']) {
      const el = q('[data-e=' + k + ']'), on = E[k] && (showAll || touched[k]), inp = { name: $name, pkg: $pkg, dir: $dir }[k];
      el.classList.toggle('err', !!on);
      if (on && k == 'gs') el.innerHTML = esc(E.gs) + ' <button class="lnk" data-act="gsuse" style="display:inline;padding:0 4px">Use ' + esc(gs.pkgs[0]) + '</button>'; else el.textContent = on ? E[k] : hint[k];
      if (inp) inp.setAttribute('aria-invalid', on ? 'true' : 'false');
      if (E[k] && !first) first = inp || q('[data-act=gs]');
    }
    return { ok: !Object.keys(E).length, name, pkg, parent, first };
  }
  $name.addEventListener('input', () => { touched.name = true; if (!touched.pkgEdited) $pkg.value = suggest($name.value.trim()); check(false); });
  $pkg.addEventListener('input', () => { touched.pkg = touched.pkgEdited = true; check(false); });
  $name.addEventListener('blur', () => { touched.name = true; check(false); }); $pkg.addEventListener('blur', () => { if ($pkg.value) touched.pkg = true; check(false); });
  for (const el of [$name, $pkg]) el.addEventListener('keydown', e => { if (e.key == 'Enter') create(); });
  $file.addEventListener('change', async () => {
    const f = $file.files[0]; if (!f) return;
    try {
      const text = await f.text(), j = JSON.parse(text);
      const pkgs = [...new Set((j.client || []).map(c => c.client_info && c.client_info.android_client_info && c.client_info.android_client_info.package_name).filter(Boolean))];
      if (!pkgs.length) throw new Error('no package name inside');
      gs = { name: f.name, text, pkgs }; q('#sx-gsn').textContent = f.name + ' (' + pkgs[0] + ')'; q('[data-act=gsx]').hidden = false;
      if (!$pkg.value.trim()) { $pkg.value = pkgs[0]; touched.pkgEdited = true; }
      touched.gs = true; q('details.opt').open = true;
    } catch (e) { gs = null; q('#sx-gsn').textContent = 'No file chosen'; q('[data-act=gsx]').hidden = true; q('[data-e=gs]').classList.add('err'); q('[data-e=gs]').textContent = 'This is not a valid google-services.json file.'; return; }
    check(false);
  });

  /* ===== creating in the background ===== */
  function applyPackage(root, pkg) {
    const mf = [path.join(root, 'oviora', 'java', 'MainActivity.java'), path.join(root, 'java', 'MainActivity.java')].find(f => fs.existsSync(f));
    if (!mf) throw new Error('MainActivity.java was not found in the new project, so the package ID could not be set.');
    const old = (/^\s*package\s+([\w.]+)\s*;/m.exec(rd(mf)) || [])[1];
    if (!old) throw new Error('No package line found in MainActivity.java.');
    if (old === pkg) return 0;
    let n = 0;
    for (const f of walk(root, f => /\.(java|kt|xml|gradle|kts|json|properties|ya?ml|toml|txt|md|pro)$/i.test(f))) {
      try { if (fs.statSync(f).size > 2e6) continue; const t = rd(f); if (t.includes(old)) { fs.writeFileSync(f, t.split(old).join(pkg)); n++; } } catch (e) {}
    }
    if ((/^\s*package\s+([\w.]+)\s*;/m.exec(rd(mf)) || [])[1] !== pkg) throw new Error('The package ID could not be applied.');
    return n;
  }
  // Windows: run through PowerShell, the same shell as the Studio terminal. args come from fixed words and the validated project name.
  function runOviora(args, cwd, my) {
    return new Promise((res, rej) => {
      const ps = "if (-not (Get-Command oviora -ErrorAction SilentlyContinue)) { Write-Output 'oviora: command not found'; exit 127 }; oviora " + args.map(a => "'" + a + "'").join(' ') + '; exit $LASTEXITCODE';
      let out = ''; const c = WIN ? cp.spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { cwd }) : cp.spawn('oviora', args, { cwd }); proc = c;
      c.stdin.end();   // no keyboard here: a question from the CLI must not hang the wizard
      const o = x => { const t = x.toString(); out += t; const l = q('#sx-log'); l.textContent = (l.textContent + t).slice(-60000); l.scrollTop = l.scrollHeight; };
      c.stdout.on('data', o); c.stderr.on('data', o);
      c.on('error', e => { proc = null; rej(new Error(my !== runId ? 'Cancelled.' : e.message)); });
      c.on('close', code => {
        proc = null; if (my !== runId) return rej(new Error('Cancelled.')); if (code === 0) return res();
        rej(new Error(/'oviora' is not recognized|oviora: (command )?not found|ENOENT/i.test(out) ? 'The "oviora" command was not found. Check that Oviora is installed and available in PATH.' : 'oviora ' + args[0] + ' stopped with code ' + code + '. See the details below.'));
      });
    });
  }
  function paint(name, list, idx, err) {
    q('#sx-bt').textContent = err ? 'Could not create ' + name : idx >= list.length ? name + ' is ready' : 'Creating ' + name + '…';
    q('#sx-steps').innerHTML = list.map((t, k) => { const s = k < idx ? 'done' : k == idx ? (err ? 'fail' : 'now') : ''; return '<li class="' + s + '"><span class="dot">' + (s == 'done' ? ic('check') : s == 'fail' ? ic('x') : '') + '</span>' + esc(t) + '</li>'; }).join('');
    q('#sx-err').hidden = !err; q('#sx-err').textContent = err || ''; if (err) q('#sx-det').open = true;
    q('#sx-cancel').hidden = !!err; q('#sx-fback').hidden = !err;
  }
  async function create() {
    const v = check(true); if (!v.ok) { v.first && v.first.focus(); return; }
    if (!canLeave('Create a new project')) return;
    const { name, pkg, parent } = v, root = path.join(parent, name);
    state.parent = parent; S.parent = parent; persist(); const my = ++runId; curRoot = root;
    const list = ['Creating project files', 'Setting package ID'].concat(gs ? ['Adding Firebase config'] : [], ['Opening project']); let i = 0;
    q('#sx-log').textContent = ''; q('#sx-det').open = false; show('busy'); paint(name, list, 0);
    try {
      fs.mkdirSync(parent, { recursive: true });
      await runOviora(['create', name, '--package', pkg, '--plain'], parent, my);
      if (my !== runId) return;
      if (!fs.existsSync(root)) throw new Error('oviora finished, but the project folder was not found: ' + root);
      // first run can leave default files out: generate them, then check
      const has = f => walk(root, p => path.basename(p) == f).length > 0;
      for (const cmd of ['restore', 'sync']) {
        if (has('MainActivity.java') && has('AndroidManifest.xml')) break;
        await runOviora([cmd], root, my);
        if (my !== runId) return;
      }
      const missing = ['MainActivity.java', 'AndroidManifest.xml'].filter(f => !has(f));
      if (missing.length) throw new Error('Not generated: ' + missing.join(', ') + '. See the details below.');
      paint(name, list, ++i); const n = applyPackage(root, pkg); q('#sx-log').textContent += '\nPackage ID set to ' + pkg + (n ? ' (' + n + ' files updated)' : '') + '\n';
      if (gs) {
        paint(name, list, ++i); const dest = path.join(root, 'oviora', 'firebase', 'google-services.json');
        fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, gs.text);
      }
      paint(name, list, ++i); await new Promise(r => setTimeout(r, 250));
      openProject(root); paint(name, list, list.length); show('home');   // card is hidden now; next time it opens on Home
      $name.value = $pkg.value = ''; gs = null; q('#sx-gsn').textContent = 'No file chosen'; q('[data-act=gsx]').hidden = true; for (const k in touched) delete touched[k];
    } catch (e) {
      if (my !== runId) return;   // cancelled, or replaced by a newer run
      paint(name, list, i, e.message);
    }
  }
  function cancelCreate() {
    runId++; const c = proc; proc = null;   // the old run is now stale: nothing it does later touches the screen
    if (c) { if (WIN) cp.exec('taskkill /pid ' + c.pid + ' /t /f'); else c.kill(); }
    show('new'); note('Cancelled. A partly created folder may remain at ' + curRoot);
  }

  /* ===== clicks ===== */
  const go = url => url ? shell.openExternal(url) : note('This link is not set yet. Add it at the top of start.js.');
  sx.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, p = state.projects[+b.dataset.i];
    if (a == 'theme') { const t = document.querySelector('#setm [data-m="' + b.dataset.m + '"]'); if (t) t.click(); syncTheme(); }
    else if (a == 'home') show('home');
    else if (a == 'new') show('new');
    else if (a == 'keys' || a == 'about') show(a);
    else if (a == 'docs') go(DOCS_URL); else if (a == 'issue') go(ISSUES_URL);
    else if (a == 'close') { if (S.dir) hideStart(); }
    else if (a == 'open') { if (!canLeave('Open another project')) return; const d = await ipcRenderer.invoke('pick-folder'); if (d) openProject(d); }
    else if (a == 'go' && p) {
      if (!fs.existsSync(p.dir)) { note('This folder no longer exists. Use the bin button to remove it from the list.'); return renderHome(); }
      if (canLeave('Open another project')) openProject(p.dir);
    }
    else if (a == 'rm' && p) { state.projects.splice(+b.dataset.i, 1); persist(); renderHome(); }
    else if (a == 'clear') {
      const s = b.querySelector('span');
      if (s.textContent == 'Clear All') { s.textContent = 'Click again to confirm'; clearT = setTimeout(() => s.textContent = 'Clear All', 3000); }
      else { state.projects = []; persist(); renderHome(); }
    }
    else if (a == 'browse') { const d = await ipcRenderer.invoke('pick-folder'); if (d) { state.parent = d; S.parent = d; persist(); $dir.value = d; touched.dir = true; check(false); } }
    else if (a == 'gs') { $file.value = ''; $file.click(); }
    else if (a == 'gsx') { gs = null; q('#sx-gsn').textContent = 'No file chosen'; b.hidden = true; check(false); }
    else if (a == 'gsuse' && gs) { $pkg.value = gs.pkgs[0]; touched.pkg = touched.pkgEdited = true; check(false); }
    else if (a == 'create') create();
    else if (a == 'cancel') cancelCreate();
  });
  sx.addEventListener('keydown', e => { if ((e.key == 'Enter' || e.key == ' ') && e.target.classList.contains('sx-row')) { e.preventDefault(); e.target.click(); } });
  start.addEventListener('mousedown', e => { if (e.target === start && S.dir && view != 'busy') hideStart(); });   // click outside the card closes it (only while a project is open)
  document.addEventListener('keydown', e => {
    if (e.key != 'Escape' || !isOpen() || view == 'busy') return;
    if (view != 'home') show('home'); else if (S.dir) hideStart();
  });
  // Switch project (top button or left rail) re-opens this card: always show fresh recents
  new MutationObserver(() => { if (isOpen() && view != 'busy') show(view == 'home' || !S.dir ? view : 'home'); }).observe(start, { attributes: true, attributeFilter: ['hidden', 'style'] });
  show('home');
})();
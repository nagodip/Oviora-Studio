/* ---------- Feature / permission health (static check) ---------- */
const FE = [
  ['Camera', 'CAMERA', /ACTION_IMAGE_CAPTURE|ACTION_VIDEO_CAPTURE|CameraManager|android\.hardware\.Camera/, true],
  ['Microphone', 'RECORD_AUDIO', /MediaRecorder|AudioRecord|SpeechRecognizer/, true],
  ['Location', 'ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION', /LocationManager|requestLocationUpdates|getLastKnownLocation/, true],
  ['Notifications', 'POST_NOTIFICATIONS', /Notification\.Builder|NotificationManager/, true],
  ['Storage', 'READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|READ_MEDIA_IMAGES', /getExternalStorage|ACTION_OPEN_DOCUMENT|ACTION_GET_CONTENT/, true],
  ['Internet', 'INTERNET', /HttpURLConnection|new URL\(|WebView/, false]
];
const ICON = { ok: '✔', warn: '⚠', fail: '✖', off: '○' };
function backup(f) {
  const d = path.join(S.dir, '.oviora-studio-backups'); fs.mkdirSync(d, { recursive: true });
  fs.copyFileSync(f, path.join(d, path.basename(f) + '.' + Date.now() + '.bak'));
}
function fixPerm(mfp, perm) {
  backup(mfp);
  fs.writeFileSync(mfp, rd(mfp).replace(/<application/, '    <uses-permission android:name="android.permission.' + perm + '" />\n    <application'));
  health(); msg('Permission added: ' + perm);
}
function health() {
  const el = $('#health'); el.innerHTML = ''; if (!S.dir) return;
  const java = walk(S.dir, f => f.endsWith('.java')).map(rd).join('\n');
  const mfp = walk(S.dir, f => /AndroidManifest\.xml$/.test(f))[0], mf = mfp ? rd(mfp) : '', rows = [];
  for (const [name, p, rx, rt] of FE) {
    const pm = new RegExp('uses-permission[^>]*android\\.permission\\.(' + p + ')').test(mf), used = rx.test(java);
    const rq = !rt || (new RegExp('permission\\.(' + p + ')').test(java) && /requestPermissions|checkSelfPermission/.test(java));
    const dn = !rt || /onRequestPermissionsResult/.test(java), miss = [];
    if (used && !pm) miss.push('permission missing in manifest');
    if (pm && !used) miss.push('permission declared but not used in code');
    if (used && pm && !rq) miss.push('no runtime permission request');
    if (used && pm && !dn) miss.push('no denial handling');
    rows.push({ name, miss, st: !used && !pm ? 'off' : (used && !pm) ? 'fail' : miss.length ? 'warn' : 'ok', fix: used && !pm && mfp ? p.split('|')[0] : null });
  }
  const gs = walk(S.dir, f => /google-services\.json$/.test(f)).length > 0;
  const gr = walk(S.dir, f => /build\.gradle(\.kts)?$/.test(f)).map(rd).join('\n'), dep = /firebase-auth|firebase-bom/.test(gr), use = /FirebaseAuth/.test(java), am = [];
  if (use && !gs) am.push('google-services.json not found');
  if (use && !dep) am.push('firebase-auth dependency missing in Gradle');
  if (!use && (gs || dep)) am.push('config present but FirebaseAuth not used in code');
  rows.unshift({ name: 'Authentication (Firebase)', miss: am, st: !use && !gs && !dep ? 'off' : (use && (!gs || !dep)) ? 'fail' : am.length ? 'warn' : 'ok' });
  for (const r of rows) {
    const d = document.createElement('div'); d.className = 'hrow';
    d.innerHTML = '<span class="ic ' + r.st + '">' + ICON[r.st] + '</span>' + r.name + r.miss.map(m => '<small>' + m + '</small>').join('');
    if (r.fix) { const b = document.createElement('button'); b.textContent = 'Fix: add ' + r.fix; b.style.marginTop = '6px'; b.onclick = () => fixPerm(mfp, r.fix); d.appendChild(b); }
    el.appendChild(d);
  }
  const note = document.createElement('small'); note.style.color = 'var(--mu)';
  note.textContent = 'Static check: ✔ means all pieces were found; it does not guarantee the app works on a device.'; el.appendChild(note);
}

/* ---------- Project open / create / save ---------- */
function loadFile(f) {
  const t = rd(f);
  try { S.doc = parse(t); } catch (e) { msg('Could not read XML: ' + path.basename(f)); return; }
  S.decl = /^\s*<\?xml/.test(t); S.file = f; S.sel = null; S.undo = []; S.dirty = false;
  document.querySelectorAll('.scr').forEach(x => x.style.color = x.dataset.f == f ? 'var(--ac)' : '');
  refresh(); msg('Opened ' + path.relative(S.dir, f));
}
function save() {
  if (document.activeElement) document.activeElement.blur(); // apply the property that is still being typed
  if (!S.file || !S.doc) { alert('Not saved: no layout XML is open.'); return false; }
  try {
    saveDrawables();
    backup(S.file);
    let t = ser(); if (S.decl && !t.startsWith('<?xml')) t = '<?xml version="1.0" encoding="utf-8"?>\n' + t;
    fs.writeFileSync(S.file, t);
    if (S.bars) saveBars();
  } catch (e) { alert('Save failed: ' + e.message); return false; }
  S.dirty = false; refresh(); health(); msg('✔ Saved: ' + S.file); return true;
}
function saveDrawables() {
  const D = S.newDrawables || {}, doc = ser(), dir = drawDir(); let made = false;
  for (const k in D) {
    if (!doc.includes('@drawable/' + k + '"')) continue; // skip shapes the layout no longer uses
    if (!made) { fs.mkdirSync(dir, { recursive: true }); made = true; }
    const f = path.join(dir, k + '.xml'); if (fs.existsSync(f) && rd(f) == D[k]) continue;
    fs.writeFileSync(f, D[k]);
  }
  S.newDrawables = {};
}
function saveBars() {
  const f = styleFile(); if (!f) throw new Error('values/styles.xml not found; bar colors were not saved');
  let t = rd(f);
  for (const [inp, name] of BARS) {
    const item = '<item name="android:' + name + '">' + $(inp).value.toUpperCase() + '</item>';
    const rx = new RegExp('<item name="android:' + name + '">[^<]*</item>', 'g');
    if (rx.test(t)) t = t.replace(rx, item);
    else if (t.includes('</style>')) t = t.replace('</style>', '    ' + item + '\n    </style>');
    else throw new Error('No <style> found in styles.xml');
  }
  backup(f); fs.writeFileSync(f, t); S.bars = false;
}
function openScreen(f) {
  if (S.dirty && confirm('You have unsaved changes. Save them?') && !save()) return;
  loadFile(f);
}
function openProject(dir) {
  S.dir = dir; S.doc = null; S.file = ''; loadRes();
  $('#pname-top').textContent = path.basename(dir);
  const sf = styleFile() ? rd(styleFile()) : ''; S.bars = false;
  for (const [inp, name] of BARS) { const m = new RegExp(name + '">([^<]+)<').exec(sf), c = m && css(m[1]); $(inp).value = c && c.length == 7 ? c.toLowerCase() : '#000000'; }
  const files = layouts(), el = $('#screens'); el.innerHTML = '';
  for (const f of files) {
    const r = document.createElement('div'); r.className = 'ly scr'; r.dataset.f = f; r.textContent = path.basename(f);
    r.onclick = () => openScreen(f); el.appendChild(r);
  }
  $('#start').hidden = true; $('#start').style.display = 'none'; refresh(); health();
  if (files.length) loadFile(files[0]); else msg('No oviora/layout/*.xml found in this folder. Is this an Oviora project folder?');
}


/* ---------- One-click feature setup (matches the oviora builder: plain Java, no AndroidX) ---------- */
(() => {
  // [title, what it does, permission, default class, Java members]
  const F = [
    ['Camera', 'Opens the camera to take a photo', 'CAMERA', 'CameraHelper',
      'public static void open(Activity a) {\n        if (ask(a)) a.startActivityForResult(new android.content.Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE), 101);\n    }'],
    ['Microphone', 'Records sound', 'RECORD_AUDIO', 'MicHelper',
      'public static android.media.MediaRecorder start(Activity a) throws java.io.IOException {\n        if (!ask(a)) return null;\n        android.media.MediaRecorder r = new android.media.MediaRecorder();\n        r.setAudioSource(android.media.MediaRecorder.AudioSource.MIC);\n        r.setOutputFormat(android.media.MediaRecorder.OutputFormat.MPEG_4);\n        r.setAudioEncoder(android.media.MediaRecorder.AudioEncoder.AAC);\n        r.setOutputFile(a.getFilesDir() + "/voice.m4a");\n        r.prepare();\n        r.start();\n        return r;\n    }'],
    ['Location', 'Gets the last known position of the phone', 'ACCESS_FINE_LOCATION', 'LocationHelper',
      'public static android.location.Location last(Activity a) {\n        if (!ask(a)) return null;\n        android.location.LocationManager m = (android.location.LocationManager) a.getSystemService("location");\n        return m.getLastKnownLocation(android.location.LocationManager.GPS_PROVIDER);\n    }'],
    ['Notifications', 'Shows a message in the notification bar', 'POST_NOTIFICATIONS', 'NotifyHelper',
      'public static void show(Activity a, String text) {\n        if (Build.VERSION.SDK_INT >= 33 && !ask(a)) return;\n        android.app.NotificationManager m = (android.app.NotificationManager) a.getSystemService("notification");\n        android.app.Notification.Builder b;\n        if (Build.VERSION.SDK_INT >= 26) {\n            m.createNotificationChannel(new android.app.NotificationChannel("main", "General", 3));\n            b = new android.app.Notification.Builder(a, "main");\n        } else b = new android.app.Notification.Builder(a);\n        m.notify(1, b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(text).build());\n    }']
  ];
  const el = (tag, text, css) => { const e = document.createElement(tag); if (text) e.textContent = text; if (css) e.style.cssText = css; return e; };
  const mainFile = () => path.join(S.dir, 'oviora', 'java', 'MainActivity.java');

  function install([title, , perm, , body], cls, atStart) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(cls) || cls == 'MainActivity') throw new Error('Class name: start with a capital letter, letters and digits only');
    const mfp = path.join(S.dir, 'app', 'src', 'main', 'AndroidManifest.xml'), main = mainFile();
    if (!fs.existsSync(mfp) || !fs.existsSync(main)) throw new Error('Open a project made with "oviora create"');
    const pkg = (/^\s*package\s+([\w.]+)\s*;/m.exec(rd(main)) || [])[1];
    if (!pkg) throw new Error('Package line not found in MainActivity.java');
    const out = path.join(path.dirname(main), cls + '.java');
    if (fs.existsSync(out)) throw new Error(cls + '.java already exists. Choose another name');
    fs.writeFileSync(out, 'package ' + pkg + ';\n\nimport android.app.Activity;\nimport android.os.Build;\n\npublic class ' + cls + ' {\n\n' +
      '    public static boolean ask(Activity a) {\n        if (Build.VERSION.SDK_INT < 23 || a.checkSelfPermission("android.permission.' + perm + '") == 0) return true;\n' +
      '        a.requestPermissions(new String[]{"android.permission.' + perm + '"}, 100);\n        return false;\n    }\n\n    ' + body + '\n}\n');
    if (!rd(mfp).includes('android.permission.' + perm + '"')) fixPerm(mfp, perm);
    let note = title + ' added: oviora/java/' + cls + '.java';
    if (atStart) {
      const src = rd(main), line = /setContentView\([^;]*\);/;
      // Android shows only one permission request at a time
      if (/Helper\.ask\(this\)|\.ask\(this\);/.test(src) || !line.test(src)) note += '. Call ' + cls + '.ask(this) yourself';
      else { backup(main); fs.writeFileSync(main, src.replace(line, m => m + '\n        ' + cls + '.ask(this);')); }
    }
    return note;
  }

  // Firebase: only the config file can be set up today, because the builder has no Firebase SDK
  function firebaseConfig(file) {
    return file.text().then(text => {
      const names = (JSON.parse(text).client || []).map(c => c.client_info?.android_client_info?.package_name);
      const pkg = (/^\s*package\s+([\w.]+)\s*;/m.exec(rd(mainFile())) || [])[1];
      if (!names.includes(pkg)) throw new Error('This file is not for the package ' + pkg);
      const out = path.join(S.dir, 'oviora', 'firebase', 'google-services.json');
      fs.mkdirSync(path.dirname(out), { recursive: true }); if (fs.existsSync(out)) backup(out); fs.writeFileSync(out, text);
    });
  }

  function dialog(title, info, build) {
    const bg = el('div', '', 'position:fixed;inset:0;background:#0008;z-index:999;display:flex;align-items:center;justify-content:center');
    const box = el('div', '', 'background:#fff;color:#111;padding:18px;border-radius:14px;width:340px;display:flex;flex-direction:column;gap:10px');
    const err = el('small', '', 'color:#b91c1c'), close = el('button', 'Close');
    close.onclick = () => bg.remove();
    box.append(el('b', title), el('small', info)); build(box, e => err.textContent = e, () => bg.remove()); box.append(err, close);
    bg.appendChild(box); document.body.appendChild(bg);
  }

  const setup = f => dialog(f[0], f[1] + '. Adds permission ' + f[2] + ' and a Java file in oviora/java.', (box, fail, done) => {
    const name = el('input'); name.type = 'text'; name.value = f[3];
    const chk = el('input'); chk.type = 'checkbox'; const lab = el('label'); lab.append(chk, ' Ask permission when the app opens');
    const go = el('button', 'Set up');
    go.onclick = () => { try { const note = install(f, name.value.trim(), chk.checked); done(); health(); msg(note); } catch (e) { fail(e.message); } };
    box.append(el('small', 'Java file name'), name, lab, go);
  });
  const firebase = t => dialog('Firebase ' + t, 'Choose google-services.json from your Firebase console. The builder cannot add the Firebase SDK yet, so login and database code is not generated.', (box, fail) => {
    const inp = el('input'); inp.type = 'file'; inp.accept = '.json';
    inp.onchange = () => firebaseConfig(inp.files[0]).then(() => fail('Saved in oviora/firebase')).catch(e => fail(e.message));
    box.appendChild(inp);
  });

  // line icons in the same style as the rest of the app (.ico in index.html)
  const ICONS = {
    Camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    Microphone: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"/>',
    Location: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    Notifications: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
    Storage: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8"/>',
    Internet: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z"/>',
    Authentication: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    Database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>'
  };

  // [name, code pattern, permission pattern, setup index]
  const CARDS = [
    ['Camera', FE[0][2], FE[0][1], 0], ['Microphone', FE[1][2], FE[1][1], 1],
    ['Location', FE[2][2], FE[2][1], 2], ['Notifications', FE[3][2], FE[3][1], 3],
    ['Storage', /SharedPreferences|openFileOutput|getFilesDir\(\)\s*,|SQLiteOpenHelper|getExternalStorage|ACTION_OPEN_DOCUMENT/, null],
    ['Internet', FE[5][2], 'INTERNET'],
    ['Authentication', /FirebaseAuth/, null], ['Database', /FirebaseDatabase/, null]
  ];
  // comments are removed so that commented-out code does not count
  const code = () => walk(path.join(S.dir, 'oviora', 'java'), f => f.endsWith('.java')).map(rd).join('\n').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1');

  function status([name, rx, perm], java, mf) {
    if (!rx.test(java)) return ['off', 'Not added'];
    if (name == 'Authentication' || name == 'Database') return ['warn', 'Code found, but the builder has no Firebase SDK yet'];
    if (perm && !new RegExp('uses-permission[^>]*android\\.permission\\.(' + perm + ')"').test(mf)) return ['warn', 'Permission missing in manifest'];
    if (perm && perm != 'INTERNET' && !/requestPermissions/.test(java)) return ['warn', 'Code never asks the user for permission'];
    return ['ok', 'Added'];
  }

  let watchers = [], watched = null, timer;
  function watch() {
    if (watched === S.dir) return;
    watchers.forEach(w => w.close()); watchers = []; watched = S.dir;
    for (const d of [['oviora', 'java'], ['app', 'src', 'main']]) {
      try { watchers.push(fs.watch(path.join(S.dir, ...d), () => { clearTimeout(timer); timer = setTimeout(health, 400); })); } catch (e) { watched = null; }
    }
  }

  const baseHealth = health;
  health = function () {
    baseHealth.apply(this, arguments);
    if (!S.dir) return;
    watch();
    const java = code(), mfp = path.join(S.dir, 'app', 'src', 'main', 'AndroidManifest.xml'), mf = fs.existsSync(mfp) ? rd(mfp) : '';
    const grid = el('div', '', 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px');
    for (const c of CARDS) {
      const [name, , , i] = c, [st, text] = status(c, java, mf);
      const color = { ok: '#16a34a', warn: '#d97706', off: '#9ca3af' }[st];
      const b = el('button', '', 'position:relative;height:auto;padding:12px 4px;display:flex;flex-direction:column;align-items:center;gap:4px;border:2px solid ' + color + ';border-radius:12px');
      b.title = text;
      const ic = el('span', '', 'display:flex'); ic.innerHTML = '<svg class="ico" viewBox="0 0 24 24" style="width:28px;height:28px">' + ICONS[name] + '</svg>';
      b.append(ic, el('span', name, 'font-size:12px'),
        el('span', { ok: '✓✓', warn: '⚠', off: '＋' }[st], 'position:absolute;top:2px;right:6px;font-weight:bold;color:' + color));
      b.onclick = () => {
        if (st == 'off' && F[i]) return setup(F[i]);
        if (st == 'off' && (name == 'Authentication' || name == 'Database')) return firebase(name);
        dialog(name, st == 'off' ? 'No code for this yet. Write it in oviora/java and this card updates by itself.' : text, () => {});
      };
      grid.appendChild(b);
    }
    $('#health').prepend(grid);
  };
})();
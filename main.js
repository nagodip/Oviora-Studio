const { app, BrowserWindow, ipcMain, dialog } = require('electron');
app.commandLine.appendSwitch('remote-debugging-port', '9222'); // Chrome DevTools: chrome://inspect

function createWindow() {
  const w = new BrowserWindow({
    width: 1280, height: 780, backgroundColor: '#0F0F14',
    // content starts beside the minimize/maximize buttons (no separate OS title bar row)
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#F6F5FC', symbolColor: '#6D28D9', height: 46 },
    icon: require('fs').existsSync(require('path').join(__dirname, 'logo.png')) ? require('path').join(__dirname, 'logo.png') : undefined,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  w.setMenuBarVisibility(false);
  w.loadFile('index.html');
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

ipcMain.handle('pick-folder', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});

// window buttons (minimize / maximize / close) follow the app theme, sent from ui.js
ipcMain.on('titlebar', (e, o) => {
  try { const w = BrowserWindow.fromWebContents(e.sender); if (w && o) w.setTitleBarOverlay({ color: o.color, symbolColor: o.symbol, height: 46 }); } catch (err) {}
});

// ---------- real terminal: node-pty must live in the MAIN process ----------
// (inside the renderer it fails with "V8 platform ... does not support creating Workers")
let pty = null, ptyErr = '';
try { pty = require('node-pty'); } catch (e) { ptyErr = String(e.message || e).split('\n')[0]; }
const PTYS = new Map(); let ptyNext = 1;
ipcMain.on('pty-available', e => { e.returnValue = { ok: !!pty, err: ptyErr }; });
ipcMain.on('pty-spawn', (e, o) => {
  if (!pty) { e.returnValue = { error: ptyErr || 'node-pty missing' }; return; }
  try {
    const id = ptyNext++, sender = e.sender;
    const p = pty.spawn(o.file, o.args || [], { name: 'xterm-256color', cols: o.cols || 100, rows: o.rows || 14, cwd: o.cwd, env: Object.assign({}, process.env, o.env || {}) });
    PTYS.set(id, p);
    p.onData(d => { try { if (!sender.isDestroyed()) sender.send('pty-data', id, d); } catch (x) {} });
    p.onExit(x => { PTYS.delete(id); try { if (!sender.isDestroyed()) sender.send('pty-exit', id, x.exitCode); } catch (y) {} });
    e.returnValue = { id };
  } catch (err) { e.returnValue = { error: String(err.message || err) }; }
});
ipcMain.on('pty-write', (e, id, d) => { try { const p = PTYS.get(id); if (p) p.write(d); } catch (x) {} });
ipcMain.on('pty-resize', (e, id, c, r) => { try { const p = PTYS.get(id); if (p) p.resize(c, r); } catch (x) {} });
ipcMain.on('pty-kill', (e, id) => { try { const p = PTYS.get(id); if (p) p.kill(); } catch (x) {} PTYS.delete(id); });
app.on('before-quit', () => { for (const p of PTYS.values()) { try { p.kill(); } catch (x) {} } PTYS.clear(); });

// Fluid Reader desktop shell. Serves the app from inside the package on the app:// scheme (so storage, workers and
// text recognition behave as on the web) and gives the page the same desktop functions it uses when installed from Claude:
// files in Documents\Fluid Reader, backups, showing a file in Explorer. The app makes no network requests.
const { app, BrowserWindow, protocol, ipcMain, shell, dialog, Menu, nativeImage } = require('electron');
const path = require('path'), fs = require('fs'), fsp = fs.promises, os = require('os');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

const APP_DIR = path.join(__dirname, 'app');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf', '.ico': 'image/x-icon' };

// "~/Documents/..." as the page writes it becomes the user's real Documents folder (which may be redirected, e.g. to a synced folder).
function real(p) {
  if (typeof p !== 'string' || !p) throw new Error('No path given');
  if (p === '~' || p.startsWith('~/') || p.startsWith('~\\')) {
    const rest = p.slice(2).replace(/\\/g, '/');
    if (rest === 'Documents' || rest.startsWith('Documents/')) return path.join(app.getPath('documents'), rest.slice('Documents'.length));
    return path.join(os.homedir(), rest);
  }
  return path.resolve(p);
}
const toBuf = d => typeof d === 'string' ? d : Buffer.from(d instanceof ArrayBuffer ? new Uint8Array(d) : d);

const H = {
  'fs.readFile': async (p, enc) => { const b = await fsp.readFile(real(p)); return enc ? b.toString(enc) : new Uint8Array(b.buffer, b.byteOffset, b.byteLength); },
  'fs.writeFile': async (p, data, enc) => { await fsp.writeFile(real(p), toBuf(data), typeof data === 'string' ? (enc || 'utf8') : undefined); },
  'fs.exists': async p => { try { await fsp.access(real(p)); return true } catch (e) { return false } },
  'fs.mkdir': async (p, o) => { await fsp.mkdir(real(p), { recursive: !!(o && o.recursive) }); },
  'fs.rename': async (a, b) => { await fsp.rename(real(a), real(b)); },
  'fs.readdir': async p => fsp.readdir(real(p)),
  'fs.rm': async p => { await fsp.rm(real(p), { force: true }); },
  'fs.unlink': async p => { await fsp.unlink(real(p)); },
  'shell.showItemInFolder': async p => { shell.showItemInFolder(real(p)); },
  'shell.trashItem': async p => { await shell.trashItem(real(p)); },
  'shell.openPath': async p => { const r = await shell.openPath(real(p)); if (r) throw new Error(r); },
  'os.platform': async () => process.platform,
  'window.setOptions': async o => { const w = BrowserWindow.getAllWindows()[0]; if (w && o && o.minWidth && o.minHeight) w.setMinimumSize(Math.min(o.minWidth, 1200), Math.min(o.minHeight, 800)); },
  'dock.setIcon': async dataUrl => { const w = BrowserWindow.getAllWindows()[0]; try { if (w && typeof dataUrl === 'string') w.setIcon(nativeImage.createFromDataURL(dataUrl)); } catch (e) {} },
  'downloads.save': async (o) => {
    const w = BrowserWindow.getAllWindows()[0];
    const r = await dialog.showSaveDialog(w, { defaultPath: path.join(app.getPath('documents'), String(o && o.filename || 'file')) });
    if (r.canceled || !r.filePath) { const e = new Error('declined'); e.code = 'declined'; throw e; }
    await fsp.writeFile(r.filePath, toBuf(o.data)); return { path: r.filePath };
  }
};
ipcMain.handle('fr', async (e, name, args) => {
  if (!e.senderFrame || !String(e.senderFrame.url).startsWith('app://')) throw new Error('Not allowed');
  const f = H[name]; if (!f) throw new Error('Unknown function ' + name);
  return f(...(args || []));
});

function createWindow() {
  const w = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600, show: false, title: 'Fluid Reader', backgroundColor: '#ffffff',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: process.platform === 'win32' || process.platform === 'darwin' }
  });
  w.once('ready-to-show', () => w.show());
  // nothing leaves the app: links to the web open in the browser, other navigation is refused
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (ev, url) => { if (!url.startsWith('app://')) { ev.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  w.loadURL('app://fluid/index.html');
  return w;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    // the page is served from the package only; no request may reach another host
    protocol.handle('app', async req => {
      const u = new URL(req.url);
      let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
      const file = path.normalize(path.join(APP_DIR, rel));
      if (!file.startsWith(APP_DIR + path.sep)) return new Response('Not found', { status: 404 });
      try { const b = await fsp.readFile(file); return new Response(b, { headers: { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' } }); }
      catch (e) { return new Response('Not found', { status: 404 }); }
    });
    const { session } = require('electron');
    // Windows and macOS check spelling with the system's own checker. Elsewhere it would download dictionaries, so it is off there.
    if (process.platform !== 'win32' && process.platform !== 'darwin') {
      session.defaultSession.setSpellCheckerEnabled(false);
      session.defaultSession.setSpellCheckerDictionaryDownloadURL('app://fluid/no-dictionaries/');
    }
    session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(app|data|blob|devtools|chrome-extension):/.test(d.url) }));
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'clipboard-sanitized-write' || perm === 'clipboard-read' || perm === 'fullscreen'));
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}

// Gives the page window.claude.use('desktop') and use('downloads'), the same functions it uses when installed from Claude.
const { contextBridge, ipcRenderer } = require('electron');
const call = (name, ...args) => ipcRenderer.invoke('fr', name, args);
const desktop = {
  fs: {
    readFile: (p, enc) => call('fs.readFile', p, enc), writeFile: (p, d, enc) => call('fs.writeFile', p, d, enc),
    exists: p => call('fs.exists', p), mkdir: (p, o) => call('fs.mkdir', p, o), rename: (a, b) => call('fs.rename', a, b),
    readdir: p => call('fs.readdir', p), rm: p => call('fs.rm', p), unlink: p => call('fs.unlink', p)
  },
  shell: { showItemInFolder: p => call('shell.showItemInFolder', p), trashItem: p => call('shell.trashItem', p), openPath: p => call('shell.openPath', p) },
  os: { platform: () => call('os.platform') },
  permissions: { state: async () => 'granted', request: async l => Object.fromEntries((l || []).map(k => [k, 'granted'])), manage: async () => {} },
  app: { dock: { setIcon: u => call('dock.setIcon', u) } },
  window: { setOptions: o => call('window.setOptions', o) }
};
const downloads = { save: o => call('downloads.save', o) };
contextBridge.exposeInMainWorld('claude', { use: async name => name === 'desktop' ? desktop : name === 'downloads' ? downloads : null });

// Copies the app (index.html, vendor, fonts) from the repository root into desktop/app, which the desktop build packs.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'app');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(root, 'index.html'), path.join(out, 'index.html'));
for (const d of ['vendor', 'fonts']) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
console.log('App files copied to', out);

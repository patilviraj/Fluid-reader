/* Fluid Reader on Android: lets the app save files (to Downloads/Fluid Reader), receive files opened or shared
   from other apps, and close menus and dialogs with the Back button. */
(function () {
  if (window.__frShim || !window.FRAndroid) return;
  window.__frShim = true;
  var A = window.FRAndroid;
  function b64(u) { var s = '', C = 0x8000; for (var i = 0; i < u.length; i += C) s += String.fromCharCode.apply(null, u.subarray(i, i + C)); return btoa(s); }
  async function bytes(d) {
    if (typeof d === 'string') return new TextEncoder().encode(d);
    if (d instanceof ArrayBuffer) return new Uint8Array(d);
    if (typeof Blob !== 'undefined' && d instanceof Blob) return new Uint8Array(await d.arrayBuffer());
    if (ArrayBuffer.isView(d)) return new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    return new TextEncoder().encode(String(d));
  }
  function fail() { var e = new Error('The file could not be saved.'); e.code = 'failed'; return e; }
  async function save(o) {
    var u = await bytes(o && o.data), id = A.saveBegin(String((o && o.filename) || 'file'));
    if (!id) throw fail();
    var CH = 3 * 262144;
    for (var i = 0; i < u.length || i === 0; i += CH) {
      if (!A.saveChunk(id, b64(u.subarray(i, i + CH)))) throw fail();
      if (u.length <= CH) break;
      await new Promise(function (r) { setTimeout(r, 0); });
    }
    var p = A.saveEnd(id);
    if (!p) throw fail();
    return { path: p };
  }
  var downloads = { save: save };
  if (!window.claude) window.claude = { use: async function (n) { return n === 'downloads' ? downloads : null; } };

  var inc = {};
  window.__frIn = {
    begin: function (id, name, type) { inc[id] = { name: name, type: type, parts: [] }; },
    chunk: function (id, b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); inc[id].parts.push(u); },
    end: function (ids) {
      var files = ids.filter(function (id) { return inc[id]; }).map(function (id) { var f = inc[id]; delete inc[id]; return new File(f.parts, f.name, { type: f.type }); });
      if (!files.length) return;
      // hand them to the app's own file boxes, as if they had been chosen there
      var proj = files.every(function (f) { return /\.json$/i.test(f.name); }), tries = 0;
      (function go() {
        var inp = document.getElementById(proj ? 'fProj' : 'fDocs');
        if (!inp) { if (tries++ < 50) setTimeout(go, 300); return; }
        var dt = new DataTransfer();
        (proj ? files.slice(0, 1) : files).forEach(function (f) { dt.items.add(f); });
        inp.files = dt.files;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      })();
    }
  };

  function shown() {
    var n = 0, all = document.body ? document.body.querySelectorAll('*') : [];
    for (var i = 0; i < all.length; i++) {
      var e = all[i]; if (!e.offsetWidth && !e.offsetHeight) continue;
      var cs = getComputedStyle(e);
      if (cs.position === 'fixed' && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0') n++;
    }
    return n;
  }
  // Back: send Escape to whatever is open; report 'closed' when something went away.
  window.__frBack = function () {
    var before = shown(), t = document.activeElement || document.body;
    var ev = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
    t.dispatchEvent(new KeyboardEvent('keydown', ev));
    t.dispatchEvent(new KeyboardEvent('keyup', ev));
    if (t !== document.body && t.blur && /^(INPUT|TEXTAREA)$/.test(t.tagName) && shown() >= before) { t.blur(); return 'closed'; }
    return shown() < before ? 'closed' : 'none';
  };
})();

/* Starts the text recognition worker. The language data ships as script files
   (lang/eng.js, lang/hin.js, lang/mar.js), so requests for "<lang>.traineddata" are answered from them. */
(function () {
  var realFetch = self.fetch.bind(self);
  self.fetch = function (url, opts) {
    var m = String(url).match(/^(.*)\/([a-z_]+)\.traineddata(\.gz)?$/);
    if (!m) return realFetch(url, opts);
    try {
      importScripts(m[1] + '/' + m[2] + '.js');
      var s = atob(self.OCRLANG[m[2]]), a = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
      delete self.OCRLANG[m[2]];
      return Promise.resolve(new Response(a, { status: 200 }));
    } catch (e) { return Promise.reject(e); }
  };
})();
importScripts('worker.min.js');

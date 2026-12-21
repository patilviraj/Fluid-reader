// Drives the app inside the emulator through the WebView's debugging port.
const fs = require('fs');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let list = [];
  for (let i = 0; i < 30 && !list.length; i++) { try { list = (await (await fetch('http://127.0.0.1:9222/json')).json()).filter(t => t.type === 'page'); } catch (e) { } if (!list.length) await sleep(2000); }
  ok(list.length > 0, 'found the app page: ' + list.map(t => t.url).join(', '));
  if (!list.length) process.exit(1);
  const ws = new WebSocket(list[0].webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = {}; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait[d.id]) { wait[d.id](d); delete wait[d.id]; } };
  const send = (method, params) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr, t = 60000) => { const r = await Promise.race([send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }), sleep(t).then(() => ({ timeout: true }))]); if (r.timeout) return '__timeout'; if (r.result && r.result.exceptionDetails) return '__error ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300); return r.result && r.result.result ? r.result.result.value : undefined; };
  const until = async (expr, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await ev(expr) === true) return true; await sleep(1000); } return false; };

  ok(await ev('location.href') === 'https://appassets.androidplatform.net/index.html', 'served from inside the app: ' + await ev('location.href'));
  ok(await ev('document.title') !== '', 'title: ' + await ev('document.title'));
  ok(await ev('innerWidth+"x"+innerHeight') !== '', 'screen size: ' + await ev('innerWidth+"x"+innerHeight+" @"+devicePixelRatio'));
  ok(await until('document.querySelectorAll(".pg canvas").length>0', 60000), 'sample case PDF pages are drawn');
  ok(await ev('(async()=>!!(await window.claude.use("downloads")))()') === true, 'save bridge is there');
  const sv = String(await ev('(async()=>JSON.stringify(await (await window.claude.use("downloads")).save({filename:"phone test.txt",data:"saved on Android"})))()'));
  ok(sv.includes('Download/Fluid Reader'), 'saving a file works: ' + sv);
  ok(await ev('typeof window.__frBack') === 'function', 'Back handler present');
  await ev('document.getElementById("bFile")&&document.getElementById("bFile").click()'); await sleep(500);
  ok(await ev('window.__frBack()') === 'closed', 'Back closes the menu');

  // a scanned PDF arrives as if shared from another app, then text recognition runs on the phone
  const b64 = fs.readFileSync(process.argv[2]).toString('base64');
  await ev('__frIn.begin("t1","Phone scan.pdf","application/pdf")');
  for (let i = 0; i < b64.length; i += 393216) await ev('__frIn.chunk("t1",' + JSON.stringify(b64.slice(i, i + 393216)) + ')');
  await ev('__frIn.end(["t1"])');
  ok(await until('!!document.querySelector(".ocrb")', 60000), 'shared scan is added and shows the Recognise text bar');
  await ev('document.querySelector(".ocrb [data-ocr]").click()'); await sleep(800);
  await ev('[...document.querySelectorAll("#mdF button")].find(b=>/Start/.test(b.textContent)).click()');
  const t0 = Date.now();
  ok(await until('!document.querySelector(".ocrb")', 420000), 'text recognition finished in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  const words = await ev('[...document.querySelectorAll(".pg .textLayer span")].map(s=>s.textContent).join(" ")');
  ok(/Plaintiff/.test(words || ''), 'recognised English words: ' + String(words).slice(0, 80));
  ok(/साक्षी|बैंक/.test(words || ''), 'recognised Hindi words');
  // save a PDF into Downloads, so the shell script can share it back to the app from Android itself
  // (a different file from the scan added above: a comment line after the end makes it unique, so it is not reported as already added)
  const b64b = Buffer.concat([fs.readFileSync(process.argv[2]), Buffer.from('\n% shared copy\n')]).toString('base64');
  await ev('(async()=>{const s=atob(' + JSON.stringify(b64b) + '),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);await (await window.claude.use("downloads")).save({filename:"Shared from phone.pdf",data:u})})()');
  const ext = await ev('performance.getEntriesByType("resource").map(e=>e.name).filter(u=>!/^(https:\\/\\/appassets\\.androidplatform\\.net\\/|data:|blob:)/.test(u))');
  ok(Array.isArray(ext) && ext.length === 0, 'no outside requests ' + JSON.stringify(ext));
  console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); ws.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.message); process.exit(1); });

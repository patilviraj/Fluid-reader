// Second pass: checks that a PDF shared to the app from Android (a real share intent) was added.
let fails=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails++};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const list=(await (await fetch('http://127.0.0.1:9222/json')).json()).filter(t=>t.type==='page');
 const ws=new WebSocket(list[0].webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const w={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(w[d.id]){w[d.id](d);delete w[d.id]}};
 const ev=e=>new Promise(r=>{const i=++id;w[i]=d=>r(d.result&&d.result.result?d.result.result.value:undefined);ws.send(JSON.stringify({id:i,method:'Runtime.evaluate',params:{expression:e,returnByValue:true}}))});
 let found=false;for(let i=0;i<40&&!found;i++){found=await ev('JSON.parse(localStorage["fluid-reader-v2"]).docs.some(d=>/Shared from phone/.test(d.title))');if(!found)await sleep(1000)}
 ok(found,'a PDF shared from Android is added to the case');
 ok(await ev('document.querySelectorAll(".pg canvas").length>0'),'pages show');
 console.log(fails?'FAILED '+fails:'ALL PASSED');ws.close();process.exit(fails?1:0)})().catch(e=>{console.log('CRASH '+e.message);process.exit(1)});

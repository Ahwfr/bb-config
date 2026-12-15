import crypto from 'node:crypto';
const B='http://127.0.0.1:8787'; let fails=0; const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n); if(!c)fails++;};
const post=(p,b)=>fetch(B+p,{method:'POST',body:JSON.stringify(b)}).then(async r=>({s:r.status,j:await r.json().catch(()=>({}))}));
const a=(await post('/api/team',{name:'Ana'})).j; const code=a.code;
const qs=(x='')=>`?code=${code}&uid=${a.uid}&token=${a.token}${x}`;
const PART=32*1048576;
const data=crypto.randomBytes(70*1048576+12345); const hash=crypto.createHash('sha256').update(data).digest('hex');
let r=await fetch(B+'/api/media/start'+qs('&type=application%2Fzip&name=big.zip&size='+data.length),{method:'POST'}); let j=await r.json();
ok('start ok, 3 pieces of 32 MiB', r.status===200 && j.id && j.part===PART && j.parts===3);
const id=j.id;
ok('single request over 90 MB refused', await fetch(B+'/api/media'+qs('&type=a%2Fb'),{method:'POST',body:Buffer.alloc(95*1048576)}).then(r=>r.status===413,()=>true));
ok('wrong piece size refused', (await fetch(B+'/api/media/part'+qs('&id='+id+'&n=1'),{method:'POST',body:data.subarray(0,1000)})).status===400);
ok('finish with missing pieces refused', (await fetch(B+'/api/media/finish'+qs('&id='+id),{method:'POST'})).status===400);
for(let i=1;i<=3;i++){ const piece=data.subarray((i-1)*PART,Math.min(data.length,i*PART)); const x=await fetch(B+'/api/media/part'+qs(`&id=${id}&n=${i}`),{method:'POST',body:piece}); const xj=await x.json(); ok('piece '+i, x.status===200&&xj.done>=1); }
r=await fetch(B+'/api/media/finish'+qs('&id='+id),{method:'POST'}); j=await r.json();
ok('finish returns the file', r.status===200 && j.id===id && j.size===data.length && j.kind==='file');
const g=await fetch(`${B}/api/media/${code}/${id}`); const buf=Buffer.from(await g.arrayBuffer());
ok('70 MB file downloads identical', g.status===200 && crypto.createHash('sha256').update(buf).digest('hex')===hash);
const rg=await fetch(`${B}/api/media/${code}/${id}`,{headers:{range:'bytes=33554000-33555000'}}); ok('range across the piece boundary', rg.status===206 && Buffer.from(await rg.arrayBuffer()).equals(data.subarray(33554000,33555001)));
const u=await post('/api/usage',{code,uid:a.uid,token:a.token}); ok('usage counts the big file', u.j.used>=data.length && u.j.files===1);
// a second user cannot add pieces to someone else's upload; abort frees the reservation
const b=(await post('/api/join',{code,name:'Bob'})).j;
r=await fetch(B+'/api/media/start'+qs('&type=video%2Fmp4&name=v.mp4&size='+(40*1048576)),{method:'POST'}); const j2=await r.json();
const qb=(x='')=>`?code=${code}&uid=${b.uid}&token=${b.token}${x}`;
ok("another member cannot send pieces to my upload", (await fetch(B+'/api/media/part'+qb(`&id=${j2.id}&n=1`),{method:'POST',body:Buffer.alloc(PART)})).status===404);
await fetch(B+'/api/media/abort'+qs('&id='+j2.id),{method:'POST'});
ok('aborted upload cannot continue', (await fetch(B+'/api/media/part'+qs(`&id=${j2.id}&n=1`),{method:'POST',body:Buffer.alloc(PART)})).status===404);
ok('bad token refused on start', (await fetch(B+'/api/media/start?code='+code+'&uid='+a.uid+'&token=no&size=100',{method:'POST'})).status===401);
ok('size 0 refused', (await fetch(B+'/api/media/start'+qs('&size=0'),{method:'POST'})).status===400);
// 150 MB video: five pieces
const big=crypto.randomBytes(150*1048576); r=await fetch(B+'/api/media/start'+qs('&type=video%2Fmp4&name=big.mp4&size='+big.length),{method:'POST'}); j=await r.json(); ok('150 MB starts: 5 pieces', j.parts===5);
for(let i=1;i<=j.parts;i++){ const x=await fetch(B+'/api/media/part'+qs(`&id=${j.id}&n=${i}`),{method:'POST',body:big.subarray((i-1)*PART,Math.min(big.length,i*PART))}); if(x.status!==200) ok('piece '+i+' '+x.status,false); await x.arrayBuffer(); }
r=await fetch(B+'/api/media/finish'+qs('&id='+j.id),{method:'POST'}); const fj=await r.json(); ok('150 MB video finished as video', r.status===200&&fj.kind==='video'&&fj.size===big.length);
const hr=await fetch(`${B}/api/media/${code}/${fj.id}`,{method:'HEAD'}); ok('HEAD reports the size', hr.headers.get('content-length')===String(big.length)&&/^video/.test(hr.headers.get('content-type')));
console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);

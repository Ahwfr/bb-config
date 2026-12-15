const B='http://127.0.0.1:8787';
const post=async(p,b)=>{const r=await fetch(B+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});return {s:r.status,j:await r.json()}};
let fails=0; const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n); if(!c)fails++;};
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const a=await post('/api/team',{name:'Ann',avatar:2}); const code=a.j.code;
const b=await post('/api/join',{code,name:'Bob',avatar:3});
const open=(who)=>new Promise((res)=>{const ws=new WebSocket(`ws://127.0.0.1:8787/api/ws?code=${code}&uid=${who.uid}&token=${who.token}`);const st={ws,msgs:[],last:null};ws.onmessage=(e)=>{const m=JSON.parse(e.data);st.msgs.push(m);st.last=m.state;};ws.onopen=()=>res(st);ws.onerror=()=>res(null);});
const wa=await open(a.j), wb=await open(b.j); await sleep(300);
const send=(w,id,op)=>w.ws.send(JSON.stringify({t:'op',id,op}));
send(wa,'c1',{op:'chat',msg:{id:'m1',text:'hello'}}); await sleep(200);
send(wb,'c2',{op:'chat',msg:{id:'m2',text:'hi back',re:'m1'}}); await sleep(300);
ok('reply keeps the reference', wa.last.chat.find(m=>m.id==='m2')?.re==='m1');
ok('plain message has no reference', wa.last.chat.find(m=>m.id==='m1')?.re===undefined);
send(wb,'c3',{op:'chatedit',id:'m1',text:'hacked'}); await sleep(250);
ok("cannot edit someone else's message", wb.last.chat.find(m=>m.id==='m1').text==='hello');
send(wa,'c4',{op:'chatedit',id:'m1',text:'hello team'}); await sleep(250);
const m1=wb.last.chat.find(m=>m.id==='m1');
ok('author edits, other sees it marked edited', m1.text==='hello team' && m1.edited===true);
ok('edit keeps its place', wb.last.chat[0].id==='m1');
send(wa,'c5',{op:'chatedit',id:'m1',text:'   '}); await sleep(200);
ok('cannot edit to empty', wa.last.chat.find(m=>m.id==='m1').text==='hello team');
send(wb,'c6',{op:'chatdel',id:'m1'}); await sleep(250);
ok("cannot delete someone else's message", wa.last.chat.some(m=>m.id==='m1'));
send(wa,'c7',{op:'chatdel',id:'m1'}); await sleep(250);
ok('author deletes; both sides drop it', !wa.last.chat.some(m=>m.id==='m1') && !wb.last.chat.some(m=>m.id==='m1'));
ok('reply to a deleted message stays', wb.last.chat.some(m=>m.id==='m2'));
// delete a message with a file: bytes go too
const up=await fetch(`${B}/api/media?code=${code}&uid=${a.j.uid}&token=${a.j.token}&type=text%2Fplain&name=a.txt`,{method:'POST',body:'hello file',headers:{'content-type':'text/plain'}});
const uj=await up.json().catch(()=>({})); ok('upload for delete test ('+up.status+')', up.status===200 && uj.id);
if(uj.id){
  send(wa,'c8',{op:'chat',msg:{id:'m3',text:'',media:[{id:uj.id,kind:'file',name:'a.txt',size:10}]}}); await sleep(300);
  const g1=await fetch(`${B}/api/media/${code}/${uj.id}`,{}); ok('file readable before delete', g1.status===200); await g1.arrayBuffer();
  send(wa,'c9',{op:'chatdel',id:'m3'}); await sleep(400);
  const g2=await fetch(`${B}/api/media/${code}/${uj.id}`,{}); ok('file gone after the message is deleted', g2.status===404 || g2.status===410); await g2.arrayBuffer();
}
console.log(fails?`${fails} FAILED`:'ALL PASSED'); process.exit(fails?1:0);

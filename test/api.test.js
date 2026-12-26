const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {createServer}=require('../server');
const {createStore,LocalStore}=require('../storage');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
process.env.NODE_ENV='test';
const coordinator='test-coordinator-key-1234567890';
const volunteer='test-volunteer-key-1234567890';
const backup='test-backup-key-abcdefghijklmnop';
let server,root,id;
before(async()=>{server=createServer(await createStore({STORAGE:'memory',NODE_ENV:'test'}),{coordinator,volunteer,backup});server.listen(0,'127.0.0.1');await once(server,'listening');root='http://127.0.0.1:'+server.address().port;});
after(async()=>{await new Promise(resolve=>server.close(resolve));});
async function req(route,{method='GET',key,body}={}){
  const headers={};if(key)headers.Authorization='Bearer '+key;if(body!==undefined)headers['Content-Type']='application/json';
  const res=await fetch(root+route,{method,headers,body:body!==undefined?JSON.stringify(body):undefined});
  return {status:res.status,data:await res.json(),headers:res.headers};
}
const newNeed={shelter:'مركز تجريبي جديد',area:'غزة',skill:'تعليمي',description:'مراجعة دروس تجريبية',priority:'عاجل'};
test('home page and security headers; no embedded credential',async()=>{const r=await fetch(root+'/');assert.equal(r.status,200);assert.ok(r.headers.get('content-security-policy'));const html=await r.text();assert.ok(html.includes('وِصال'));assert.ok(!html.includes(coordinator));assert.ok(!html.includes('gaza-admin-123'));});
test('50 unique realistic sample records and pagination',async()=>{const r=await req('/api/needs?pageSize=50');assert.equal(r.status,200);assert.equal(r.data.total,50);assert.equal(new Set(r.data.items.map(x=>x.id)).size,50);assert.equal(r.data.items.length,50);assert.equal((await req('/api/needs')).data.items.length,10);});
test('public filtered matching by area, skill, open status',async()=>{const q=new URLSearchParams({area:'غزة',skill:'تعليمي',status:'مفتوح'});const r=await req('/api/needs?'+q);assert.equal(r.status,200);assert.ok(r.data.total>0);assert.ok(r.data.items.every(x=>x.area==='غزة'&&x.skill==='تعليمي'&&x.status==='مفتوح'));});
test('invalid filter and page size rejected',async()=>{assert.equal((await req('/api/needs?pageSize=51')).status,400);assert.equal((await req('/api/needs?area=unknown')).status,400);});
test('login and role separation',async()=>{assert.equal((await req('/api/session',{key:'wrong'})).status,401);assert.equal((await req('/api/session',{key:coordinator})).data.role,'coordinator');assert.equal((await req('/api/session',{key:volunteer})).data.role,'volunteer');});
test('unauthenticated and wrong-role writes blocked',async()=>{assert.equal((await req('/api/needs',{method:'POST',body:newNeed})).status,401);assert.equal((await req('/api/needs',{method:'POST',key:volunteer,body:newNeed})).status,403);assert.equal((await req('/api/needs/sample-001',{method:'PUT',body:{status:'مكتمل'}})).status,401);assert.equal((await req('/api/needs/sample-001',{method:'DELETE',key:volunteer})).status,403);});
test('coordinator creates need, rejects invalid body',async()=>{assert.equal((await req('/api/needs',{method:'POST',key:coordinator,body:{...newNeed,area:'invalid'}})).status,400);const r=await req('/api/needs',{method:'POST',key:coordinator,body:newNeed});assert.equal(r.status,201);assert.equal(r.data.status,'مفتوح');assert.equal(r.data.description,newNeed.description);id=r.data.id;assert.equal((await req('/api/needs')).data.total,51);});
test('coordinator updates need details and status',async()=>{const r=await req('/api/needs/'+id,{method:'PUT',key:coordinator,body:{status:'مكتمل',description:'تمت المهمة'}});assert.equal(r.status,200);assert.equal(r.data.status,'مكتمل');assert.equal(r.data.description,'تمت المهمة');assert.equal((await req('/api/needs/'+id,{method:'PUT',key:coordinator,body:{status:'invalid'}})).status,400);});
test('coordinator deletes need and gets 404 for absent record',async()=>{assert.equal((await req('/api/needs/'+id,{method:'DELETE',key:coordinator})).status,200);assert.equal((await req('/api/needs/'+id,{method:'DELETE',key:coordinator})).status,404);assert.equal((await req('/api/needs')).data.total,50);});
test('volunteer registers a fictitious profile; access to list is restricted',async()=>{const b={alias:'Volunteer-01',area:'غزة',skill:'تعليمي'};assert.equal((await req('/api/volunteers',{method:'POST',body:b})).status,401);assert.equal((await req('/api/volunteers',{method:'POST',key:coordinator,body:b})).status,403);const r=await req('/api/volunteers',{method:'POST',key:volunteer,body:b});assert.equal(r.status,201);assert.equal((await req('/api/volunteers')).status,401);assert.equal((await req('/api/volunteers',{key:volunteer})).status,403);assert.ok((await req('/api/volunteers',{key:coordinator})).data.items.some(x=>x.alias===b.alias));});
test('local persistence keeps a deliberate deletion across restart',async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'volunteer-test-'));try{const f=path.join(dir,'records.json');const first=new LocalStore(f);await first.init();assert.equal((await first.list('need')).length,50);await first.delete('need','sample-001');const second=new LocalStore(f);await second.init();assert.equal((await second.list('need')).length,49);assert.ok(!(await second.list('need')).some(x=>x.id==='sample-001'));}finally{await fs.rm(dir,{recursive:true,force:true});}});
test('production cannot fall back to local storage',async()=>{await assert.rejects(()=>createStore({NODE_ENV:'production',STORAGE:'local'}),/Production requires/);await assert.rejects(()=>createStore({NODE_ENV:'production',STORAGE:'firestore'}),/Firestore project/);});

test('backup export has a separate privilege, contains only synthetic records and no keys',async()=>{
  for(const key of [undefined,coordinator,volunteer]){
    const res=await req('/api/backup',{key});assert.equal(res.status,key?403:401);
  }
  const r=await req('/api/backup',{key:backup});assert.equal(r.status,200);assert.equal(r.data.needs.length,50);
  assert.ok(r.data.needs.every(x=>x.sample===true));assert.ok(r.data.volunteers.every(x=>x.sample===true));
  assert.ok(!JSON.stringify(r.data).includes(coordinator));assert.ok(!JSON.stringify(r.data).includes(backup));
  assert.equal((await req('/api/needs',{method:'POST',key:backup,body:newNeed})).status,403);
  assert.equal((await req('/api/session',{key:backup})).status,401);
});

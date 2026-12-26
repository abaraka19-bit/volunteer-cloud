const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID,timingSafeEqual,createHash}=require('node:crypto');
const {AREAS,SKILLS,STATUSES,PRIORITIES}=require('./seed');
const {createStore}=require('./storage');

const STATIC={
  '/':['index.html','text/html; charset=utf-8'],
  '/app.js':['app.js','application/javascript; charset=utf-8'],
  '/style.css':['style.css','text/css; charset=utf-8']
};

const error=(status,msg)=>Object.assign(new Error(msg),{status});

function digest(s){
  return createHash('sha256').update(s).digest();
}

function same(a,b){
  return !!a&&!!b&&timingSafeEqual(digest(a),digest(b));
}

function role(req,keys){
  const auth=req.headers.authorization||'';
  const token=auth.startsWith('Bearer ')?auth.slice(7):'';
  if(same(token,keys.coordinator))return 'coordinator';
  if(same(token,keys.volunteer))return 'volunteer';
  if(same(token,keys.backup))return 'backup';
  return null;
}

function requireRole(req,keys,allowed){
  const r=role(req,keys);
  if(!r)throw error(401,'يلزم تسجيل الدخول بمفتاح صالح');
  if(!allowed.includes(r))throw error(403,'هذه العملية غير مسموحة لهذا الدور');
}

function safeHeaders(res){
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
}

function json(res,status,body){
  res.writeHead(status,{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store'
  });
  res.end(JSON.stringify(body));
}

async function body(req){
  if(!(req.headers['content-type']||'').toLowerCase().startsWith('application/json')){
    throw error(415,'نوع البيانات يجب أن يكون JSON');
  }
  let size=0;
  const chunks=[];
  for await(const chunk of req){
    size+=chunk.length;
    if(size>8192)throw error(413,'حجم الطلب كبير جدًا');
    chunks.push(chunk);
  }
  let value;
  try{
    value=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }catch{
    throw error(400,'JSON غير صالح');
  }
  if(!value||typeof value!=='object'||Array.isArray(value)){
    throw error(400,'الطلب يجب أن يكون كائن JSON');
  }
  return value;
}

function choice(value,list,field){
  if(!list.includes(value))throw error(400,'قيمة غير صالحة: '+field);
  return value;
}

function textField(value,max,field){
  if(typeof value!=='string'||!value.trim()||value.trim().length>max){
    throw error(400,'قيمة غير صالحة: '+field);
  }
  return value.trim();
}

function validateId(id){
  if(!/^[A-Za-z0-9-]{1,80}$/.test(id)){
    throw error(400,'المعرف غير صالح');
  }
  return id;
}

function publicList(rows,params){
  for(const [field,values] of [
    ['area',AREAS],
    ['skill',SKILLS],
    ['status',STATUSES],
    ['priority',PRIORITIES]
  ]){
    const value=params.get(field);
    if(value){
      choice(value,values,field);
      rows=rows.filter(x=>x[field]===value);
    }
  }

  const page=Number(params.get('page')||1);
  const pageSize=Number(params.get('pageSize')||10);

  if(!Number.isInteger(page)||page<1||page>10000||
     !Number.isInteger(pageSize)||pageSize<1||pageSize>50){
    throw error(400,'التقسيم غير صالح');
  }

  rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));

  return {
    items:rows.slice((page-1)*pageSize,page*pageSize),
    total:rows.length,
    page,
    pageSize
  };
}

function createServer(store,keys){

  if(typeof keys.coordinator!=='string'||
     typeof keys.volunteer!=='string'||
     keys.coordinator.length<24||
     keys.volunteer.length<24||
     keys.coordinator===keys.volunteer){
    throw Error('Use two distinct server-only keys of at least 24 characters.');
  }

  if(keys.backup&&(typeof keys.backup!=='string'||
     keys.backup.length<24||
     keys.backup===keys.coordinator||
     keys.backup===keys.volunteer)){
    throw Error('Use a distinct backup key of at least 24 characters.');
  }

  return http.createServer(async(req,res)=>{

    const started=Date.now();
    safeHeaders(res);

    res.on('finish',()=>{
      if(process.env.NODE_ENV!=='test'){
        console.log(JSON.stringify({
          method:req.method,
          path:(req.url||'').split('?')[0],
          status:res.statusCode,
          durationMs:Date.now()-started
        }));
      }
    });

    try{

      const url=new URL(req.url,'http://localhost');
      const p=url.pathname;
      const m=req.method;

      if(m==='GET'&&STATIC[p]){
        const [filename,mime]=STATIC[p];
        const content=await fs.readFile(path.join(__dirname,'public',filename));

        res.writeHead(200,{
          'Content-Type':mime,
          'Cache-Control':'public, max-age=300'
        });

        return res.end(content);
      }

      if(m==='GET'&&p==='/api/health'){
        return json(res,200,{status:'ok'});
      }

      if(m==='GET'&&p==='/api/meta'){
        return json(res,200,{
          areas:AREAS,
          skills:SKILLS,
          statuses:STATUSES,
          priorities:PRIORITIES,
          prototype:true
        });
      }

      if(m==='GET'&&p==='/api/session'){
        const r=role(req,keys);
        if(!r||r==='backup')throw error(401,'مفتاح غير صحيح');
        return json(res,200,{role:r});
      }

      if(m==='GET'&&p==='/api/backup'){

        requireRole(req,keys,['backup']);

        const pick=(row,fields)=>Object.fromEntries(
          fields.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])
        );

        const needs=(await store.list('need'))
          .filter(x=>x.sample===true)
          .map(x=>pick(x,[
            'id','shelter','area','skill','description',
            'priority','status','createdAt','updatedAt','sample'
          ]));

        const volunteers=(await store.list('volunteer'))
          .filter(x=>x.sample===true)
          .map(x=>pick(x,[
            'id','alias','area','skill','createdAt','sample'
          ]));

        return json(res,200,{
          schemaVersion:1,
          exportedAt:new Date().toISOString(),
          needs,
          volunteers
        });
      }

      if(m==='GET'&&p==='/api/needs'){
        return json(res,200,publicList(
          await store.list('need'),
          url.searchParams
        ));
      }

      if(m==='POST'&&p==='/api/needs'){

        requireRole(req,keys,['coordinator']);

        const b=await body(req);
        const now=new Date().toISOString();

        const item={
          kind:'need',
          id:randomUUID(),
          shelter:textField(b.shelter,80,'المركز'),
          area:choice(b.area,AREAS,'المنطقة'),
          skill:choice(b.skill,SKILLS,'التخصص'),
          description:textField(b.description,180,'الاحتياج'),
          priority:choice(b.priority,PRIORITIES,'الأولوية'),
          status:'مفتوح',
          createdAt:now,
          updatedAt:now,
          sample:true
        };

        return json(res,201,await store.create(item));
      }

      const route=p.match(/^\/api\/needs\/([^/]+)$/);

      if(route&&(m==='PUT'||m==='DELETE')){

        requireRole(req,keys,['coordinator']);
        const id=validateId(route[1]);

        if(m==='DELETE'){
          if(!await store.delete('need',id)){
            throw error(404,'السجل غير موجود');
          }
          return json(res,200,{deleted:id});
        }

        const b=await body(req);
        const changes={updatedAt:new Date().toISOString()};

        for(const [field,validator] of Object.entries({
          shelter:v=>textField(v,80,'المركز'),
          area:v=>choice(v,AREAS,'المنطقة'),
          skill:v=>choice(v,SKILLS,'التخصص'),
          description:v=>textField(v,180,'الاحتياج'),
          priority:v=>choice(v,PRIORITIES,'الأولوية'),
          status:v=>choice(v,STATUSES,'الحالة')
        })){
          if(Object.hasOwn(b,field)){
            changes[field]=validator(b[field]);
          }
        }

        if(Object.keys(changes).length===1){
          throw error(400,'لا يوجد تعديل صالح');
        }

        const item=await store.update('need',id,changes);

        if(!item)throw error(404,'السجل غير موجود');

        return json(res,200,item);
      }

      if(m==='POST'&&p==='/api/volunteers'){

        requireRole(req,keys,['volunteer']);

        const b=await body(req);
        const alias=textField(b.alias,32,'الرمز التجريبي');

        if(!/^[A-Za-z0-9 _\-\u0600-\u06ff]+$/.test(alias)){
          throw error(400,'أدخل رمزًا تجريبيًا بسيطًا');
        }

        return json(res,201,await store.create({
          kind:'volunteer',
          id:randomUUID(),
          alias,
          area:choice(b.area,AREAS,'المنطقة'),
          skill:choice(b.skill,SKILLS,'التخصص'),
          createdAt:new Date().toISOString(),
          sample:true
        }));
      }

      if(m==='GET'&&p==='/api/volunteers'){
        requireRole(req,keys,['coordinator']);
        return json(res,200,{
          items:(await store.list('volunteer')).slice(0,50)
        });
      }

      throw error(404,'المسار غير موجود');

    }catch(e){

      if(!e.status){
        console.error('Request failed:',e.name||'Error',e.code||'unknown');
      }

      if(!res.headersSent){
        json(res,e.status||500,{
          error:e.status?e.message:'حدث خطأ في الخدمة. حاول مجددًا.'
        });
      }else{
        res.end();
      }
    }
  });
}

async function main(){

  const keys={
    coordinator:process.env.COORDINATOR_KEY,
    volunteer:process.env.VOLUNTEER_KEY,
    backup:process.env.BACKUP_KEY
  };

  if(process.env.NODE_ENV==='production'&&!keys.backup){
    throw Error('Production requires a separate BACKUP_KEY.');
  }

  const store=await createStore(process.env);

  createServer(store,keys).listen(
    Number(process.env.PORT||3000),
    '0.0.0.0',
    ()=>console.log('Volunteer Cloud listening')
  );
}

if(require.main===module)main().catch(async e=>{

  const message=String(e.message||'')+' '+
    String(e.details||'')+' '+
    String(e.cause?.message||'');

  const checks=[
    [/invalid_grant|JWT|signature/i,'Authentication error'],
    [/ENOENT/i,'Credential file not found'],
    [/metadata/i,'Authentication metadata error'],
    [/permission|denied|PERMISSION_DENIED/i,'Permission error'],
    [/timeout|deadline|ETIMEDOUT|UNAVAILABLE/i,'Connection timeout'],
    [/disabled|SERVICE_DISABLED/i,'API disabled'],
    [/NOT_FOUND|database.*exist/i,'Database not found'],
    [/ECONN|ENOTFOUND|DNS/i,'Network error'],
    [/PEM|DECODER|private key/i,'Private key error'],
    [/invalid_client|unauthenticated/i,'Invalid authentication'],
    [/quota|RESOURCE_EXHAUSTED/i,'Quota error'],
    [/Use two distinct|Use a distinct backup key|Production requires/i,'Environment settings error']
  ];

  console.error(
    'Startup diagnosis:',
    e.code||e.name,
    checks.filter(x=>x[0].test(message))
      .map(x=>x[1]).join(', ')||'Unknown error'
  );

  try{
    const c=JSON.parse(await fs.readFile(
      process.env.GOOGLE_APPLICATION_CREDENTIALS,
      'utf8'
    ));

    console.error(
      'Project matches:',
      c.project_id===process.env.FIRESTORE_PROJECT_ID
    );

    require('node:crypto').createPrivateKey(c.private_key);

    console.error('Private key format: valid');

  }catch{
    console.error('Credential file or key is invalid');
  }

  process.exit(1);
});

module.exports={createServer};

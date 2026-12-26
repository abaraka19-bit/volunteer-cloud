const fs = require('node:fs/promises');
const path = require('node:path');
const { seedRecords } = require('./seed');
const clone = x => structuredClone(x);
const marker = {id:'initial-seed-v2',kind:'meta',completed:true};
function clean(item) {
  if (!item) return null;
  return Object.fromEntries(Object.entries(item).filter(([k])=>!k.startsWith('_') && k!=='kind'));
}

class LocalStore {
  constructor(file) {this.file=file;this.rows=new Map();this.queue=Promise.resolve();}
  async init(){
    if(this.file) {
      try {
        const records=JSON.parse(await fs.readFile(this.file,'utf8'));
        for (const item of records) this.rows.set(item.kind+'/'+item.id,item);
      } catch(e){if(e.code!=='ENOENT') throw e;}
    }
    if(!this.rows.has('meta/'+marker.id)){
      for (const item of seedRecords()) if(!this.rows.has(item.kind+'/'+item.id)) this.rows.set(item.kind+'/'+item.id,item);
      this.rows.set('meta/'+marker.id,marker);
      await this.persist();
    }
  }
  async persist(){
    if(!this.file) return;
    await fs.mkdir(path.dirname(this.file),{recursive:true});
    const tmp=this.file+'.tmp';
    await fs.writeFile(tmp,JSON.stringify([...this.rows.values()]),{mode:0o600});
    await fs.rename(tmp,this.file);
  }
  async change(fn){
    const operation=this.queue.then(async()=>{
      const result=fn();
      await this.persist();
      return result;
    });
    this.queue=operation.catch(()=>{});
    return operation;
  }
  async list(kind){await this.queue;return [...this.rows.values()].filter(x=>x.kind===kind).map(x=>clean(clone(x)));}
  async create(item){return this.change(()=>{const k=item.kind+'/'+item.id;if(this.rows.has(k))throw Error('Duplicate id');this.rows.set(k,clone(item));return clean(item);});}
  async update(kind,id,updates){return this.change(()=>{const k=kind+'/'+id;const existing=this.rows.get(k);if(!existing)return null;const item={...existing,...updates};this.rows.set(k,item);return clean(item);});}
  async delete(kind,id){return this.change(()=>this.rows.delete(kind+'/'+id));}
}

class FirestoreStore {
  constructor(config) {
    const {Firestore}=require('@google-cloud/firestore');
    this.db=new Firestore({projectId:config.FIRESTORE_PROJECT_ID,keyFilename:config.GOOGLE_APPLICATION_CREDENTIALS});
  }
  collection(kind){return this.db.collection({need:'needs',volunteer:'volunteers',meta:'metadata'}[kind]);}
  async init(){
    const markerRef=this.collection('meta').doc(marker.id);
    await this.db.runTransaction(async tx=>{
      const snap=await tx.get(markerRef);
      if(snap.exists&&snap.data().completed)return;
      for(const item of seedRecords())tx.create(this.collection('need').doc(item.id),item);
      tx.create(markerRef,marker);
    });
  }
  async list(kind){return (await this.collection(kind).get()).docs.map(doc=>clean(doc.data()));}
  async create(item){await this.collection(item.kind).doc(item.id).create(item);return clean(item);}
  async update(kind,id,updates){
    const ref=this.collection(kind).doc(id);
    return this.db.runTransaction(async tx=>{
      const snap=await tx.get(ref);if(!snap.exists)return null;
      tx.update(ref,updates);return clean({...snap.data(),...updates});
    });
  }
  async delete(kind,id){
    const ref=this.collection(kind).doc(id);
    return this.db.runTransaction(async tx=>{
      const snap=await tx.get(ref);if(!snap.exists)return false;
      tx.delete(ref);return true;
    });
  }
}
async function createStore(config=process.env){
  const mode=config.STORAGE||'local';
  let store;
  if(mode==='firestore'){
    if(!config.FIRESTORE_PROJECT_ID||!config.GOOGLE_APPLICATION_CREDENTIALS)throw Error('Firestore project ID and credential file are required.');
    store=new FirestoreStore(config);
  } else if(mode==='local' && config.NODE_ENV!=='production') {
    store=new LocalStore(config.DATA_FILE||path.join(__dirname,'data','records.json'));
  } else if(mode==='memory' && config.NODE_ENV==='test'){
    store=new LocalStore();
  } else {throw Error('Production requires STORAGE=firestore; invalid storage configuration.');}
  await store.init();
  return store;
}
module.exports={createStore,LocalStore};

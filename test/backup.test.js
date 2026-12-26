const {test}=require('node:test');
const assert=require('node:assert/strict');
const {encrypt,decrypt}=require('../scripts/backup-crypto');
test('AES-GCM backup round trip and wrong key rejection',()=>{
 const secret='backup-test-secret-1234567890-abc';
 const data={schemaVersion:1,needs:[{id:'sample',description:'Fictitious educational entry'}],volunteers:[]};
 const envelope=encrypt(data,secret);
 assert.ok(!JSON.stringify(envelope).includes('Fictitious educational entry'));
 assert.deepEqual(decrypt(envelope,secret),data);
 assert.throws(()=>decrypt(envelope,'different-long-backup-key-123456'));
 const second=encrypt(data,secret);assert.notEqual(envelope.ciphertext,second.ciphertext);
});

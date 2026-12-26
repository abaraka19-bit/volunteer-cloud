const crypto=require('node:crypto');
function key(secret,salt){if(typeof secret!=='string'||secret.length<24)throw Error('Backup secret must be strong.');return crypto.scryptSync(secret,salt,32);}
function encrypt(data,secret){
  const salt=crypto.randomBytes(16),iv=crypto.randomBytes(12);
  const cipher=crypto.createCipheriv('aes-256-gcm',key(secret,salt),iv);
  const ciphertext=Buffer.concat([cipher.update(Buffer.from(JSON.stringify(data),'utf8')),cipher.final()]);
  return {format:'volunteer-backup-v1',kdf:'scrypt',algorithm:'aes-256-gcm',salt:salt.toString('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')};
}
function decrypt(envelope,secret){
  if(envelope.format!=='volunteer-backup-v1'||envelope.kdf!=='scrypt'||envelope.algorithm!=='aes-256-gcm')throw Error('Unsupported backup format');
  const decipher=crypto.createDecipheriv('aes-256-gcm',key(secret,Buffer.from(envelope.salt,'base64')),Buffer.from(envelope.iv,'base64'));
  decipher.setAuthTag(Buffer.from(envelope.tag,'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext,'base64')),decipher.final()]).toString('utf8'));
}
module.exports={encrypt,decrypt};

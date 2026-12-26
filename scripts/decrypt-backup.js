const fs=require('node:fs/promises');
const {decrypt}=require('./backup-crypto');
async function main(){
  if(!process.argv[2]||!process.argv[3])throw Error('Usage: node scripts/decrypt-backup.js INPUT OUTPUT');
  const data=decrypt(JSON.parse(await fs.readFile(process.argv[2],'utf8')),process.env.BACKUP_KEY);
  await fs.writeFile(process.argv[3],JSON.stringify(data,null,2),{flag:'wx',mode:0o600});
  console.log('Decrypted backup saved privately. Import or recovery must be separately reviewed.');
}
main().catch(()=>{console.error('Unable to decrypt or write backup.');process.exitCode=1;});

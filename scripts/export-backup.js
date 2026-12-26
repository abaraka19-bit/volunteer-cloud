const fs=require('node:fs/promises');
const {encrypt}=require('./backup-crypto');
async function main(){
  const url=new URL('/api/backup',process.env.APP_URL||'https://volunteer-cloud-az35.onrender.com/');
  if(url.protocol!=='https:')throw Error('Backup requires HTTPS.');
  const secret=process.env.BACKUP_KEY;
  if(!secret||secret.length<24)throw Error('BACKUP_KEY missing or too short.');
  let response;
  for(let i=0;i<3;i++){
    try{response=await fetch(url,{headers:{Authorization:'Bearer '+secret},signal:AbortSignal.timeout(100000),redirect:'error'});if(response.ok)break;}
    catch(e){if(i===2)throw e;}
    if(i<2)await new Promise(r=>setTimeout(r,10000));
  }
  if(!response?.ok)throw Error('Backup endpoint did not return success.');
  const data=await response.json();
  if(data.schemaVersion!==1||!Array.isArray(data.needs)||!Array.isArray(data.volunteers))throw Error('Unexpected backup schema.');
  await fs.mkdir('backup-output',{recursive:true});
  const out='backup-output/volunteer.backup.enc';
  await fs.writeFile(out,JSON.stringify(encrypt(data,secret)),{mode:0o600});
  console.log('Encrypted backup created. Need records:',data.needs.length,'Volunteer records:',data.volunteers.length);
}
main().catch(()=>{console.error('Backup failed. Check deployment, key, and endpoint.');process.exitCode=1;});

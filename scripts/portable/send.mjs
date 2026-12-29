import fs from 'node:fs';
import {encrypt,hash,tier} from './archive.mjs';
const {GC_DRIVE_ID:client_id,GC_DRIVE_SECRET:client_secret,GC_DRIVE_REFRESH:refresh_token,GC_DRIVE_FOLDER:folder}=process.env;
if(!client_id||!client_secret||!refresh_token||!/^[-\w]+$/.test(folder||''))throw Error('Falta configurar Drive');
const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({
 client_id,client_secret,refresh_token,grant_type:'refresh_token'
})}).then(r=>r.json());
if(!token.access_token)throw Error('Renueva la autorización de Drive');
const api='https://www.googleapis.com/drive/v3/files';
async function request(url,method='GET',data){
 const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!r.ok)throw Error('Drive respondió '+r.status);
 return r.json()
}
const info=await request(api+'/'+folder+'?fields=shared,trashed,mimeType');
if(info.shared!==false||info.trashed||info.mimeType!=='application/vnd.google-apps.folder')throw Error('Carpeta no disponible o compartida');
const now=new Date(),kind=process.env.GITHUB_EVENT_NAME==='workflow_dispatch'?'manual':tier(now);
const name='gc-'+kind+'-'+now.toISOString().replaceAll(':','-')+'.dump.age';
const bytes=fs.readFileSync(process.argv[2]);
if(bytes.subarray(0,5).toString()!=='PGDMP')throw Error('Archivo PostgreSQL inválido');
const encrypted=await encrypt(bytes);
const start=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,shared,sha256Checksum,size',{
 method:'POST',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json','X-Upload-Content-Type':'application/octet-stream'},
 body:JSON.stringify({name,parents:[folder],appProperties:{origin:'gc-v1',kind}})
});
const location=start.headers.get('location');
if(!start.ok||!location||new URL(location).origin!=='https://www.googleapis.com')throw Error('No se inició la carga');
const result=await fetch(location,{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:encrypted});
if(!result.ok)throw Error('Carga incompleta');
const file=await result.json();
if(file.shared!==false||file.sha256Checksum!==hash(encrypted)||Number(file.size)!==encrypted.length)throw Error('Integridad o privacidad sin verificar');
console.log('Copia privada verificada:',name,encrypted.length,hash(encrypted));
if(kind!=='manual'){
 const q="'"+folder+"' in parents and trashed=false and appProperties has { key='origin' and value='gc-v1' }";
 let pageToken='',files=[];
 do{
  const page=await request(api+'?'+new URLSearchParams({q,pageToken,fields:'nextPageToken,files(id,name,createdTime,appProperties)',orderBy:'createdTime desc'}));
  files.push(...page.files);pageToken=page.nextPageToken;
 }while(pageToken);
 const {daily,weekly,monthly}=JSON.parse(process.env.GC_LIMITS);
 for(const [type,keep] of Object.entries({daily,weekly,monthly})){
  if(!Number.isInteger(keep)||keep<1||keep>31)throw Error('Plazo de conservación no válido');
  const matches=files.filter(f=>f.appProperties?.kind===type&&f.name.startsWith('gc-'+type+'-')&&f.name.endsWith('.dump.age'));
  for(const f of matches.slice(keep))if(f.id!==file.id)await request(api+'/'+f.id,'PATCH',{trashed:true});
 }
}

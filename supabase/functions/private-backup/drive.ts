import {createHash} from "node:crypto";
const hash=(bytes:Uint8Array)=>createHash("sha256").update(bytes).digest("hex");
export async function upload(encrypted:Uint8Array,kind:string,limits:Record<string,number>){
const client_id=Deno.env.get("GC_DRIVE_ID"),client_secret=Deno.env.get("GC_DRIVE_SECRET"),refresh_token=Deno.env.get("GC_DRIVE_REFRESH"),folder=Deno.env.get("GC_DRIVE_FOLDER")||"";
if(!client_id||!client_secret||!refresh_token||!/^[-\w]+$/.test(folder||''))throw Error('Falta configurar Drive');
const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({
 client_id,client_secret,refresh_token,grant_type:'refresh_token'
})}).then(r=>r.json());
if(!token.access_token)throw Error('Renueva la autorización de Drive');
const api='https://www.googleapis.com/drive/v3/files';
async function request(url:string,method="GET",data?:unknown){
 const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!r.ok)throw Error('Drive respondió '+r.status);
 return r.json()
}
const info=await request(api+'/'+folder+'?fields=shared,trashed,mimeType');
if(info.shared!==false||info.trashed||info.mimeType!=='application/vnd.google-apps.folder')throw Error('Carpeta no disponible o compartida');
const now=new Date();
const name='gc-'+kind+'-'+now.toISOString().replaceAll(':','-')+'.json.age';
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

if(kind!=='manual'){
 const q="'"+folder+"' in parents and trashed=false and appProperties has { key='origin' and value='gc-v1' }";
 let pageToken='',files:any[]=[];
 do{
  const page=await request(api+'?'+new URLSearchParams({q,pageToken,fields:'nextPageToken,files(id,name,createdTime,appProperties)',orderBy:'createdTime desc'}));
  files.push(...page.files);pageToken=page.nextPageToken;
 }while(pageToken);
 const {daily,weekly,monthly}=limits;
 for(const [type,keep] of Object.entries({daily,weekly,monthly})){
  if(!Number.isInteger(keep)||keep<1||keep>31)throw Error('Plazo de conservación no válido');
  const matches=files.filter(f=>f.appProperties?.kind===type&&f.name.startsWith('gc-'+type+'-')&&f.name.endsWith('.json.age'));
  for(const f of matches.slice(keep))if(f.id!==file.id && matches.some(x=>x.id===file.id)||f.id!==file.id&&type!==kind)await request(api+'/'+f.id,'PATCH',{trashed:true});
 }
}

return file.id;
}

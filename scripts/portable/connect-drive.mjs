import fs from 'node:fs';
import http from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const {installed:c}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
if(!c?.client_id||!c.client_secret)throw Error('Se necesita un cliente OAuth de escritorio');

const state=randomBytes(32).toString('hex'),verifier=randomBytes(48).toString('base64url');
const scope='https://www.googleapis.com/auth/drive.file';
const server=http.createServer();
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const redirect_uri='http://127.0.0.1:'+server.address().port+'/callback';
const url='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({
 client_id:c.client_id,redirect_uri,scope,state,response_type:'code',prompt:'consent',access_type:'offline',
 code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')
});
const timer=setTimeout(()=>process.exit(1),900000);
console.log('Abre en tu navegador y autoriza tu cuenta de Drive:',url);
const code=await new Promise(resolve=>server.on('request',(req,res)=>{
 const u=new URL(req.url,redirect_uri);
 if(u.pathname!='/callback'||u.searchParams.get('state')!==state||!u.searchParams.get('code')){res.writeHead(400);res.end('Solicitud no válida');return}
 res.end('Regresa a la terminal para comprobar el resultado.');resolve(u.searchParams.get('code'))
}));
clearTimeout(timer);server.close();
const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({
 client_id:c.client_id,client_secret:c.client_secret,redirect_uri,code,code_verifier:verifier,grant_type:'authorization_code'
})}).then(r=>r.json());
if(!token.refresh_token||token.scope!==scope)throw Error('No se recibió el permiso limitado solicitado');

const id=process.argv[3];if(!/^[-_a-zA-Z0-9]+$/.test(id||""))throw Error("Falta el ID de la carpeta");
const folder=await fetch('https://www.googleapis.com/drive/v3/files/'+id+'?fields=id,shared,trashed,mimeType',{
 headers:{Authorization:'Bearer '+token.access_token}
}).then(r=>r.json());
if(folder.id!==id||folder.shared!==false||folder.trashed||folder.mimeType!=='application/vnd.google-apps.folder')throw Error('Carpeta no verificada');
const envFile=path.join(path.dirname(process.argv[2]),"drive-"+randomBytes(16).toString("hex")+".env");
const env={GC_DRIVE_ID:c.client_id,GC_DRIVE_SECRET:c.client_secret,GC_DRIVE_REFRESH:token.refresh_token,GC_DRIVE_FOLDER:id};
try{
 fs.writeFileSync(envFile,Object.entries(env).map(([k,v])=>k+"="+JSON.stringify(v)).join("\n"),{flag:'wx',mode:0o600});
 execFileSync("pwsh",["-NoProfile","-Command","supabase.cmd secrets set --env-file $env:LOCAL_DRIVE_ENV --project-ref blsqjsyldryzzgicbllx; exit $LASTEXITCODE"],{env:{...process.env,LOCAL_DRIVE_ENV:envFile},stdio:"ignore"});
 console.log("Configuración de Drive recibida por Supabase.");
}finally{if(fs.existsSync(envFile))fs.unlinkSync(envFile)}

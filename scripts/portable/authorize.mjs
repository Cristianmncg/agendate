import fs from 'node:fs';
import http from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const repo='Cristianmncg/agendate';
const {installed:c}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
if(!c?.client_id||!c.client_secret)throw Error('Se necesita un cliente OAuth de escritorio');
execFileSync('gh',['auth','status'],{stdio:'ignore'});
const state=randomBytes(32).toString('hex'),verifier=randomBytes(48).toString('base64url');
const scope='https://www.googleapis.com/auth/drive.file';
const server=http.createServer();
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const redirect_uri='http://127.0.0.1:'+server.address().port+'/callback';
const url='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({
 client_id:c.client_id,redirect_uri,scope,state,response_type:'code',prompt:'consent',access_type:'offline',
 code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')
});
const timer=setTimeout(()=>process.exit(1),300000);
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
const folder=await fetch('https://www.googleapis.com/drive/v3/files?fields=id,shared,webViewLink',{
 method:'POST',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},
 body:JSON.stringify({name:'Gestiona con Cristian · Copias automáticas',mimeType:'application/vnd.google-apps.folder'})
}).then(r=>r.json());
if(!folder.id||folder.shared!==false)throw Error('No se verificó la privacidad de la carpeta');
for(const [name,input] of Object.entries({GC_DRIVE_ID:c.client_id,GC_DRIVE_SECRET:c.client_secret,GC_DRIVE_REFRESH:token.refresh_token,GC_DRIVE_FOLDER:folder.id})){
 execFileSync('gh',['secret','set',name,'--repo',repo],{input,stdio:['pipe','ignore','inherit']})
}
console.log('Acceso de Drive configurado.',folder.webViewLink);

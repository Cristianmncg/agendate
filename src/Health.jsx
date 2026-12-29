import React,{useEffect,useState} from "react";
import {supabase} from "./lib/supabaseClient";

const stamp=x=>new Date(x).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short"});
const day=86400000;
const mailInfo={verified:"Dominio verificado",restricted:"Sin permiso de consulta",missing:"Falta configuración",unknown:"Dominio sin confirmar",error:"Consulta no disponible"};
export function issues(r){
 return [!r.site&&"Web",!r.tls&&"HTTPS",r.mail!=="verified"&&"Correo sin verificar",
 (!r.backup||Date.parse(r.checked_at)-Date.parse(r.backup)>2*day)&&"Copia pendiente",
 (!r.registry_at||Date.parse(r.checked_at)-Date.parse(r.registry_at)>2*day)&&"Registro sin actualizar",
 r.expiry&&Date.parse(r.expiry)-Date.parse(r.checked_at)<30*day&&"Revisar renovación"].filter(Boolean)
}
function Backups(){
 const [config,set]=useState(null),[logs,show]=useState([]),[msg,say]=useState("Consultando historial…");
 useEffect(()=>{Promise.all([supabase.from("backup_control").select("*").single(),supabase.from("backup_log").select("run,status,kind,checked,folder").order("checked",{ascending:false}).limit(20)]).then(([a,b])=>{
 if(a.error||b.error)return say("No se pudo consultar el historial externo.");
 set(a.data);show(b.data);say("");
 })},[]);
 const file=logs.find(l=>l.status==="success"&&l.folder)?.folder;
 const drive=file?"https://drive.google.com/open?id="+encodeURIComponent(file):"https://drive.google.com/";
 async function save(e){
 e.preventDefault();const f=new FormData(e.currentTarget);
 say("Guardando…");
 const {error}=await supabase.from("backup_control").update({enabled:f.has("enabled"),cadence:f.get("cadence"),daily:+f.get("daily"),weekly:+f.get("weekly"),monthly:+f.get("monthly")}).eq("id",1).select("id").single();
 say(error?"No se guardó. Comprueba el segundo factor y los límites.":"Preferencias guardadas para las próximas ejecuciones.");
 }
 return <section className="paper"><small>GOOGLE DRIVE · COPIAS CIFRADAS</small><h2>Continuidad y respaldos</h2>
 {config&&<><p>{!logs.length?"Pendiente de autorización y primera copia desde Supabase.":logs[0].status==="success"?"Último respaldo verificado · "+stamp(logs[0].checked):"Falló el último respaldo. Revisa la conexión de Drive y los registros de Supabase."}</p>
 <div className="actions"><button type="button" onClick={async e=>{
 const button=e.currentTarget;button.disabled=true;
 const {error}=await supabase.rpc("request_private_backup");
 say(error?"No se solicitó la copia. Verifica el segundo factor y espera diez minutos entre copias.":"Solicitud recibida. Pulsa Actualizar datos en un minuto para comprobar el resultado.");
 button.disabled=false;
 }}>Solicitar copia ahora</button><a href={drive} target="_blank" rel="noreferrer">Ver última copia en Drive ↗</a>
 <a href="https://github.com/Cristianmncg/agendate/tree/main/scripts/portable" target="_blank" rel="noreferrer">Guía de recuperación ↗</a></div>
 <details><summary>Programación y conservación</summary><form onSubmit={save}>
 <p>Supabase cifra la copia antes de enviarla a Drive. Cambiar estos ajustes requiere segundo factor. Hora prevista de revisión · 3 a. m. de Colombia.</p>
 <label><input type="checkbox" name="enabled" defaultChecked={config.enabled}/> Permitir copias programadas</label>
 <label>Frecuencia<select name="cadence" defaultValue={config.cadence}><option value="daily">Cada día</option><option value="weekly">Cada domingo</option><option value="monthly">Primer día del mes</option></select></label>
 {[["daily","Diarias",31],["weekly","Semanales",12],["monthly","Mensuales",12]].map(([k,l,max])=><label key={k}>{l} a conservar<input name={k} type="number" min="1" max={max} required defaultValue={config[k]}/></label>)}
 <p>Las copias del día 1 cuentan como mensuales y las de otros domingos como semanales. Las manuales se conservan aparte. Los excedentes pasan a la papelera de Drive tras una copia programada verificada.</p><button>Guardar programación</button></form></details>
 {logs.map(l=><p key={l.run}><a href={l.folder?"https://drive.google.com/open?id="+encodeURIComponent(l.folder):undefined}>{stamp(l.checked)} · {l.kind==="schedule"?"Programada":"Manual"} · {l.status==="success"?"Verificada":"Fallida"}</a></p>)}</>}
 <p role="status">{msg}</p></section>
}
function Operations(){
 const [limit,change]=useState(()=>{try{return localStorage.getItem("gc-db-warning")||""}catch{return ""}});
 const [msg,say]=useState("");
 const [r,set]=useState(null),[err,fail]=useState(false);
 useEffect(()=>{supabase.rpc("journey_health").then(({data,error})=>{set(data);fail(!!error)})},[]);
 if(!r)return <p>{err?"No fue posible verificar los controles internos.":"Consultando controles internos…"}</p>;
 const mb=x=>(x/1048576).toFixed(2)+" MiB";
 return <section className="paper"><h2>Seguridad y capacidad</h2>
 <p>Base de datos · {mb(r.db)} en total. Caché de casos y formularios · {mb(r.cache)} incluidos en el total.</p>
 <label>Umbral de aviso en MiB para este navegador
 <input type="number" min="1" step="1" placeholder="Sin definir" value={limit} onChange={e=>{
 const v=e.target.value;
 if(v&&(!Number.isSafeInteger(+v)||+v<1))return;
 change(v);
 try{localStorage.setItem("gc-db-warning",v);say(v?"Umbral guardado.":"Aviso desactivado.")}catch{say("Solo se aplicará en esta vista.")}
 }}/></label>
 <small role="status">{msg} Este aviso aparece al abrir el panel. Usa el tamaño de PostgreSQL, sin incluir archivos ni tráfico.</small>
 {+limit>0&&<><progress aria-label="Uso del umbral de la base" max={+limit} value={Math.min(+limit,r.db/1048576)}/>
 {r.db>=limit*1048576&&<p role="alert">Alcanzaste el umbral de revisión. Comprueba el consumo del proyecto y los plazos de conservación antes de eliminar información.</p>}</>}
 <p>Segundo factor {r.required?"obligatorio":"opcional"} · {r.pending} cuentas del equipo sin configurar.</p>
 {(!r.required||r.pending>0)&&<p role="alert">Revisa la protección de los accesos en Cuentas y permisos.</p>}
 <p>Última actividad de autenticación registrada · {r.audit?stamp(r.audit):"Sin registros disponibles"}</p>
 {r.changes>0&&<p role="alert">{r.changes} cambios o solicitudes de recuperación en las últimas 24 horas. Revisa si los reconoces.</p>}
 <p>Tareas programadas fallidas en 24 h · {r.failures}</p>
 {r.delivery&&<p role="status">Avisos de consultoría · {stamp(r.delivery.at)} · {r.delivery.ok?"Enviados: "+r.delivery.sent:"Revisar fallo de envío"}</p>}</section>
}
export default function Health(){
 const [rows,setRows]=useState([]),[state,setState]=useState("Leyendo controles…"),[version,setVersion]=useState(0);
 useEffect(()=>{
  let active=true;
  async function read(){
   const {data,error}=await supabase.from("health_checks").select("*").order("checked_at",{ascending:false}).limit(500);
   if(!active)return;
   if(error){setState("No se pudo consultar la base de datos. Revisa la conexión y los permisos.");return}
   setRows(data);setState(data.length?"":"Pendiente de la primera comprobación.")
  }
  read();const t=setInterval(read,60000);return()=>{active=false;clearInterval(t)}
 },[version]);
 const last=rows[0],now=Date.now();
 const stale=!!state||!last||now-Date.parse(last.checked_at)>90*60000;
 const remaining=last?.expiry?Math.ceil((Date.parse(last.expiry)-now)/day):null;
 const checks=last?[
 ["Sitio web",last.site,last.site?"Portada y aplicación disponibles":"Revisar publicación","gestiona.cristianmncg.tech"],
 ["Base de datos",true,"Consulta correcta","Lectura de marca y escritura de este control"],
 ["Correo",last.mail==="verified",mailInfo[last.mail]||"Pendiente","Resend · Solo se verifica el dominio, sin enviar mensajes"],
 ["Dominio y HTTPS",last.tls,last.tls?"Conexión segura":"Conexión sin confirmar","Certificado validado durante la conexión"],
 ["Última copia interna",!!last.backup&&now-Date.parse(last.backup)<2*day,last.backup||"Pendiente","Fecha UTC · Portada, publicaciones y eventos"],
 ["Vencimiento del dominio",remaining!==null&&remaining>30&&now-Date.parse(last.registry_at)<2*day,last.expiry?last.expiry.slice(0,10)+" UTC":"Pendiente",remaining===null?"Sin fecha del registro":"cristianmncg.tech · "+(remaining<=0?"Revisar ahora":remaining+" días restantes")+" · Consulta "+stamp(last.registry_at)]
 ]:[];
 const history=rows.filter((r,i)=>i===0||i===rows.length-1||issues(r).join()!==issues(rows[i+1]).join());
 return <section>
 <div className="between"><h1>Estado del sistema</h1><button onClick={()=>{setState("Consultando…");setVersion(v=>v+1)}}>Actualizar datos</button></div>
 <Backups key={"backups"+version}/><Operations key={version}/><p role="status">{state}{last&&" Último control registrado el "+stamp(last.checked_at)+"."}</p>
 {stale&&last&&<p role="alert">Datos anteriores. No se ha confirmado el estado actual.</p>}
 <div className="tiles">{checks.map(([name,ok,value,detail])=><article className="paper" key={name}>
 <small>{name}</small><h3>{value}</h3><strong style={{color:stale||!ok?"var(--soft)":"var(--ink)"}}>{stale?"◷ Sin actualizar":ok?"✓ Verificado":"⚠ Revisar"}</strong><p>{detail}</p></article>)}</div>
 <div className="actions"><a href="?view=activity">Ver copias internas →</a><a href="https://github.com/Cristianmncg/agendate/actions/workflows/health.yml" target="_blank" rel="noreferrer">Controles externos en GitHub ↗</a></div>
 <h2>Historial de cambios</h2><p>Últimos {rows.length} controles registrados. Si Supabase deja de responder, consulta los fallos en GitHub Actions.</p>
 {history.slice(0,25).map(r=><p key={r.checked_at}><b>{stamp(r.checked_at)}</b> · {issues(r).join(" · ")||"Sin incidencias detectadas"}</p>)}
 </section>
}

import React,{useState,useEffect} from "react";
import {ShieldCheck,CalendarClock,Bell,History,ChevronRight} from "lucide-react";
import {supabase as db} from "./lib/supabaseClient";
import "./retention.css";

const fmt=value=>value?new Date(value.length===10?value+"T12:00:00Z":value).toLocaleDateString("es-CO",{dateStyle:"medium",timeZone:"America/Bogota"}):"—";
const destinations={appointment:"slots",cancelled:"slots",registration:"manage-events",event_invite:"manage-events",waiting:"manage-events",response:"history",invite:"history",community:"moderation",crm:"contacts",request:"rights",newsletter:"rights",audit:"activity"};
function Rule({r,save}){
 const [days,set]=useState(r.days??""),[warning,lead]=useState(r.warning);
 return <form className="retRule" onSubmit={e=>{
  e.preventDefault();
  if(!days&&r.days&&!confirm("¿Suspender los avisos de esta categoría?"))return;
  save(db.from("retention_rules").update({days:days?Number(days):null,warning:Number(warning)}).eq("category",r.category).eq("changed",r.changed).select("category").single());
 }}>
 <div><strong>{r.label}</strong><p>{r.basis}</p><small>{r.days?r.days+" días guardados":"Sin definir"}</small></div>
 <label>Plazo en días<input type="number" min="1" max="36500" value={days} placeholder="Sin plazo" onChange={e=>set(e.target.value)}/></label>
 <label>Avisar antes<input type="number" min="0" max={Math.min(days||3650,3650)} value={warning} required onChange={e=>lead(e.target.value)}/></label>
 <button>Guardar</button></form>
}
function Case({row,save}){
 const current=row.due<=row.today,near=!current&&Date.parse(row.due)-Date.parse(row.today)<=row.warning*86400000;
 const path=destinations[row.category];
 return <details className="paper retCase">
 <summary><span data-level={current?"now":near?"soon":"future"}>{current?"Revisar":near?"Próximo":"Programado"} · {fmt(row.due)}</span> {row.label} · {row.detail}</summary>
 <p>Inicio del plazo · {fmt(row.stamp)}<br/>Referencia · <code>{row.ref}</code></p>
 {row.reason&&<p>Prórroga · {row.reason}</p>}
 <p>Comprueba si la finalidad terminó, si hay reclamos o deberes de conservación y si existen copias. Revisa el efecto sobre certificados, entradas y notas antes de eliminar un registro.</p>
 {path&&<a href={"/?view="+path}>Abrir sección de origen ↗</a>}
 <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save(db.rpc("retention_defer",{kind:row.category,record_id:row.ref,review_day:f.get("until"),why:f.get("why")}))}}>
 <label>Conservar hasta una nueva revisión<input name="until" type="date" min={new Date(Date.parse(current?row.today:row.due)+86400000).toISOString().slice(0,10)} required/></label>
 <label>Motivo sin datos personales<input name="why" minLength={5} maxLength={300} required/></label>
 <button className="light">Registrar prórroga</button></form></details>
}
export default function Retention({showToast}){
 const [tab,open]=useState("Revisiones"),[rules,setRules]=useState([]),[report,set]=useState(null),[settings,configure]=useState(null);
 const [category,choose]=useState(""),[page,turn]=useState(0),[revision,refresh]=useState(0),[busy,wait]=useState(false),[error,fail]=useState("");
 useEffect(()=>{
 let active=true;
 async function load(){
  const [a,b,c]=await Promise.all([db.from("retention_rules").select("*").order("label"),db.rpc("retention_report",{details:true,filter_by:category||null,page_num:page}),db.from("retention_settings").select("*").single()]);
  if(!active)return;
  if(a.error||b.error||c.error)return fail("No se pudo cargar el panel. Verifica tu acceso y vuelve a intentarlo.");
  fail("");setRules(a.data);set(b.data);configure(c.data);
 }
 load();return()=>{active=false}
 },[category,page,revision]);
 async function save(query){
  if(busy)return;wait(true);
  try{
   const {error}=await query;
   if(error)return showToast(error.message,"error");
   showToast("Cambio guardado.");refresh(n=>n+1);
  }finally{wait(false)}
 }
 if(error)return <p role="alert">{error} <button onClick={()=>refresh(n=>n+1)}>Reintentar</button></p>;
 if(!report)return <p>Preparando revisiones…</p>;
 return <section className="retention"><small>SISTEMA / PRIVACIDAD</small><h1>Conservación de datos</h1>
 <p>Estos plazos indican cuándo revisar la eliminación o anonimización. El sistema no borra datos automáticamente.</p>
 <div className="retTotals">{[[report.expired,"Plazo cumplido"],[report.soon,"En preaviso"],[fmt(report.next),"Próxima revisión"]].map(([n,title])=><div key={title}><strong>{n}</strong>{title}</div>)}</div>
 <div className="actions">{[["Revisiones",CalendarClock],["Plazos",Bell],["Seguridad",ShieldCheck],["Bitácora",History]].map(([name,Icon])=><button key={name} aria-pressed={name===tab} className={name===tab?"":"light"} onClick={()=>{open(name);choose("");turn(0)}}><Icon size={16}/> {name}</button>)}</div>
 {settings.failed_at&&<p role="alert">Falló el último envío del resumen. Revisa el estado del correo en Sistema.</p>}
 <fieldset disabled={busy}>
 {tab==="Revisiones"&&<>
 <label>Filtrar indicadores y registros<select value={category} onChange={e=>{choose(e.target.value);turn(0)}}><option value="">Todas las categorías</option>{rules.map(r=><option value={r.category} key={r.category}>{r.label}{!r.days?" · Sin plazo":""}</option>)}</select></label>
 <p>{report.total} registros con plazo en curso o cumplido. Ordenados por fecha de revisión en Colombia.</p>
 {rules.some(r=>!r.days)&&<button className="light" onClick={()=>{open("Plazos");choose("");turn(0)}}>{rules.filter(r=>!r.days).length} categorías sin plazo <ChevronRight size={16}/></button>}
 {(report.rows||[]).map(r=><Case key={r.category+r.ref+r.due} row={r} save={save}/>)}
 <div className="actions"><button disabled={!page} onClick={()=>turn(page-1)}>Anterior</button><span>Página {page+1}</span><button disabled={(page+1)*20>=report.total} onClick={()=>turn(page+1)}>Siguiente</button></div>
 </>}
 {tab==="Plazos"&&<><article className="paper"><h2>Resumen diario</h2>
 <p>Se envía al correo de privacidad a las 8 a. m. de Colombia si hay revisiones vencidas o en preaviso. Segundo intento a las 10 a. m. El HK mantiene los avisos aunque desactives el correo.</p>
 <button onClick={()=>save(db.from("retention_settings").update({mail:!settings.mail}).eq("id",true).select("id").single())}>{settings.mail?"Desactivar correo diario":"Activar correo diario"}</button>
 <p>Último envío aceptado · {fmt(settings.last_sent)}</p>{settings.failed_at&&<p role="alert">Fallo de envío · {fmt(settings.failed_at)}</p>}</article>
 <p>Los contactos anteriores al lanzamiento cuentan desde la activación de estos controles si no existe fecha de edición. Las solicitudes cerradas anteriormente se cuentan desde esta misma activación.</p><p>Usa días calendario. El preaviso no puede superar el plazo. Deja el plazo vacío para suspender alertas. Los cambios se aplican también a registros anteriores. Las prórrogas individuales prevalecen si son posteriores.</p>
 {rules.map(r=><Rule key={r.category+r.changed} r={r} save={save}/>)}</>}
 {tab==="Seguridad"&&<article className="paper"><h2>Segundo factor para el equipo</h2><p>{report.verified} de {report.staff} cuentas del equipo tienen un autenticador verificado.</p>
 <p>Configura primero tu autenticador y protege su recuperación. Si activas la exigencia, el resto del equipo tendrá que vincular el suyo antes de acceder. Quienes ya lo configuraron seguirán verificando sus inicios de sesión.</p>
 <p><a href="/?view=member&tab=perfil">Configurar mi autenticador ↗</a></p>
 <button onClick={()=>{if(confirm("¿Cambiar la exigencia de segundo factor para todo el equipo?"))save(db.rpc("team_second_factor",{required:!settings.mandatory}))}}>{settings.mandatory?"Volver a modo opcional":"Exigir segundo factor"}</button>
 <p><a href="/?view=admins">Revisar cuentas y permisos</a> · <a href="/?view=health">Estado del sistema</a> · <a href="/?view=rights">Solicitudes y bajas</a></p></article>}
 {tab==="Bitácora"&&<><p>Últimos 15 cambios de plazo, seguridad y prórrogas.</p>{(report.log||[]).map((l,i)=><p key={i}>{fmt(l.at_time)} · {rules.find(r=>r.category===l.category)?.label||"Seguridad"} · {l.reason} {l.until_day&&"hasta "+fmt(l.until_day)}</p>)}</>}
 </fieldset></section>
}
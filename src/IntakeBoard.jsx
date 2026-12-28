import React,{useEffect,useState} from "react";
import {supabase} from "./lib/supabaseClient";
import {routes} from "../supabase/functions/_shared/intake.mjs";
import {calculatorLabels} from "./Finance.jsx";
function Attribution({views}){
 const [titles,set]=useState({}),[usage,store]=useState({});
 const ids=Array.from(new Set(views.map(x=>x.entry).filter(Boolean)));
 useEffect(()=>{if(ids.length)supabase.from("portfolio").select("id,title").in("id",ids.slice(0,50)).then(({data})=>set(Object.fromEntries((data||[]).map(x=>[x.id,x.title]))));supabase.rpc("tool_totals").then(({data})=>store(data||{}))},[views]);
 return <details><summary>Contenido y laboratorio · 30 días</summary><p>Sesiones con permiso de analítica. Se atribuye al enlace de entrada al formulario.</p>{ids.slice(0,50).map(id=>{const list=views.filter(v=>v.entry===id);return <p key={id}>{titles[id]||"Contenido anterior"} · {list.length} aperturas · {list.filter(x=>x.steps===7).length} envíos</p>})}
 {!ids.length&&<p>Aún no hay entradas desde artículos o recursos.</p>}
 <h3>Selecciones de calculadoras</h3>{Object.keys(usage).length?Object.entries(usage).sort((a,b)=>b[1]-a[1]).map(([k,n])=><p key={k}>{calculatorLabels()[k]} · {n}</p>):<p>Sin selecciones registradas.</p>}</details>
}
function Campaign(){
 const [kind,select]=useState(""),[note,tell]=useState("");
 const u=new URL("/punto-de-partida",location.origin);
 u.search=new URLSearchParams({utm_source:"instagram",utm_medium:kind?"post":"bio",utm_campaign:kind||"valor",...(kind?{reto:kind}:{})}).toString();
 return <details><summary>Enlaces para Instagram</summary><label>Destino<select value={kind} onChange={e=>{select(e.target.value);tell("")}}><option value="">Bio · sin preselección</option>{Object.entries(routes).map(([k,[name]])=><option key={k} value={k}>{name}</option>)}</select></label>
 <label>Enlace público<input readOnly value={u.href} onFocus={e=>e.target.select()}/></label><button onClick={async()=>{try{await navigator.clipboard.writeText(u.href);tell("Enlace copiado.")}catch{tell("Selecciona el enlace y cópialo manualmente.")}}}>Copiar enlace</button><p role="status">{note}</p>
 </details>
}
const day=86400000;
const pct=(a,b)=>b?Math.round(100*a/b)+" %":"—";
const time=t=>new Date(t).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Bogota"});
function hours(start,end){
 const a=Date.parse(start)-5*3600000,b=Date.parse(end)-5*3600000;
 let total=0;
 for(let t=Math.floor(a/day)*day;t<b;t+=day){
  if([0,6].includes(new Date(t).getUTCDay()))continue;
  total+=Math.max(0,Math.min(t+18*3600000,b)-Math.max(a,t+8*3600000));
 }
 return total/3600000
}
function quantile(arr,p){
 const sorted=[...arr].sort((a,b)=>a-b);
 if(!sorted.length)return "—";
 const j=(sorted.length-1)*p;
 return (sorted[Math.floor(j)]+(j%1)*(sorted[Math.ceil(j)]-sorted[Math.floor(j)])).toFixed(1)
}
export default function IntakeBoard(){
 const [data,set]=useState(null),[error,fail]=useState(""),[busy,wait]=useState(false);
 async function load(ref=null,mark=null){
  wait(true);fail("");
  try{
   const res=await supabase.rpc("intake_board",{ref,mark});
   if(res.error)throw res.error;
   set(res.data)
  }catch{fail("No pude actualizar los casos. Vuelve a intentarlo.")}finally{wait(false)}
 }
 useEffect(()=>{load()},[]);
 const {cases=[],views=[]}=data||{},now=Date.now();
 const measured=cases.filter(x=>x.measure),recent=measured.filter(x=>now-Date.parse(x.created)<30*day);
 const responses=measured.filter(x=>x.responded).map(x=>hours(x.created,x.responded));
 const complete=views.filter(x=>x.steps===7);
 const began=views.filter(x=>x.steps>=1);
 const pending=cases.filter(x=>!x.responded);
 return <section className="paper ipBoard"><div className="between"><h2>Punto de partida</h2><button disabled={busy} onClick={()=>load()}>Actualizar</button></div>
 <a href="/?view=consulting">Abrir Consultoría →</a><Campaign/>{error&&<p role="alert">{error}</p>}
 {data&&<><p>{pending.length} por responder · {pending.filter(x=>x.follow).length} con seguimiento · últimos 90 días</p>
 <details><summary>Casos por referencia · hora de Bogotá</summary>
 <p>Consulta el correo privado para leer el caso. Marca cada acción cuando ocurra. La fecha registrada es la actual.</p>
 {cases.map(x=><div key={x.ref} className="ipRow"><div><a href={"/?view=consulting&case="+encodeURIComponent(x.ref)}>{x.ref} · {x.band} ↗</a><p>{time(x.created)} {x.reserved?" · Reserva vinculada":""}</p>
 {!x.responded&&<small>{hours(x.created,new Date().toISOString())>=30?"Revisar plazo · ":""}{x.follow?"Seguimiento personal":"Respuesta pendiente"}</small>}</div>
 {["responded","met"].map(k=><button disabled={busy||!!x[k]} key={k} onClick={()=>{if(confirm("¿Registrar esta acción ahora para "+x.ref+"?"))load(x.ref,k)}}>{k==="responded"?"Respondí":"Conversación realizada"}{x[k]?" · "+time(x[k]):""}</button>)}</div>)}
 {!cases.length&&<p>Aún no se han compartido casos.</p>}</details>
 <Attribution views={views}/><details><summary>Recorrido y conversión</summary>
 <p>Sesiones con analítica autorizada · 30 días. {views.length} aperturas · {began.length} inicios ({pct(began.length,views.length)}) · {complete.length} envíos ({pct(complete.length,began.length)}) · {views.filter(v=>v.pdf&&v.steps<7).length} descargas sin envío.</p>
 <p>Mediana de tiempo activo hasta el envío · {quantile(complete.map(x=>x.seconds),.5)} s</p>
 <p>Origen · {["instagram","directo","busqueda","referido"].map(s=>s+" "+views.filter(v=>v.source===s).length).join(" · ")}</p>
 <p>Abandono tras 30 minutos sin actividad. El paso 6 incluye la revisión del resumen.</p>
 {["Reto","Perfil","Situación","Valor","Meta","Resumen y contacto"].map((label,i)=>{
 const entered=views.filter(x=>x.steps>=i+1),done=entered.filter(x=>x.steps>i+1),lost=entered.filter(x=>x.steps===i+1&&now-Date.parse(x.last)>1800000);
 return <p key={label}><b>{label}</b> · completado {pct(done.length,entered.length)} · abandono {pct(lost.length,entered.length)}</p>
 })}
 <p>Primera respuesta en horas hábiles · 90 días. Mediana {quantile(responses,.5)} · percentil 90 {quantile(responses,.9)} · dentro de 30 h {pct(responses.filter(x=>x<=30).length,responses.length)}. Estimación de lunes a viernes de 8 a 18 h en Bogotá, sin descontar festivos.</p>
 <p>Reservas vinculadas en casos recientes · {recent.filter(x=>x.reserved).length} de {recent.length}. Sin vínculo · {recent.filter(x=>!x.reserved).length}.</p>
 <p>Conversación realizada dentro de los primeros 30 días · casos con ventana completa, reglas 1.2</p>
 {["Caliente","Tibio","Frío","Por confirmar"].map(b=>{
 const list=measured.filter(x=>x.band===b&&now-Date.parse(x.created)>=30*day),met=list.filter(x=>x.met&&Date.parse(x.met)-Date.parse(x.created)<=30*day);
 return <p key={b}>{b} · {met.length} de {list.length} · {pct(met.length,list.length)}</p>
 })}</details></>}</section>
}
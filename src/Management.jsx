import {Graph} from "./Gallery";
import {Bell} from "lucide-react";
import {useEffect,useState} from "react";
import {supabase as db} from "./lib/supabaseClient";
const fields={audience:"Navegadores estimados",signups:"Cuentas confirmadas",appointments:"Reservas",registrations:"Inscripciones",arrivals:"Entradas QR",departures:"Salidas QR",reads:"Lecturas",downloads:"Descargas",rating:"Valoración"};
export function Trends(){
 const [rows,set]=useState([]),[field,choose]=useState("registrations"),[err,error]=useState("");
 useEffect(()=>{Promise.all([db.rpc("admin_trends"),db.from("audience_month").select("*")]).then(([r,a])=>{set((r.data||[]).map(x=>({...x,audience:a.data?.find(y=>y.month===x.month)?.total??null})));error(r.error?.message||"")})},[]);
 async function exportFile(){
 const x=await import("xlsx"),w=x.utils.book_new();
 x.utils.book_append_sheet(w,x.utils.json_to_sheet(rows.map(r=>({Mes:r.month,...Object.fromEntries(Object.entries(fields).map(([k,l])=>[l,r[k]]))}))),"Indicadores");
 x.writeFile(w,"gestion-mensual.xlsx")
 }
 const max=Math.max(1,...rows.map(x=>Number(x[field])));
 return <section className="paper visualTrends"><h2>Últimos seis meses</h2><Graph rows={rows} field={field} title={fields[field]}/><p>Mes actual en curso · Fechas UTC. Las lecturas cuentan aperturas. La estimación de visitantes cuenta cada navegador una vez al mes en la portada y puede variar si se borran sus datos.</p>
 <div className="actions"><select aria-label="Indicador" value={field} onChange={e=>choose(e.target.value)}>{Object.entries(fields).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
 <button disabled={!rows.length} onClick={exportFile}>Exportar Excel</button><button className="light" onClick={()=>window.print()}>Imprimir / PDF</button></div>
 {err||rows.map(r=><div className="trend" key={r.month}><span>{r.month.slice(0,7)}</span><progress value={Number(r[field])} max={max}/><b>{r[field]??"—"}</b></div>)}</section>
}
export function Timeline({email}){
 const [rows,set]=useState(null);
 return <details onToggle={e=>{if(e.currentTarget.open&&!rows)Promise.all([db.rpc("contact_timeline",{address:email}),db.rpc("contact_resources",{address:email})]).then(([r,d])=>set([...(r.data||[]),...(d.data||[]).map(x=>({activity:x.label,day:x.day,details:"Descarga compartida"}))].sort((a,b)=>b.day.localeCompare(a.day))))}}><summary>Actividad por fecha</summary>{rows?.map((r,i)=><p key={i}>{r.day} · {r.activity} · {r.details}</p>)}</details>
}
export function Inbox({role}){
 const [entries,set]=useState([]);
 useEffect(()=>{let active=true;
 async function load(){
 const events=["events","events_viewer","owner","viewer"].includes(role),agenda=["agenda","agenda_viewer","viewer","owner"].includes(role);
 const checks=[];
 if(role==="owner")checks.push(["Solicitudes de privacidad","rights",db.from("data_requests").select("id",{count:"exact",head:true}).neq("status","Atendida")],["Comunidad pendiente","moderation",db.from("conversations").select("id",{count:"exact",head:true}).is("post_id",null).eq("approved",false)],["Seguimientos vencidos o para hoy","contacts",db.from("contact_followup").select("email",{count:"exact",head:true}).lte("followup",new Date().toLocaleDateString("sv-SE"))]);
 if(["owner","blog"].includes(role))checks.push(["Comentarios por revisar","comments",db.from("conversations").select("id",{count:"exact",head:true}).not("post_id","is",null).eq("approved",false)]);
 if(events)checks.push(["En lista de espera","manage-events",db.from("event_wait").select("id",{count:"exact",head:true})]);
 if(agenda)checks.push(["Reservas por confirmar","slots&status=pending",db.from("appointments").select("id,office_hours!inner(starts)",{count:"exact",head:true}).is("confirmed_at",null).gt("office_hours.starts",new Date().toISOString())],["Citas en las próximas 24 h","slots",db.from("appointments").select("id,office_hours!inner(starts)",{count:"exact",head:true}).gte("office_hours.starts",new Date().toISOString()).lt("office_hours.starts",new Date(Date.now()+86400000).toISOString())]);
 const results=await Promise.all(checks.map(async([title,url,q])=>{const r=await q;return {title,url,n:r.error?"—":r.count}}));
 if(role==="owner"){
  const {data,error}=await db.rpc("retention_report");
  results.unshift({title:error?"Revisar conservación":"Datos vencidos o próximos",url:"retention",n:error?"—":data.expired+data.soon});
 }
 if(active)set(results)
 }
 load();const timer=setInterval(load,60000);return()=>{active=false;clearInterval(timer)}
 },[role]);
 const n=entries.reduce((a,b)=>a+(Number(b.n)||0),0);
 return <details className="hkDrop gcInbox"><summary><Bell size={16}/> Avisos <b>{n}</b></summary><div><strong>Centro de avisos</strong>{entries.map(e=><a key={e.url} href={"?view="+e.url}><span>{e.title}</span><b data-active={e.n>0}>{e.n}</b></a>)}<a href="?view=member">Notificaciones personales →</a></div></details>
}

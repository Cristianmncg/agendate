import {issues} from "./Health";
import React,{useEffect,useState} from "react";
import {supabase as db} from "./lib/supabaseClient";
const today=d=>new Date(d).toLocaleDateString("sv-SE",{timeZone:"America/Bogota"});
export function Receipt({target,kind,change=false}){
 const [show,set]=useState(false),[text,info]=useState("");
 useEffect(()=>{let active=true;db.auth.getSession().then(async({data})=>{if(!data.session)return;const r=await db.rpc("invitation_response",{target,kind});if(active)set(!!r.data)});return()=>{active=false}},[kind,target]);
 if(!show)return null;
 async function confirm(proposed=null){
 const r=await db.rpc("invitation_response",{target,kind,proposed,ack:true});
 info(!r.data?"Comprueba que la invitación siga vigente y la fecha sea futura.":proposed?"Tu propuesta está pendiente de revisión. Se conserva la hora acordada.":"Recepción confirmada. Esto no sustituye tu inscripción ni tu respuesta.")
 }
 return <div className="studio"><button className="light" onClick={()=>confirm()}>Confirmar recepción</button>
 {change&&<details><summary>Solicitar otro horario</summary><form onSubmit={e=>{e.preventDefault();confirm(new Date(e.currentTarget.elements.time.value).toISOString())}}>
 <label>Propuesta en tu hora local<input name="time" type="datetime-local" required/></label><button>Enviar propuesta</button></form></details>}
 <small role="status">{text}</small></div>
}
export function Daily({session,role}){
 const [rows,set]=useState([]),[name,rename]=useState(""),[tasks,update]=useState([]);
 useEffect(()=>{let active=true;
 const agenda=["agenda","owner"].includes(role);
 async function load(){
 const [a,b,c,d,l,h,waiting,retention]=await Promise.all([role.startsWith("blog")?{}:db.rpc("planner_entries"),db.from("member_settings").select("display_name").eq("member",session.user.id).maybeSingle(),agenda?db.from("invitees").select("topic_id,proposed_time").gte("proposed_time",new Date().toISOString()):{},role==="owner"?db.from("contact_followup").select("email").lte("followup",today(Date.now())):{},db.from("work_log").select("ref,due,responsible").eq("done",false).lte("due",today(Date.now())),role==="owner"?db.from("health_checks").select("*").order("checked_at",{ascending:false}).limit(1).maybeSingle():{},agenda?db.from("appointments").select("id,office_hours!inner(starts)",{count:"exact",head:true}).is("confirmed_at",null).gt("office_hours.starts",new Date().toISOString()):{},role==="owner"?db.rpc("retention_report"):{}]);
 if(!active)return;
 set((a.data||[]).filter(x=>today(x.starts)===today(Date.now())));rename(b.data?.display_name||"");
 const alerts=role!=="owner"?[]:!h.data||Date.now()-Date.parse(h.data.checked_at)>5400000?["Control del sistema sin actualizar"]:issues(h.data);
 const due=retention?.data?.expired||0,soon=retention?.data?.soon||0;
 update([...(due+soon?[[due+" plazos cumplidos · "+soon+" próximos a vencer","retention"]]:[]),...(waiting?.count?[[waiting.count+(waiting.count===1?" reserva por confirmar":" reservas por confirmar"),"slots&status=pending"]]:[]),...alerts.map(t=>[t,"health"]),...(l.data||[]).map(x=>["Seguimiento pendiente · "+(x.responsible||x.due),"planner"]),...(c.data||[]).map(x=>["Propuesta de cambio · "+new Date(x.proposed_time).toLocaleString("es-CO"),"agenda&focus="+x.topic_id]),...(d.data?.length?[[d.data.length+" seguimientos de contactos por revisar","contacts"]]:[])])
 }
 load();const timer=setInterval(load,60000);return()=>{active=false;clearInterval(timer)}
 },[role,session.user.id]);
 return <div className="daily"><div><small>Hoy · Bogotá</small><h2>{name?"Hola, "+name:"Tu jornada"}</h2><p>{new Date().toLocaleDateString("es-CO",{timeZone:"America/Bogota",dateStyle:"full"})}</p></div>
 <div>{!rows.length&&!tasks.length?<p>Sin citas ni seguimientos para hoy. Consulta los avisos de tu equipo.</p>:<>
 {rows.map(x=><a key={x.ref} href={"/?view="+x.kind+"&focus="+x.ref}>{new Date(x.starts).toLocaleTimeString("es-CO",{timeZone:"America/Bogota",hour:"2-digit",minute:"2-digit"})} · {x.title}{x.conflict?" · Cruce":""} ↗</a>)}
 {tasks.map(([label,url],i)=><a key={i} href={"/?view="+url}>{label} ↗</a>)}</>}</div></div>
}
export function Media(){
 const [rows,set]=useState(null),[q,search]=useState("");
 useEffect(()=>{db.from("portfolio").select("title,cover,file_path,file_name,kind").is("trashed_at",null).then(({data})=>set(data||[]))},[]);
 const list=(rows||[]).filter(r=>(r.file_path||r.cover)&&[r.title,r.file_name].join(" ").toLowerCase().includes(q.toLowerCase()));
 return <><h1>Biblioteca de archivos</h1><input type="search" aria-label="Buscar archivos" value={q} onChange={e=>search(e.target.value)} placeholder="Título o nombre de archivo"/>
 {!list.length&&rows&&<p>Sin archivos para esta selección. Añade una portada o sube un recurso desde Gestión.</p>}
 <div className="tiles">{list.map((x,i)=><article className="paper" key={i}>
 {/^https:\/\//i.test(x.cover)&&<a href={x.cover} target="_blank" rel="noreferrer"><img loading="lazy" style={{width:"100%"}} src={x.cover} alt={x.title}/></a>}<h3>{x.title}</h3>
 {x.file_path&&<button onClick={async()=>{const {data}=await db.storage.from("community-files").createSignedUrl(x.file_path,60,{download:x.file_name});if(data)location.assign(data.signedUrl);else alert("No se pudo abrir el archivo.")}}>{x.file_name}</button>}</article>)}</div></>
}
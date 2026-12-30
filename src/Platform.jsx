import {CashHistory} from "./ValueSuite";
import {CampaignKit,LayoutChoice,DraftMail,audiences} from "./Operations";
const Consulting=React.lazy(()=>import("./Consulting.jsx"));
import IntakeBoard from "./IntakeBoard";
const Retention=React.lazy(()=>import("./Retention.jsx"));
import {Desk} from "./Editorial";
import {Cookies,Privacy,PrivacyAdmin,MemberPrivacy,Unsubscribe} from "./Privacy";
import {ProfileSheet} from "./Experience";
import {Notices} from "./Alerts";
import {Daily,Media} from "./Office";
import {Planner} from "./Planner";
import {Reservations,Contact,History} from "./Reservations";

import {Trends,Timeline} from "./Management";
import Health from "./Health";
import React,{useState,useEffect} from "react";
import {supabase as db} from "./lib/supabaseClient";
import {ArrowUpRight,CalendarPlus,Check,Download,Star,MessageCircle,ShieldCheck,BookOpen} from "lucide-react";

const link=k=>"/?view="+k;
const date=x=>new Date(x).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short"});
const values=e=>Object.fromEntries(new FormData(e.currentTarget));
const verified=code=>location.origin+"/?view=certificate&code="+code;
const labels={events:"Eventos",topics:"Asuntos",portfolio:"Publicaciones",conversations:"Conversaciones",admin_roles:"Permisos",office_hours:"Disponibilidad",awards:"Certificados",brand_options:"Marca",mail_drafts:"Campañas",admin_settings:"Ajustes"};
const team=(role,group)=>["owner","viewer",group,group+"_viewer"].includes(role);
function useRows(fetcher,watch=[],ms=0){
 const [rows,set]=useState([]),[error,fail]=useState(""),[v,refresh]=useState(0),[loading,load]=useState(true);
 useEffect(()=>{let active=true;async function run(){
 try{const {data,error}=await fetcher();if(active){set(data||[]);fail(error?.message||"");load(false)}}catch{if(active){fail("No se pudo actualizar.");load(false)}}
 }run();const t=ms&&setInterval(run,ms);return()=>{active=false;clearInterval(t)}},[v,...watch]);
 return [rows,()=>refresh(n=>n+1),error,loading]
}
async function action(promise,toast,after,msg="Cambios guardados."){
 const {error}=await promise;
 if(error)return toast(error.message,"error");
 toast(msg);after?.();
}
function saveFile(data,name){
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function calendar(slot){
 const fmt=t=>new Date(t).toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
 return "https://calendar.google.com/calendar/render?"+new URLSearchParams({action:"TEMPLATE",text:slot.label,dates:fmt(slot.starts)+"/"+fmt(Date.parse(slot.starts)+slot.minutes*60000)})
}
export function useBrand(){
 const [brand,refreshBrand]=useRows(()=>db.from("brand_options").select("*").single());
 useEffect(()=>{if(brand.accent)document.documentElement.style.setProperty("--accent",brand.accent)},[brand.accent]);
 useEffect(()=>{window.addEventListener("brandChanged",refreshBrand);return()=>window.removeEventListener("brandChanged",refreshBrand)},[refreshBrand]);
 return brand
}
export function Footer({brand}){
 return <footer className="gcFoot"><strong>Gestiona con Cristian</strong><div><b>Explorar</b><a href="/observatorio">Observatorio del valor</a>
 <a href="/laboratorio">Calculadoras</a><a href="/proyectos">Proyectos</a><a href="/opiniones">Opiniones</a></div><div><b>Contacto</b><a href="/agenda">Reservar</a>
 {brand.whatsapp&&<a href={"https://wa.me/"+brand.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>}
 {brand.contact&&<a href={"mailto:"+brand.contact}>Correo</a>}</div><div><b>Preferencias</b><a href="/?view=privacy">Privacidad</a><Cookies/><a href="/?view=member&tab=privacidad">Gestionar avisos</a><a href="/?view=dashboard">Gestión</a></div></footer>
}
export function Impact(){
 const [data]=useRows(()=>db.rpc("public_impact"));
 return <div className="impact">{Object.entries(data).filter(([,n])=>Number(n)>0).map(([k,n])=><span key={k}><b>{n}</b> {k}</span>)}</div>
}
export function Favorite({item,lesson=-1,changed}){
 const [user,set]=useState(null);
 useEffect(()=>{db.auth.getUser().then(({data})=>set(data.user))},[]);
 const [rows,reload]=useRows(()=>user?db.from("saved_content").select("item").eq("item",item).eq("lesson",lesson):Promise.resolve({data:[]}),[user,item,lesson]);
 const [err,fail]=useState("");
 return <button className="light" onClick={async()=>{
 if(!user){location.href=link("member");return}
 const {error}=await(rows.length?db.from("saved_content").delete().eq("item",item).eq("lesson",lesson):db.from("saved_content").insert({item,lesson}));
 if(error)fail("No se pudo guardar");else {changed?.(!rows.length);reload()}
 }}>{lesson<0?<Star size={16}/>:<Check size={16}/>}{err||(lesson<0?(rows.length?"Guardado · quitar":"Guardar en mi espacio"):(rows.length?"Completada · desmarcar":"Marcar como completada"))}</button>
}
export function Waiting({event,showToast}){
 const [sent,set]=useState(false);
 return <div className="studio"><p>Cuando se libere un cupo, se asignará por orden de llegada. Revisa Mi espacio y completa tu inscripción con el mismo correo en las dos horas de prioridad.</p><button disabled={sent} onClick={async()=>{
 const {data}=await db.auth.getUser();if(!data.user){location.href=link("member");return}
 action(db.rpc("join_event_queue",{target:event.id}),showToast,()=>set(true),"Consulta Mi espacio. Cuando sea tu turno tendrás dos horas de prioridad para inscribirte.")
 }}>{sent?"En lista de espera":"Unirme a la lista de espera"}</button></div>
}
function Overview({adminRole:role,session}){
 const [summary,,err,loading]=useRows(async()=>{
 const queries=[];
 const count=(table,label,to,field,val)=>{let q=db.from(table).select("*",{head:true,count:"exact"});if(field)q=q.eq(field,val);queries.push(q.then(r=>({label,to,n:r.count,error:r.error})))};
 if(team(role,"agenda")){count("topics","Asuntos abiertos","agenda","status","open");count("appointments","Reservas","slots")}
 if(team(role,"events")){count("events","Eventos abiertos","manage-events","status","open");count("event_registrations","Inscripciones","analytics");count("event_wait","En espera","manage-events");if(role==="owner")count("newsletter_subscribers","Suscripciones","site")}
 if(team(role,"blog"))count("portfolio","Artículos","articles","kind","post");
 if(role==="owner")count("conversations","Mensajes en revisión","moderation","approved",false);
 const data=await Promise.all(queries);return {data,error:data.find(r=>r.error)?.error}
 },[role],15000);
 const [events]=useRows(()=>team(role,"events")?db.from("live_event_metrics").select("*").order("event_date",{ascending:false}).limit(6):Promise.resolve({data:[]}),[role],15000);
 return <div className="glassOverview"><div className="between"><div><small>GESTIÓN · VISTA GENERAL</small><h1>Mi oficina</h1></div><small>Actualización cada 15 s</small></div>
 <LayoutChoice>{role==="owner"&&<Briefing/>}<div className="pulseGrid"><Daily session={session} role={role}/><section><h2>Indicadores del equipo</h2>{err&&<p>{err}</p>}{loading?"Consultando…":<div className="tiles">{summary.map(r=><a key={r.label} className="tile paper" href={link(r.to)}><small>{r.label} ↗</small><strong className="metric">{r.n??"—"}</strong></a>)}</div>}
 </section></div><Desk role={role}/>{role==="owner"&&<IntakeBoard/>}{role==="owner"&&<div className="glassReports"><Trends/><Pipeline/></div>}
 {events.length>0&&<div className="paper"><h3>Ocupación por evento</h3>{events.map(e=><div key={e.id} className="between">{e.title}<span>{e.registered} / {e.capacity||"sin límite"}{e.capacity&&<progress value={e.registered} max={e.capacity}/>}</span></div>)}</div>}</LayoutChoice></div>
}
function Pipeline(){
 const [contacts]=useRows(()=>db.rpc("contact_list"));
 const [tracking]=useRows(()=>db.from("contact_followup").select("email,stage,followup"));
 const groups=["Nuevo","Contactado","En acompañamiento","En pausa","Finalizado"];
 const byEmail=new Map(tracking.map(x=>[x.email,x]));
 return <section className="paper gcPipeline"><small>CRM · {contacts.length} contactos</small><h2>Seguimiento</h2>{groups.map((g,i)=>{const amount=contacts.filter(x=>(byEmail.get(x.email)?.stage||"Nuevo")===g).length;return <a key={g} href={"/?view=contacts&stage="+encodeURIComponent(g)}><span>{g}</span><b>{amount}</b><i style={{width:100*amount/Math.max(1,contacts.length)+"%",background:["#f59b55","#a8b5ff","#90d4bc","#f1d684","#dbadf1"][i]}}/></a>})}<h3>Próximos seguimientos</h3>{tracking.filter(x=>x.followup).sort((a,b)=>a.followup.localeCompare(b.followup)).slice(0,4).map(x=><a key={x.email} href={"/?view=contacts&q="+encodeURIComponent(x.email)}>{x.email} · {x.followup}</a>)}{!tracking.some(x=>x.followup)&&<a href="/?view=contacts">Programar desde Contactos →</a>}</section>
}
function WorkHours({isViewer,showToast}){
 const [rows,reload,error,loading]=useRows(()=>db.from("office_rules").select("*"));
 const [day,choose]=useState(1),rule=rows.find(r=>r.day===day);
 return <details className="paper"><summary>Jornada semanal · Bogotá</summary><p>Los límites se aplican a horarios nuevos o modificados. Los días sin configurar no tienen límite.</p>
 <label>Día<select value={day} onChange={e=>choose(+e.target.value)}>{["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"].map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select></label>
 {error||(!loading&&<form key={day+JSON.stringify(rule)} onSubmit={e=>{e.preventDefault();const f=values(e);action(db.from("office_rules").upsert({day,opens:f.opens,closes:f.closes,enabled:!f.off}),showToast,reload)}}>
 <fieldset disabled={isViewer}><p>{rule?"Configurado":"Sin límite"}</p><label>Apertura<input type="time" name="opens" defaultValue={rule?.opens||"08:00"} required/></label><label>Cierre<input type="time" name="closes" defaultValue={rule?.closes||"17:00"} required/></label>
 <label><input type="checkbox" name="off" defaultChecked={rule&&!rule.enabled}/> Día no laborable</label>
 <button>Guardar jornada</button>{rule&&<button type="button" className="light" onClick={()=>action(db.from("office_rules").delete().eq("day",day),showToast,reload)}>Quitar límite</button>}</fieldset></form>)}</details>
}
function AgendaTools({slots,isViewer,showToast,choose}){
 const [days,reload]=useRows(()=>db.from("agenda_breaks").select("*").order("first_day"));
 const [cancelled]=useRows(()=>db.from("cancelled_bookings").select("*").order("cancelled_at",{ascending:false}).limit(50),[],30000);
 const [anchor,shift]=useState(new Date()),[weekly,week]=useState(false);
 const first=new Date(anchor.getFullYear(),anchor.getMonth(),weekly?anchor.getDate():1);
 first.setDate(first.getDate()-(first.getDay()+6)%7);
 const move=n=>shift(weekly?new Date(anchor.getFullYear(),anchor.getMonth(),anchor.getDate()+7*n):new Date(anchor.getFullYear(),anchor.getMonth()+n,1));
 return <><div className="actions"><button aria-label="Anterior" onClick={()=>move(-1)}>←</button><b>{anchor.toLocaleDateString("es-CO",{month:"long",year:"numeric"})}</b><button aria-label="Siguiente" onClick={()=>move(1)}>→</button><button className="light" onClick={()=>week(!weekly)}>{weekly?"Ver mes":"Ver semana"}</button></div>
 <div className="gcCalendar">{["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(x=><b key={x}>{x}</b>)}{Array.from({length:weekly?7:42},(_,i)=>{
 const day=new Date(first);day.setDate(first.getDate()+i);
 const key=[day.getFullYear(),String(day.getMonth()+1).padStart(2,"0"),String(day.getDate()).padStart(2,"0")].join("-");
 return <div key={i} style={{opacity:weekly||day.getMonth()===anchor.getMonth()?1:.5}}>{day.getDate()}{days.some(d=>d.first_day<=key&&d.last_day>=key)&&<small>Bloqueado</small>}{slots.filter(s=>new Date(s.starts).toDateString()===day.toDateString()).map(s=><button type="button" className="rsDay" key={s.id} title={s.label} onClick={()=>choose(s)}>{new Date(s.starts).toLocaleTimeString("es-CO",{hour:"2-digit",minute:"2-digit",hour12:false})} {s.available?"Libre":"Cita"}</button>)}</div>})}</div>
 <WorkHours {...{isViewer,showToast}}/><details className="paper"><summary>Vacaciones y días bloqueados · Colombia</summary>
 {!isViewer&&<form onSubmit={e=>{e.preventDefault();action(db.from("agenda_breaks").insert(values(e)),showToast,reload)}}><label>Desde<input type="date" name="first_day" required/></label><label>Hasta<input type="date" name="last_day" required/></label><button>Bloquear fechas</button></form>}
 {days.map(d=><p key={d.id}>{d.first_day} — {d.last_day} {!isViewer&&<button onClick={()=>action(db.from("agenda_breaks").delete().eq("id",d.id),showToast,reload)}>Desbloquear</button>}</p>)}</details>
 <details className="paper"><summary>Últimas cancelaciones y cambios</summary>{cancelled.map(c=><p key={c.id}>{date(c.starts)} · {c.label} · {c.reason||"Sin motivo"}</p>)}</details></>
}
function Slots(props){return <Reservations {...props} {...{useRows,AgendaTools,calendar,action}}/>}
async function makeDiploma(code){
 const {data}=await db.rpc("validate_award",{code});const r=data?.[0];
 if(!r)return alert("Este certificado no está vigente.");
 const [{default:PDF},{default:QR}]=await Promise.all([import("jspdf"),import("qrcode")]);
 const {data:stamp}=await db.from("brand_options").select("issuer,accent").eq("id",1).maybeSingle();
 const doc=new PDF({orientation:"landscape",unit:"mm",format:"a4"});
 const center=(text,y,size)=>{doc.setFontSize(size);doc.setFontSize(Math.min(size,size*244/Math.max(1,doc.getTextWidth(text))));doc.text(text,148.5,y,{align:"center"})};
 doc.setFillColor(252,248,240);doc.rect(0,0,297,210,"F");doc.setDrawColor(stamp?.accent||"#e56517");doc.setLineWidth(1);doc.rect(9,9,279,192);
 doc.setTextColor(28,32,40);doc.setFont("helvetica","bold");center((stamp?.issuer||"Gestiona con Cristian").toUpperCase(),29,15);doc.setFont("times","bold");center(r.activity.startsWith("Curso · ")?"Certificado de finalización":"Certificado de asistencia",56,34);
 doc.setFont("helvetica","normal");center("Se certifica que",74,13);doc.setFont("times","italic");center(r.participant,92,32);doc.setFont("helvetica","normal");center(r.activity.startsWith("Curso · ")?"completó":"asistió a",106,13);doc.setFont("helvetica","bold");center(r.activity,121,21);doc.setFont("helvetica","normal");center("Fecha: "+r.held,133,13);
 doc.addImage(await QR.toDataURL(verified(code),{width:420,margin:3}),"PNG",129.5,141,38,38);center("Escanea el QR para verificar su validez",185,10);center(code,192,8);doc.save("certificado-"+code+".pdf")
}
function Certificate(){
 const code=new URLSearchParams(location.search).get("code");
 const [rows,,,loading]=useRows(()=>db.rpc("validate_award",{code}));
 const r=rows[0];return <section className="paper reading"><ShieldCheck/><h2>{loading?"Comprobando certificado…":r?"Certificado válido":"Certificado no encontrado o revocado"}</h2>{r&&<><p>{r.participant} · {r.activity}</p><p>Fecha del evento · {r.held}</p><button onClick={()=>makeDiploma(code)}>Descargar PDF</button></>}</section>
}
function Participation({team=false,showToast,isViewer,TicketCard}){
 const [rows,reload,err]=useRows(()=>db.rpc("my_participation",{team}),[team],20000);
 const [ticket,display]=useState(null),[term,search]=useState("");
 async function see(reg){
 const {data,error}=await db.functions.invoke("member-tools",{body:{action:"ticket",id:reg}});
 if(error)return showToast("No se pudo recuperar el boleto.","error");
 display(data)
 }
 const [activity,pick]=useState(""),[filter,select]=useState("");
 const keyOf=r=>r.activity+" · "+r.held;
 const group=rows.filter(r=>!activity||keyOf(r)===activity);
 const scores=group.filter(r=>r.rating),present=group.filter(r=>r.attended);
 const filters=[["","Inscripciones",()=>true],["present","Ingresos",r=>r.attended],["pending","Sin ingreso",r=>!r.attended],["award","Por certificar",r=>r.attended&&!r.certificate],["survey","Sin encuesta",r=>r.attended&&!r.rating]];
 const shown=group.filter(filters.find(x=>x[0]===filter)[2]);
 return <section><h2>{team?"Certificados y encuestas":"Mis eventos y certificados"}</h2>
 {team&&<div className="paper valueSuite"><label>Evento y fecha<select value={activity} onChange={e=>pick(e.target.value)}><option value="">Todos los eventos</option>{[...new Set(rows.map(keyOf))].map(k=><option key={k}>{k}</option>)}</select></label>
 <p aria-live="polite">{present.length} de {group.length} ingresos registrados · Actualización cada 20 segundos</p>
 <progress aria-label="Asistencia" value={present.length} max={group.length||1}/>
 <div className="actions">{filters.map(([id,label,test])=><button key={id} aria-pressed={filter===id} className={filter===id?"":"light"} onClick={()=>select(id)}>{label} · {group.filter(test).length}</button>)}</div>
 {!shown.length&&!!rows.length&&<p>Sin registros para este filtro.</p>}</div>}
 {team&&<p>{scores.length?"Valoración media · "+(scores.reduce((n,x)=>n+x.rating,0)/scores.length).toFixed(1)+" / 5 ("+scores.length+")":"Sin valoraciones todavía."} Los certificados requieren un ingreso verificado.</p>}
 {rows.length>4&&<input aria-label="Buscar participante o evento" value={term} placeholder="Buscar participante o evento" onChange={e=>search(e.target.value)}/>}
 {ticket&&<div className="paper"><button className="light" onClick={()=>display(null)}>Cerrar boleto</button><TicketCard ticketData={ticket}/></div>}
 {err||(!rows.length&&<p>No hay inscripciones registradas.</p>)}
 {shown.filter(r=>(r.participant+" "+r.activity).toLowerCase().includes(term.toLowerCase())).map(r=><article className="paper" key={r.reg}><small>{r.held} · {r.attended?"Ingreso validado":"Sin ingreso registrado"}</small><h3>{r.activity}</h3>{r.participant}
 <div className="actions">{!team&&<button onClick={()=>see(r.reg)}>Mi boleto QR</button>}
 {r.certificate&&<><button onClick={()=>makeDiploma(r.certificate)}><Download size={16}/>Certificado PDF</button><a href={verified(r.certificate)}>Verificar</a></>}
 {team&&!isViewer&&r.attended&&<button className={r.certificate?"danger":""} onClick={()=>{
 if(confirm((r.certificate?"¿Revocar":"¿Emitir")+" certificado para "+r.participant+"? El QR permite verificar nombre, evento y fecha."))action(db.rpc("issue_award",{target:r.reg,withdraw:!!r.certificate}),showToast,reload)
 }}>{r.certificate?"Revocar":"Emitir certificado"}</button>}</div>
 {team&&r.rating&&<blockquote>{r.rating}/5 · {r.note}</blockquote>}
 {!team&&r.attended&&<details><summary>Encuesta de satisfacción</summary><form onSubmit={e=>{e.preventDefault();action(db.rpc("rate_event",{target:r.reg,...values(e)}),showToast,reload,"Gracias por tu opinión.")}}><label>Valoración<select name="score" defaultValue={r.rating||""} required><option value="">Selecciona</option>{[5,4,3,2,1].map(i=><option key={i} value={i}>{i} de 5</option>)}</select></label><label>Comentarios para el equipo<textarea maxLength={1200} name="feedback" defaultValue={r.note||""}/></label><button>Enviar valoración</button></form></details>}
 </article>)}</section>
}
export function Security({showToast,challenge=false}){
 const [factors,reload]=useRows(async()=>{const {data,error}=await db.auth.mfa.listFactors();return {data:data?.totp,error}});
 const [pending,set]=useState(null),[busy,wait]=useState(false);
 async function enroll(){
 wait(true);const {data,error}=await db.auth.mfa.enroll({factorType:"totp",friendlyName:"Gestiona "+Date.now()});wait(false);
 if(error)return showToast(error.message,"error");set(data)
 }
 async function verify(e){
 e.preventDefault();const factorId=pending?.id||factors[0]?.id;if(!factorId)return;
 wait(true);const {error}=await db.auth.mfa.challengeAndVerify({factorId,code:values(e).code});wait(false);
 if(error)return showToast("Código no válido. Prueba el siguiente.","error");location.reload()
 }
 async function endOthers(){
  if(!confirm("¿Cerrar tus otras sesiones? Mantendrás el acceso aquí."))return;
  wait(true);
  try{const {error}=await db.auth.signOut({scope:"others"});showToast(error?"No se pudo completar el cierre.":"Otras sesiones revocadas. Los accesos ya emitidos pueden durar hasta su vencimiento.",error?"error":"success")}finally{wait(false)}
 }
 return <section className="paper"><h3>Verificación en dos pasos</h3>
 {pending&&<><p>Escanea con tu aplicación de autenticación y guarda el acceso antes de activar.</p><img src={pending.totp.qr_code} alt="Configurar autenticador"/></>}
 {pending||challenge?<form onSubmit={verify}><label>Código de seis dígitos<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" name="code" required/></label><button disabled={busy}>Verificar</button></form>:factors.length?<p>Autenticador activo.</p>:<button disabled={busy} onClick={enroll}>Configurar autenticador</button>}
 {!challenge&&!pending&&<><p>No compartas el código QR. Conserva el acceso a tu autenticador en un lugar seguro.</p><button className="light" disabled={busy} onClick={endOthers}>Cerrar sesiones de otros dispositivos</button></>}
 </section>
}
function Member(props){
 const reserve=new URLSearchParams(location.search).get("reserve");
 useEffect(()=>{if(props.session&&reserve)location.replace("?view=book&slot="+encodeURIComponent(reserve))},[props.session,reserve]);
 const {session,showToast,Account}=props;
 if(!session)return <section className="reading"><p>{reserve?"Accede para continuar con el horario que elegiste.":"Usa el correo con el que te inscribiste para ver tus boletos y certificados."}</p><Account/></section>;
 return <MemberArea {...props}/>
}
import {Briefing,Portal} from "./Journey";
function MemberArea(props){
 const {session,showToast}=props;
 const [section,set]=useState(({consultoria:"Consultoría",perfil:"Perfil",privacidad:"Privacidad",reservas:"Reservas",entradas:"Entradas",guardados:"Guardados"})[new URLSearchParams(location.search).get("tab")]||"Inicio");
 const [pending]=useRows(()=>db.rpc("pending_surveys"));
 const [shared,refreshShared]=useRows(()=>db.from("shared_downloads").select("item,portfolio(title)").eq("member",session.user.id));
 const [diplomas]=useRows(()=>db.from("course_passes").select("id,portfolio(title)").eq("member",session.user.id));
 const [profile,refresh]=useRows(()=>db.from("member_settings").select("*").maybeSingle());
 const [saved,load]=useRows(()=>db.from("saved_content").select("item,lesson,portfolio(title,kind)").eq("lesson",-1));
 const [messages]=useRows(()=>db.rpc("my_messages"),[],20000);
 const [notices,update]=useRows(()=>db.from("member_notices").select("*").order("created_at",{ascending:false}).limit(50),[],15000);
 const [queue,check]=useRows(()=>db.from("event_wait").select("id,event_id,events(title),notified_at,offer_until").eq("member",session.user.id),[session.user.id],30000);
 const unread=notices.filter(x=>!x.seen).length;
 return <><small>MI ESPACIO</small><h1>{profile.display_name||"Mi cuenta"}</h1>
 <div className="actions gcMemberTabs">{["Inicio","Consultoría","Entradas","Reservas","Guardados","Conversaciones","Perfil","Privacidad"].map(k=><button key={k} aria-pressed={section===k} className={section===k?"":"light"} onClick={()=>set(k)}>{k}{k==="Inicio"&&unread?" ("+unread+")":""}</button>)}</div>
 {section==="Consultoría"&&<Portal/>}{section==="Inicio"&&<><Notices pending={pending} notices={notices} date={date} rate={()=>set("Entradas")} mark={n=>action(db.from("member_notices").update({seen:true}).eq("id",n.id),showToast,update)}/>
 <a href="?view=book">Reservar una reunión →</a><h3>Lista de espera</h3>{!queue.length&&<a href="?view=events">Ver próximos eventos →</a>}{queue.map(q=><article key={q.id} className="gcQueue"><div><strong>{q.events?.title}</strong>{!q.offer_until?<p>En espera · Te avisaremos por orden de llegada si tienes los avisos activos.</p>:Date.parse(q.offer_until)>Date.now()?<p>Tu prioridad termina el {date(q.offer_until)}. Quedan {Math.ceil((Date.parse(q.offer_until)-Date.now())/60000)} min. Usa el correo de tu cuenta.</p>:<p>Plazo finalizado</p>}</div><div className="actions">{Date.parse(q.offer_until)>Date.now()&&<a href={"?event="+q.event_id}>Completar inscripción →</a>}<button className="light" onClick={()=>confirm("¿Salir de la lista y ceder tu turno?")&&action(db.from("event_wait").delete().eq("id",q.id),showToast,check)}>Salir de la lista</button></div></article>)}</>}
 {section==="Entradas"&&<>{diplomas.map(x=><p key={x.id}><a href={verified(x.id)}>Certificado · {x.portfolio?.title||"Curso"}</a></p>)}<Participation {...props}/></>}
 {section==="Reservas"&&<Slots {...props}/>}
 {section==="Guardados"&&<><CashHistory/>{shared.map(x=><p key={x.item}>{x.portfolio?.title||"Archivo"} · <button className="light" onClick={()=>action(db.from("shared_downloads").delete().eq("item",x.item).eq("member",session.user.id),showToast,refreshShared)}>Retirar del seguimiento</button></p>)}{!saved.length&&<p>Guarda artículos, recursos o cursos desde su página.</p>}{saved.filter(s=>s.portfolio).map(s=><a className="paper tile" key={s.item} href={link(({post:"blog",resource:"resources",course:"courses",project:"projects",quote:"reviews"})[s.portfolio.kind])+"&item="+s.item}>{s.portfolio.title} ↗</a>)}</>}
 {section==="Conversaciones"&&<>{!messages.length&&<a href="?view=community">Participar en la comunidad</a>}{messages.map((r,i)=><div key={i} className="paper"><small>{r.approved?"Publicado":"No publicado"}</small><p>{r.message}</p>{r.reply&&<blockquote>{r.reply}</blockquote>}</div>)}</>}
 {section==="Privacidad"&&<MemberPrivacy showToast={showToast}/>}{section==="Perfil"&&<><form className="paper" key={profile.member} onSubmit={e=>{e.preventDefault();const d=values(e);action(db.from("member_settings").upsert({member:session.user.id,display_name:d.display_name,notices:!!d.notices,newsletter_topic:d.newsletter_topic,weekly_digest:!!d.notices&&!!d.weekly_digest}),showToast,refresh)}}>
 <h3>{session.user.email}</h3><label>Nombre para mostrar<input name="display_name" maxLength={80} defaultValue={profile.display_name}/></label><label><input type="checkbox" name="notices" defaultChecked={profile.notices!==false}/> Recibir avisos internos de reservas, mensajes, certificados y cupos</label><label><input type="checkbox" name="weekly_digest" defaultChecked={profile.weekly_digest&&profile.notices!==false}/> Recibir en Mi espacio el resumen de mis temas de Comunidad cada lunes si hay novedades. Requiere los avisos internos.</label><label>Preferencia de correo<select name="newsletter_topic" defaultValue={profile.newsletter_topic||""}><option value="">Suscripción original de eventos</option><option value="events">Eventos con saludo personal</option><option value="articles">Solo artículos</option><option value="resources">Solo recursos</option></select></label><p>Al elegir un tema autorizo recibir ese contenido con mi nombre de perfil. Requiere una suscripción confirmada. Puedo cancelarla en Privacidad o desde cada correo.</p><button>Guardar perfil</button></form><Security showToast={showToast}/></>}
 </>
}

function Background({label,column,brand,showToast}){
 const saved=brand[column]||"";
 const [value,set]=useState(saved),[loaded,mark]=useState(""),[busy,wait]=useState(false);
 const valid=/^https:\/\/i\.imgur\.com\/[a-z0-9]{1,80}\.(jpg|jpeg|png|gif|webp|avif)$/i.test(value);
 async function save(){
  wait(true);
  try{
   const {error}=await db.from("brand_options").update({[column]:value||null}).eq("id",1).select("id").single();
   if(error)throw error;
   window.dispatchEvent(new Event("brandChanged"));showToast("Fondo guardado · "+label);
  }catch{showToast("No se pudo guardar el fondo. Inténtalo otra vez.","error")}finally{wait(false)}
 }
 return <div className="paper"><label>{label}<input type="url" placeholder="https://i.imgur.com/…jpg" value={value} disabled={busy} onChange={e=>{mark("");set(e.target.value.trim().split(/[?#]/)[0])}}/></label>
 {value&&!valid?<p role="alert">Usa un enlace directo de i.imgur.com con extensión de imagen.</p>:<img key={value} alt={"Fondo de "+label} referrerPolicy="no-referrer" style={{width:"100%",height:145,objectFit:"cover",borderRadius:16}} src={value||"/studio.jpg"} onLoad={()=>mark(value)} onError={()=>mark("error")}/>}
 {loaded==="error"&&<p role="alert">No se pudo cargar la imagen.</p>}
 <div className="actions"><button disabled={busy||value===saved||!!value&&(!valid||loaded!==value)} onClick={save}>Guardar fondo</button><button className="light" disabled={busy||!value} onClick={()=>{mark("");set("")}}>Usar original</button></div></div>
}
function Settings({brand,showToast}){
 return <><h2>Personalización</h2><h3>Fondos de las galerías</h3><p>Pega el enlace directo de Imgur. Guarda cada sección por separado. Para restaurar el fondo inicial, pulsa «Usar original» y luego «Guardar fondo».</p><div className="tiles">{brand.id&&[["event_background","Eventos e histórico"],["project_background","Proyectos"],["milestone_background","Trayectoria"]].map(([column,label])=><Background key={column+brand[column]} {...{column,label,brand,showToast}}/>)}</div><h3>Datos de marca</h3><form className="paper" key={brand.id} onSubmit={e=>{e.preventDefault();action(db.from("brand_options").update(values(e)).eq("id",1),showToast,()=>location.reload())}}>
 <label>WhatsApp con prefijo internacional, sin +<input name="whatsapp" pattern="[0-9]{8,15}" defaultValue={brand.whatsapp}/></label>
 <label>Instagram sin @<input name="instagram" required pattern="[A-Za-z0-9._]+" defaultValue={brand.instagram}/></label>
 <label>Correo público de contacto<input type="email" name="contact" defaultValue={brand.contact}/></label>
 <label>Nombre del emisor en los certificados<input name="issuer" required minLength={2} maxLength={70} defaultValue={brand.issuer||"Gestiona con Cristian"}/></label>
 <label>Color destacado<input type="color" name="accent" defaultValue={brand.accent}/></label>
 <label>Texto adicional de privacidad<textarea name="privacy" defaultValue={brand.privacy} rows={7}/></label><button>Guardar ajustes</button></form>
 <a href="?view=profile">Editar presentación de portada →</a></>
}
function Contacts({showToast}){
 const [visits]=useRows(()=>db.from("appointments").select("*,office_hours(label,starts)").order("created_at",{ascending:false}));
 const [details]=useRows(()=>db.rpc("contact_details"));
 const [people,,err]=useRows(()=>db.rpc("contact_list"));
 const [notes,reload]=useRows(()=>db.from("contact_followup").select("*"));
 const [term,search]=useState(new URLSearchParams(location.search).get("q")||new URLSearchParams(location.search).get("stage")||"");
 const directory=people.map(p=>({...p,visits:visits.filter(x=>x.email.toLowerCase()===p.email.toLowerCase()),...details.find(x=>x.address===p.email),...notes.find(x=>x.email===p.email)})).filter(p=>([p.email,p.visits[0]?.intake?.name,p.visits[0]?.intake?.phone,p.visits[0]?.intake?.company,p.tags,p.organization,p.stage||"Nuevo"].join(" ")).toLowerCase().includes(term.toLowerCase())).sort((a,b)=>(a.followup||"9999").localeCompare(b.followup||"9999"));
 return <><h1>Contactos</h1><p>Inscripciones y reservas por correo. Solo administración general. Las respuestas de Punto de partida se mantienen fuera del directorio.</p>
 <label>Buscar nombre, teléfono, correo, empresa, estado o etiqueta<input type="search" value={term} onChange={e=>search(e.target.value)}/></label>
 {err||(!directory.length&&<p>Sin resultados.</p>)}
 {directory.map(p=><ProfileSheet key={p.email} label={<>{p.visits[0]?.intake?.name||p.email} · {p.stage||"Nuevo"} {p.followup&&" · Seguimiento "+p.followup}</>}>
 {p.visits.length>0&&<><Contact b={p.visits[0]}/><History items={p.visits.filter(v=>v.office_hours)} isViewer={false} showToast={showToast}/></>}{p.latest&&<p>Último registro · {date(p.latest)}<br/>{p.shared} descargas compartidas · {p.diagnostics} diagnósticos vinculados {p.forms&&" · "+p.forms}</p>}<Timeline email={p.email}/><p>{p.registrations} inscripciones · {p.attended} asistencias QR · {p.meetings} reservas · {p.certificates} certificados</p>
 <form onSubmit={e=>{e.preventDefault();const f=values(e);action(db.from("contact_followup").upsert({...f,followup:f.followup||null,email:p.email}),showToast,reload)}}>
 <label>Organización<input name="organization" maxLength={100} defaultValue={p.organization||p.visits[0]?.intake?.company||""}/></label><label>Estado<select name="stage" defaultValue={p.stage||"Nuevo"}>{["Nuevo","Contactado","En acompañamiento","En pausa","Finalizado"].map(x=><option key={x}>{x}</option>)}</select></label><label>Etiquetas<input name="tags" maxLength={200} defaultValue={p.tags||""}/></label>
 <label>Seguimiento<input name="followup" type="date" defaultValue={p.followup||""}/></label>
 <label>Notas privadas · evita datos sensibles<textarea name="notes" maxLength={2000} defaultValue={p.notes||""}/></label><button>Guardar ficha</button></form></ProfileSheet>)}</>
}
function Campaigns({showToast,session}){
 const [rows,load]=useRows(()=>db.from("mail_drafts").select("*").order("created_at",{ascending:false}));
 const [total]=useRows(async()=>{const r=await db.from("newsletter_subscribers").select("id",{count:"exact",head:true}).not("confirmed_at","is",null);return {data:[r.count]}});
 const [busy,wait]=useState(false);
 async function send(row){
 if(!confirm("¿Enviar «"+row.subject+"» a hasta 100 suscriptores de «"+audiences[row.audience||"all"]+"»? Este envío no se puede retirar."))return;
 wait(true);const {data,error}=await db.functions.invoke("member-tools",{body:{action:"campaign",id:row.id}});wait(false);
 if(error)return showToast("No se confirmó el envío. Revisa el proveedor antes de repetir.","error");
 showToast("Envíos aceptados: "+data.accepted);load()
 }
 return <><h2>Campañas</h2><p>{total[0]??"—"} suscripciones · hasta 100 por envío. Se incluye un enlace para darse de baja.</p>
 <CampaignKit/><DraftMail uid={session?.user?.id} send={(e,reset)=>{e.preventDefault();action(db.from("mail_drafts").insert(values(e)),showToast,()=>{reset();load()})}}/>
 {rows.map(r=><div className="paper" key={r.id}><small>{r.sent_at?"Enviada · "+date(r.sent_at):"Borrador"}</small><h3>{r.subject}</h3><p>{audiences[r.audience||"all"]}</p><p style={{whiteSpace:"pre-wrap"}}>{r.body}</p>
 {!r.sent_at&&<div className="actions"><button disabled={busy||!total[0]} onClick={()=>send(r)}>{r.started_at?"Continuar envío":"Enviar hasta 100"}</button><span>{r.accepted||0} aceptados</span><button className="danger" disabled={busy} onClick={()=>confirm("¿Descartar el borrador?")&&action(db.from("mail_drafts").delete().eq("id",r.id),showToast,load)}>Descartar</button></div>}</div>)}</>
}
function Activity({showToast}){
 const [log]=useRows(()=>db.from("staff_log").select("*").order("created_at",{ascending:false}).limit(75));
 const [days]=useRows(()=>db.rpc("content_backup"));
 return <><h2>Copias de contenido</h2><p>Copia diaria de publicaciones, marca y eventos. Se conservan 14 días en la base. Descarga una copia externa. No incluye cuentas, archivos binarios ni inscripciones.</p>
 <div className="actions">{days.map(day=><button key={day} className="light" onClick={async()=>{const {data,error}=await db.rpc("content_backup",{snapshot_date:day});if(error)return showToast(error.message,"error");saveFile(data,"gestiona-"+day+".json")}}><Download size={16}/>{day}</button>)}</div>
 <h2>Actividad administrativa</h2><div className="paper">{!log.length&&"Sin cambios recientes."}{log.map(r=><p key={r.id}><small>{date(r.created_at)} · {r.actor?.slice(0,8)}</small> · {labels[r.entity]||r.entity} · {({INSERT:"Creación",UPDATE:"Modificación",DELETE:"Eliminación",SEND:"Envío"})[r.action]}</p>)}</div></>
}
const CarouselEditor=React.lazy(()=>import("./CarouselEditor.jsx"));
const InstagramAdmin=React.lazy(()=>import("./InstagramAdmin.jsx"));
const pages={instagram:InstagramAdmin,carousel:CarouselEditor,consulting:Consulting,retention:Retention,rights:PrivacyAdmin,media:Media,planner:Planner,contacts:Contacts,health:Health,dashboard:Overview,member:Member,book:Slots,slots:Slots,settings:Settings,activity:Activity,awards:Participation,certificate:Certificate,campaigns:Campaigns,unsubscribe:Unsubscribe,privacy:Privacy};
export function Platform(props){
 const Page=pages[props.panel];return <div className="studio platform"><React.Suspense fallback={<p role="status">Abriendo panel…</p>}><Page {...props} team={props.panel==="awards"}/></React.Suspense></div>
}
export const platformAdmin=["instagram","carousel","consulting","retention","rights","media","planner","contacts","health","dashboard","slots","settings","activity","awards","campaigns"];
export const platformPublic=["member","book","certificate","unsubscribe","privacy"];

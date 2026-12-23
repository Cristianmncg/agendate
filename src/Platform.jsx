import {Daily,Media} from "./Office";
import {Planner} from "./Planner";
import {BookingMeeting} from "./Meeting";
import {Share} from "./Sharing";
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
 const [brand]=useRows(()=>db.from("brand_options").select("*").single());
 useEffect(()=>{if(brand.accent)document.documentElement.style.setProperty("--accent",brand.accent)},[brand.accent]);
 return brand
}
export function Footer({brand}){
 return <footer className="gcFoot"><strong>Gestiona con Cristian</strong>
 <a href="?view=projects">Proyectos</a><a href="?view=reviews">Opiniones</a><a href="?view=book">Reservar</a>
 {brand.whatsapp&&<a href={"https://wa.me/"+brand.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>}
 {brand.contact&&<a href={"mailto:"+brand.contact}>Contacto</a>}<a href="?view=privacy">Privacidad</a><a href="?view=dashboard">Gestión</a></footer>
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
 return <div className="studio"><button disabled={sent} onClick={async()=>{
 const {data}=await db.auth.getUser();if(!data.user){location.href=link("member");return}
 action(db.rpc("join_event_queue",{target:event.id}),showToast,()=>set(true),"Te avisaremos en Mi espacio si se libera un cupo.")
 }}>{sent?"En lista de espera":"Unirme a la lista de espera"}</button></div>
}
function Overview({adminRole:role,session}){
 const [summary,,err,loading]=useRows(async()=>{
 const queries=[];
 const count=(table,label,to,field,val)=>{let q=db.from(table).select("*",{head:true,count:"exact"});if(field)q=q.eq(field,val);queries.push(q.then(r=>({label,to,n:r.count,error:r.error})))};
 if(team(role,"agenda")){count("topics","Asuntos abiertos","agenda","status","open");count("appointments","Reservas","slots")}
 if(team(role,"events")){count("events","Eventos abiertos","manage-events","status","open");count("event_registrations","Inscripciones","analytics");count("event_wait","En espera","manage-events");if(["owner","events"].includes(role))count("newsletter_subscribers","Suscripciones","site")}
 if(team(role,"blog"))count("portfolio","Artículos","articles","kind","post");
 if(role==="owner")count("conversations","Mensajes en revisión","moderation","approved",false);
 const data=await Promise.all(queries);return {data,error:data.find(r=>r.error)?.error}
 },[role],15000);
 const [events]=useRows(()=>team(role,"events")?db.from("live_event_metrics").select("*").order("event_date",{ascending:false}).limit(6):Promise.resolve({data:[]}),[role],15000);
 return <><div className="between"><div><small>GESTIÓN · VISTA GENERAL</small><h1>Panel general</h1></div><small>Actualización cada 15 s</small></div>
 <Daily session={session} role={role}/>{err&&<p>{err}</p>}{loading?"Consultando…":<div className="tiles">{summary.map(r=><a key={r.label} className="tile paper" href={link(r.to)}><small>{r.label} ↗</small><strong className="metric">{r.n??"—"}</strong></a>)}</div>}
 <div className="actions">{(team(role,"agenda")||team(role,"events"))&&<a className="pill" href="/?view=planner">Calendario</a>}{team(role,"agenda")&&<a className="pill" href="?view=agenda">Reuniones</a>}{team(role,"events")&&<a className="pill" href="?view=manage-events">Programación</a>}{team(role,"blog")&&<a className="pill" href="?view=articles">Blog</a>}</div>
 {role==="owner"&&<Trends/>}
 {events.length>0&&<div className="paper"><h3>Ocupación por evento</h3>{events.map(e=><div key={e.id} className="between">{e.title}<span>{e.registered} / {e.capacity||"sin límite"}{e.capacity&&<progress value={e.registered} max={e.capacity}/>}</span></div>)}</div>}</>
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
function AgendaTools({slots,isViewer,showToast}){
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
 return <div key={i} style={{opacity:weekly||day.getMonth()===anchor.getMonth()?1:.5}}>{day.getDate()}{days.some(d=>d.first_day<=key&&d.last_day>=key)&&<small>Bloqueado</small>}{slots.filter(s=>new Date(s.starts).toDateString()===day.toDateString()).map(s=><small key={s.id} title={s.label}>{new Date(s.starts).toLocaleTimeString("es-CO",{hour:"2-digit",minute:"2-digit",hour12:false})} {s.available?"Libre":"Cita"}</small>)}</div>})}</div>
 <WorkHours {...{isViewer,showToast}}/><details className="paper"><summary>Vacaciones y días bloqueados · Colombia</summary>
 {!isViewer&&<form onSubmit={e=>{e.preventDefault();action(db.from("agenda_breaks").insert(values(e)),showToast,reload)}}><label>Desde<input type="date" name="first_day" required/></label><label>Hasta<input type="date" name="last_day" required/></label><button>Bloquear fechas</button></form>}
 {days.map(d=><p key={d.id}>{d.first_day} — {d.last_day} {!isViewer&&<button onClick={()=>action(db.from("agenda_breaks").delete().eq("id",d.id),showToast,reload)}>Desbloquear</button>}</p>)}</details>
 <details className="paper"><summary>Últimas cancelaciones y cambios</summary>{cancelled.map(c=><p key={c.id}>{date(c.starts)} · {c.label} · {c.reason||"Sin motivo"}</p>)}</details></>
}
function Slots({panel,session,isViewer,showToast}){
 const manager=panel==="slots";
 const [past,historyRefresh]=useRows(()=>panel==="member"?db.rpc("booking_history"):Promise.resolve({data:[]}),[panel]);
 const [answers]=useRows(()=>session?db.rpc("active_bookings"):Promise.resolve({data:[]}),[session?.user.id],30000);
 const [slots,load,err]=useRows(()=>db.from("office_hours").select("*").gte("starts",new Date().toISOString()).order("starts"),[],15000);
 const [bookings,reload]=useRows(()=>session?db.from("appointments").select("*"):Promise.resolve({data:[]}),[session?.user.id],15000);
 const refresh=()=>{load();reload();historyRefresh()};
 function create(e){
 e.preventDefault();const form=e.currentTarget;const data=values(e);
 if(Date.parse(data.starts)<=Date.now())return showToast("Elige una fecha futura.","error");
 const {weeks,...slot}=data;const batch=Array.from({length:Number(weeks)},(_,i)=>{const t=new Date(data.starts);t.setDate(t.getDate()+7*i);return {...slot,starts:t.toISOString()}});
 action(db.from("office_hours").insert(batch),showToast,()=>{form.reset();refresh()})
 }
 const exact=panel==="book"&&new URLSearchParams(location.search).get("slot");
 const focused=manager&&new URLSearchParams(location.search).get("focus");
 const shown=slots.filter(s=>!focused||focused===s.id).filter(s=>!exact||exact===s.id).filter(s=>manager||s.available||bookings.some(b=>b.slot===s.id&&b.member===session?.user.id));
 return <section>{focused&&<a href="/?view=slots">← Todas las reservas</a>}{exact&&<a href="?view=book">← Todos los horarios</a>}{panel!=="book"&&<h2>{manager?"Horarios y reservas":"Mis reservas"}</h2>}<p>Horarios en tu zona local · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
 {manager&&<AgendaTools {...{slots,isViewer,showToast}}/>}
 {manager&&!isViewer&&<form className="paper" onSubmit={create}><div className="tiles"><label>Asunto<input name="label" maxLength={100} required/></label><label>Inicio<input name="starts" type="datetime-local" required/></label><label>Duración en minutos<input type="number" name="minutes" defaultValue={30} min={10} max={240} required/></label><label>Descanso posterior en minutos<input name="buffer" type="number" min={0} max={120} required defaultValue={0}/></label><label>Semanas consecutivas<input type="number" name="weeks" min="1" max="12" required defaultValue="1"/></label></div><button>Abrir horario</button></form>}

 {panel==="member"&&<details className="paper"><summary>Historial de reservas ({past.length})</summary>{past.map((r,i)=><p key={i}>{r.label} · {date(r.starts)} · {r.cancelled?"Cancelada":"Fecha pasada"}</p>)}</details>}
 {err||(!shown.length&&<div className="emptyLibrary"><div><h2>{exact?"Este horario ya no está disponible":"Sin horarios disponibles"}</h2><p>Vuelve más tarde o prepara tu entrevista mientras se abren nuevas fechas.</p></div>{!manager&&<a className="pill" href="?view=start">Preparar entrevista →</a>}</div>)}
 {shown.map(s=>{const b=bookings.find(b=>b.slot===s.id);return <div className="paper" key={s.id}><small>{date(s.starts)} · {s.minutes} min</small><h3>{s.label}</h3>
 {b?.diagnostic_ref&&<p>Punto de partida · {b.diagnostic_ref}</p>}{b&&<BookingMeeting key={b.id+s.starts} {...{b,s,refresh,showToast}} edit={manager&&!isViewer}/>}{b&&<p>{answers.find(r=>r.booking===b.id)?.status||"Reserva registrada"}</p>}{manager&&<p>{b?.email||(s.available?"Disponible":"Reservado")}</p>}<div className="actions">
 {b&&b.member===session?.user.id&&!manager&&<details><summary>Reprogramar</summary><form onSubmit={e=>{e.preventDefault();if(confirm("¿Cambiar el horario de la reunión?"))action(db.rpc("move_booking",{old_slot:s.id,new_slot:values(e).newSlot}),showToast,refresh,"Horario actualizado.")}}><select aria-label="Nuevo horario" name="newSlot" required defaultValue=""><option value="">Selecciona un horario</option>{slots.filter(t=>t.available&&t.label===s.label&&t.minutes===s.minutes).map(t=><option value={t.id} key={t.id}>{date(t.starts)}</option>)}</select><button>Guardar cambio</button></form></details>}
 {b&&<a href={calendar(s)} target="_blank" rel="noreferrer">Añadir a Google Calendar ↗</a>}
 {(!manager||!isViewer)&&(b||s.available&&!manager)&&<button onClick={()=>{
 if(!session){location.href="?view=member&reserve="+encodeURIComponent(s.id);return}
 if(b){const reason=prompt("¿Cancelar la reserva del "+date(s.starts)+"? Motivo opcional. No incluyas datos personales.","");if(reason!==null)action(db.rpc("cancel_booking_with_reason",{target:s.id,reason}),showToast,refresh);return}
 if(confirm("¿Reservar el "+date(s.starts)+(sessionStorage.getItem("gc-case")?" y vincular el diagnóstico "+sessionStorage.getItem("gc-case"):"")+"?"))action(db.rpc("handle_booking",{target:s.id}),showToast,async()=>{const code=sessionStorage.getItem("gc-case");if(code){const {error}=await db.rpc("link_diagnostic",{target_slot:s.id,code});if(error)showToast("Reserva guardada. Menciona tu referencia en la cita.","error");sessionStorage.removeItem("gc-case")}refresh()})
 }}>{b?"Cancelar reserva":"Reservar"}</button>}
 {s.available&&panel!=="member"&&<Share view="book" id={s.id} title={s.label+" · "+date(s.starts)}/>}{manager&&!isViewer&&s.available&&<button className="danger" onClick={()=>confirm("¿Retirar este horario disponible?")&&action(db.from("office_hours").delete().eq("id",s.id).eq("available",true),showToast,refresh)}>Retirar horario</button>}
 </div></div>})}</section>
}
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
 const scores=rows.filter(r=>r.rating);
 return <section><h2>{team?"Certificados y encuestas":"Mis eventos y certificados"}</h2>
 {team&&<p>{scores.length?"Valoración media · "+(scores.reduce((n,x)=>n+x.rating,0)/scores.length).toFixed(1)+" / 5 ("+scores.length+")":"Sin valoraciones todavía."} Los certificados requieren un ingreso verificado.</p>}
 {rows.length>4&&<input value={term} placeholder="Buscar participante o evento" onChange={e=>search(e.target.value)}/>}
 {ticket&&<div className="paper"><button className="light" onClick={()=>display(null)}>Cerrar boleto</button><TicketCard ticketData={ticket}/></div>}
 {err||(!rows.length&&<p>No hay inscripciones registradas.</p>)}
 {rows.filter(r=>(r.participant+" "+r.activity).toLowerCase().includes(term.toLowerCase())).map(r=><article className="paper" key={r.reg}><small>{r.held} · {r.attended?"Ingreso validado":"Sin ingreso registrado"}</small><h3>{r.activity}</h3>{r.participant}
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
 return <section className="paper"><h3>Verificación en dos pasos</h3>
 {pending&&<><p>Escanea con tu aplicación de autenticación y guarda el acceso antes de activar.</p><img src={pending.totp.qr_code} alt="Configurar autenticador"/></>}
 {pending||challenge?<form onSubmit={verify}><label>Código de seis dígitos<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" name="code" required/></label><button disabled={busy}>Verificar</button></form>:factors.length?<p>Autenticador activo.</p>:<button disabled={busy} onClick={enroll}>Configurar autenticador</button>}
 </section>
}
function Member(props){
 const reserve=new URLSearchParams(location.search).get("reserve");
 useEffect(()=>{if(props.session&&reserve)location.replace("?view=book&slot="+encodeURIComponent(reserve))},[props.session,reserve]);
 const {session,showToast,Account}=props;
 if(!session)return <section className="reading"><p>Usa el correo con el que te inscribiste para ver tus boletos y certificados.</p><Account/></section>;
 return <MemberArea {...props}/>
}
function MemberArea(props){
 const {session,showToast}=props;
 const [section,set]=useState(({reservas:"Reservas",entradas:"Entradas",guardados:"Guardados"})[new URLSearchParams(location.search).get("tab")]||"Inicio");
 const [pending]=useRows(()=>db.rpc("pending_surveys"));
 const [shared,refreshShared]=useRows(()=>db.from("shared_downloads").select("item,portfolio(title)").eq("member",session.user.id));
 const [diplomas]=useRows(()=>db.from("course_passes").select("id,portfolio(title)").eq("member",session.user.id));
 const [profile,refresh]=useRows(()=>db.from("member_settings").select("*").maybeSingle());
 const [saved,load]=useRows(()=>db.from("saved_content").select("item,lesson,portfolio(title,kind)").eq("lesson",-1));
 const [messages]=useRows(()=>db.rpc("my_messages"),[],20000);
 const [notices,update]=useRows(()=>db.from("member_notices").select("*").order("created_at",{ascending:false}).limit(50),[],15000);
 const [queue,check]=useRows(()=>db.from("event_wait").select("id,event_id,events(title),notified_at,offer_until").eq("member",session.user.id));
 const unread=notices.filter(x=>!x.seen).length;
 return <><small>MI ESPACIO</small><h1>{profile.display_name||"Mi cuenta"}</h1>
 <div className="actions">{["Inicio","Entradas","Reservas","Guardados","Conversaciones","Perfil"].map(k=><button key={k} className={section===k?"":"light"} onClick={()=>set(k)}>{k}{k==="Inicio"&&unread?" ("+unread+")":""}</button>)}</div>
 {section==="Inicio"&&<><h2>Notificaciones</h2>{pending.map((x,i)=><p key={i}><button className="light" onClick={()=>set("Entradas")}>Valorar · {x.title}</button></p>)}{!pending.length&&!notices.length&&<p>No tienes avisos.</p>}{notices.map(n=><div className="paper" key={n.id}><small>{date(n.created_at)}</small><p>{n.body}</p>{!n.seen&&<button className="light" onClick={()=>action(db.from("member_notices").update({seen:true}).eq("id",n.id),showToast,update)}>Marcar como leído</button>}</div>)}
 <a href="?view=book">Reservar una reunión →</a><h3>Lista de espera</h3>{!queue.length&&<a href="?view=events">Ver próximos eventos →</a>}{queue.map(q=><p key={q.id}>{q.events?.title} {q.offer_until&&<a href={"?event="+q.event_id}>Inscribirme · prioridad hasta {date(q.offer_until)}</a>} <button className="light" onClick={()=>action(db.from("event_wait").delete().eq("id",q.id),showToast,check)}>Salir de la lista</button></p>)}</>}
 {section==="Entradas"&&<>{diplomas.map(x=><p key={x.id}><a href={verified(x.id)}>Certificado · {x.portfolio?.title||"Curso"}</a></p>)}<Participation {...props}/></>}
 {section==="Reservas"&&<Slots {...props}/>}
 {section==="Guardados"&&<>{shared.map(x=><p key={x.item}>{x.portfolio?.title||"Archivo"} · <button className="light" onClick={()=>action(db.from("shared_downloads").delete().eq("item",x.item).eq("member",session.user.id),showToast,refreshShared)}>Retirar del seguimiento</button></p>)}{!saved.length&&<p>Guarda artículos, recursos o cursos desde su página.</p>}{saved.filter(s=>s.portfolio).map(s=><a className="paper tile" key={s.item} href={link(({post:"blog",resource:"resources",course:"courses",project:"projects",quote:"reviews"})[s.portfolio.kind])+"&item="+s.item}>{s.portfolio.title} ↗</a>)}</>}
 {section==="Conversaciones"&&<>{!messages.length&&<a href="?view=community">Participar en la comunidad</a>}{messages.map((r,i)=><div key={i} className="paper"><small>{r.approved?"Publicado":"No publicado"}</small><p>{r.message}</p>{r.reply&&<blockquote>{r.reply}</blockquote>}</div>)}</>}
 {section==="Perfil"&&<><form className="paper" key={profile.member} onSubmit={e=>{e.preventDefault();const d=values(e);action(db.from("member_settings").upsert({member:session.user.id,display_name:d.display_name,notices:!!d.notices}),showToast,refresh)}}>
 <h3>{session.user.email}</h3><label>Nombre para mostrar<input name="display_name" maxLength={80} defaultValue={profile.display_name}/></label><label><input type="checkbox" name="notices" defaultChecked={profile.notices!==false}/> Recibir avisos internos de reservas, mensajes, certificados y cupos</label><button>Guardar perfil</button></form><Security showToast={showToast}/></>}
 </>
}
function Settings({brand,showToast}){
 return <><h2>Personalización</h2><form className="paper" key={brand.id} onSubmit={e=>{e.preventDefault();action(db.from("brand_options").update(values(e)).eq("id",1),showToast,()=>location.reload())}}>
 <label>WhatsApp con prefijo internacional, sin +<input name="whatsapp" pattern="[0-9]{8,15}" defaultValue={brand.whatsapp}/></label>
 <label>Instagram sin @<input name="instagram" required pattern="[A-Za-z0-9._]+" defaultValue={brand.instagram}/></label>
 <label>Correo público de contacto<input type="email" name="contact" defaultValue={brand.contact}/></label>
 <label>Nombre del emisor en los certificados<input name="issuer" required minLength={2} maxLength={70} defaultValue={brand.issuer||"Gestiona con Cristian"}/></label>
 <label>Color destacado<input type="color" name="accent" defaultValue={brand.accent}/></label>
 <label>Texto adicional de privacidad<textarea name="privacy" defaultValue={brand.privacy} rows={7}/></label><button>Guardar ajustes</button></form>
 <a href="?view=profile">Editar presentación de portada →</a></>
}
function Contacts({showToast}){
 const [details]=useRows(()=>db.rpc("contact_details"));
 const [people,,err]=useRows(()=>db.rpc("contact_list"));
 const [notes,reload]=useRows(()=>db.from("contact_followup").select("*"));
 const [term,search]=useState("");
 const directory=people.map(p=>({...p,...details.find(x=>x.address===p.email),...notes.find(x=>x.email===p.email)})).filter(p=>([p.email,p.tags,p.organization,p.stage||"Nuevo"].join(" ")).toLowerCase().includes(term.toLowerCase())).sort((a,b)=>(a.followup||"9999").localeCompare(b.followup||"9999"));
 return <><h1>Contactos</h1><p>Inscripciones y reservas por correo. Solo administración general. Las respuestas de Punto de partida se mantienen fuera del directorio.</p>
 <label>Buscar correo, organización, estado o etiqueta<input type="search" value={term} onChange={e=>search(e.target.value)}/></label>
 {err||(!directory.length&&<p>Sin resultados.</p>)}
 {directory.map(p=><details className="paper" key={p.email}><summary>{p.email} · {p.stage||"Nuevo"} {p.followup&&" · Seguimiento "+p.followup}</summary>
 {p.latest&&<p>Último registro · {date(p.latest)}<br/>{p.shared} descargas compartidas · {p.diagnostics} diagnósticos vinculados {p.forms&&" · "+p.forms}</p>}<Timeline email={p.email}/><p>{p.registrations} inscripciones · {p.attended} asistencias QR · {p.meetings} reservas · {p.certificates} certificados</p>
 <form onSubmit={e=>{e.preventDefault();const f=values(e);action(db.from("contact_followup").upsert({...f,followup:f.followup||null,email:p.email}),showToast,reload)}}>
 <label>Organización<input name="organization" maxLength={100} defaultValue={p.organization||""}/></label><label>Estado<select name="stage" defaultValue={p.stage||"Nuevo"}>{["Nuevo","Contactado","En acompañamiento","En pausa","Finalizado"].map(x=><option key={x}>{x}</option>)}</select></label><label>Etiquetas<input name="tags" maxLength={200} defaultValue={p.tags||""}/></label>
 <label>Seguimiento<input name="followup" type="date" defaultValue={p.followup||""}/></label>
 <label>Notas privadas · evita datos sensibles<textarea name="notes" maxLength={2000} defaultValue={p.notes||""}/></label><button>Guardar ficha</button></form></details>)}</>
}
function Campaigns({showToast}){
 const [rows,load]=useRows(()=>db.from("mail_drafts").select("*").order("created_at",{ascending:false}));
 const [total]=useRows(async()=>{const r=await db.from("newsletter_subscribers").select("id",{count:"exact",head:true});return {data:[r.count]}});
 const [busy,wait]=useState(false);
 async function send(row){
 if(!confirm("¿Enviar «"+row.subject+"» al siguiente grupo de hasta 100 suscriptores del boletín? Este envío no se puede retirar."))return;
 wait(true);const {data,error}=await db.functions.invoke("member-tools",{body:{action:"campaign",id:row.id}});wait(false);
 if(error)return showToast("No se confirmó el envío. Revisa el proveedor antes de repetir.","error");
 showToast("Envíos aceptados: "+data.accepted);load()
 }
 return <><h2>Campañas</h2><p>{total[0]??"—"} suscripciones · hasta 100 por envío. Se incluye un enlace para darse de baja.</p>
 <form className="paper" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;action(db.from("mail_drafts").insert(values(e)),showToast,()=>{form.reset();load()})}}>
 <label>Asunto<input name="subject" required maxLength={150}/></label><label>Mensaje<textarea name="body" required rows={7} maxLength={12000}/></label><button>Guardar borrador</button></form>
 {rows.map(r=><div className="paper" key={r.id}><small>{r.sent_at?"Enviada · "+date(r.sent_at):"Borrador"}</small><h3>{r.subject}</h3><p style={{whiteSpace:"pre-wrap"}}>{r.body}</p>
 {!r.sent_at&&<div className="actions"><button disabled={busy||!total[0]} onClick={()=>send(r)}>{r.started_at?"Continuar envío":"Enviar hasta 100"}</button><span>{r.accepted||0} aceptados</span><button className="danger" disabled={busy} onClick={()=>confirm("¿Descartar el borrador?")&&action(db.from("mail_drafts").delete().eq("id",r.id),showToast,load)}>Descartar</button></div>}</div>)}</>
}
function Activity({showToast}){
 const [log]=useRows(()=>db.from("staff_log").select("*").order("created_at",{ascending:false}).limit(75));
 const [days]=useRows(()=>db.rpc("content_backup"));
 return <><h2>Copias de contenido</h2><p>Copia diaria de publicaciones, marca y eventos. Se conservan 14 días en la base. Descarga una copia externa. No incluye cuentas, archivos binarios ni inscripciones.</p>
 <div className="actions">{days.map(day=><button key={day} className="light" onClick={async()=>{const {data,error}=await db.rpc("content_backup",{snapshot_date:day});if(error)return showToast(error.message,"error");saveFile(data,"gestiona-"+day+".json")}}><Download size={16}/>{day}</button>)}</div>
 <h2>Actividad administrativa</h2><div className="paper">{!log.length&&"Sin cambios recientes."}{log.map(r=><p key={r.id}><small>{date(r.created_at)} · {r.actor?.slice(0,8)}</small> · {labels[r.entity]||r.entity} · {({INSERT:"Creación",UPDATE:"Modificación",DELETE:"Eliminación",SEND:"Envío"})[r.action]}</p>)}</div></>
}
function Unsubscribe({showToast}){
 const [done,set]=useState(false);return <div className="paper"><h2>Boletín</h2>{done?"Solicitud procesada.":<button onClick={()=>action(db.rpc("stop_newsletter",{code:location.hash.slice(1)}),showToast,()=>set(true))}>Confirmar baja del boletín</button>}</div>
}
function Privacy({brand}){
 return <article className="paper reading"><h1>Privacidad</h1>
 <p>Gestiona con Cristian utiliza tus datos de cuenta para gestionar tu participación, reservas, inscripciones y asistencia. Las publicaciones de comunidad pasan por moderación. El nombre público, el mensaje aprobado y su respuesta se muestran a los visitantes.</p>
 <p>Punto de partida envía las respuestas a Cristian por Resend para preparar tu entrevista. El formulario no almacena respuestas en la base de datos. El buzón y el proveedor de correo pueden conservar el informe.</p><p>El equipo utiliza las inscripciones y reservas para organizar actividades. La administración general puede reunirlas por correo para su seguimiento. Registramos aperturas y solicitudes de descarga de forma agregada. Para contar visitas guardamos el mes en este navegador, sin enviar un identificador personal. Compartir una descarga con Cristian es voluntario y se puede retirar en Mi espacio.</p>
 <p>Quien disponga del enlace de verificación de un certificado podrá consultar el nombre, la actividad y la fecha. El boletín es opcional. Cada campaña incluye un enlace de baja.</p>
 <p>Usamos Supabase para cuentas y datos, Vercel para alojamiento, Cloudflare para protección de formularios y Resend para los envíos de la aplicación. Evita publicar información sensible.</p>
 <p style={{whiteSpace:"pre-wrap"}}>{brand.privacy}</p><p>Para solicitar correcciones o eliminación de datos, usa los canales de contacto al pie de esta página.</p></article>
}
const pages={media:Media,planner:Planner,contacts:Contacts,health:Health,dashboard:Overview,member:Member,book:Slots,slots:Slots,settings:Settings,activity:Activity,awards:Participation,certificate:Certificate,campaigns:Campaigns,unsubscribe:Unsubscribe,privacy:Privacy};
export function Platform(props){
 const Page=pages[props.panel];return <div className="studio platform"><Page {...props} team={props.panel==="awards"}/></div>
}
export const platformAdmin=["media","planner","contacts","health","dashboard","slots","settings","activity","awards","campaigns"];
export const platformPublic=["member","book","certificate","unsubscribe","privacy"];

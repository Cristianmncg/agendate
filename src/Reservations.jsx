import React,{useEffect,useState} from "react";
import {CalendarDays,Clock3,Mail,MessageCircle,ChevronRight,Plus} from "lucide-react";
import {supabase as db} from "./lib/supabaseClient";
import {BookingMeeting} from "./Meeting";
import {Share} from "./Sharing";
import "./reservations.css";

const labels={name:"Nombre y apellidos",phone:"Celular o WhatsApp",country:"País",city:"Ciudad",company:"Empresa o institución",position:"Cargo o profesión",reason:"¿Qué quieres conversar?",goal:"¿Qué esperas conseguir?",extra1:"Pregunta adicional 1",extra2:"Pregunta adicional 2",extra3:"Pregunta adicional 3"};
const types=["Reunión","Asesoría","Entrevista","Colaboración","Reunión institucional"];
const defaults={phone:"required",reason:"required",name:"required"};
const mode=(f,k)=>f[k]||defaults[k]||"optional";
const custom=k=>k.startsWith("extra");
const visible=f=>Object.keys(labels).filter(k=>mode(f,k)!=="hidden"&&(!custom(k)||f[k+"Label"]?.trim()));
const stamp=x=>new Date(x).toLocaleString("es-CO",{weekday:"short",day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
const format=s=>stamp(s.starts)+" · "+s.minutes+" min";
const contactKeys=["name","phone","country","city","company","position"];
function Config({form,set,showToast}){
 const [templates,store]=useState([]);
 const [ready,enable]=useState(false);
 useEffect(()=>{db.from("booking_templates").select("*").then(({data,error})=>{if(!error){store(data);enable(true)}})},[]);
 const kind=form.type||types[0];
 const saved=templates.find(t=>t.kind===kind);
 async function save(){
  const row={kind,settings:{...form,type:kind}};
  const {error}=await db.from("booking_templates").upsert(row);
  if(error)return showToast(error.message,"error");
  store([...templates.filter(t=>t.kind!==kind),row]);showToast("Plantilla guardada para "+kind+".");
 }
 const patch=(k,v)=>set({...form,[k]:v});
 return <div className="rsConfig">
 <label>Tipo de cita<select value={form.type||types[0]} onChange={e=>set(templates.find(t=>t.kind===e.target.value)?.settings||{type:e.target.value})}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
 {saved&&<button type="button" className="light" onClick={()=>set(saved.settings)}>Aplicar plantilla de {kind}</button>}
 <details><summary>Personalizar formulario · {visible(form).length} preguntas</summary>
 <p>Nombre, correo de la cuenta y autorización siempre se solicitan. Deja vacías las preguntas adicionales que no uses.</p>
 {Object.keys(labels).slice(1).map(k=><div className="rsPair" key={k}>
 {custom(k)?<input aria-label={labels[k]} maxLength={100} placeholder={labels[k]} value={form[k+"Label"]||""} onChange={e=>patch(k+"Label",e.target.value)}/>:<span>{labels[k]}</span>}
 <select aria-label={"Visibilidad de "+labels[k]} value={mode(form,k)} onChange={e=>patch(k,e.target.value)}><option value="required">Obligatorio</option><option value="optional">Opcional</option><option value="hidden">Oculto</option></select></div>)}
 <p>Vista previa · {visible(form).map(k=>(form[k+"Label"]||labels[k])+(mode(form,k)==="required"?" *":"")).join(" / ")}</p>{ready&&<><button type="button" className="light" onClick={save}>Guardar plantilla de {kind}</button><p>Se reutiliza al seleccionar este tipo. Los horarios ya publicados conservan sus preguntas.</p></>}</details></div>
}
function OpenSlot({slots,refresh,showToast,done}){
 const [form,set]=useState({}),[busy,wait]=useState(false);
 useEffect(()=>{db.from("booking_templates").select("settings").eq("kind",types[0]).maybeSingle().then(({data})=>{if(data)set(old=>Object.keys(old).length?old:data.settings)})},[]);
 async function submit(e){
  e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));
  const {weeks,...slot}=values;
  if(!(Date.parse(slot.starts)>Date.now()))return showToast("Elige una fecha futura.","error");
  wait(true);
  const batch=Array.from({length:+weeks},(_,i)=>{const t=new Date(slot.starts);t.setDate(t.getDate()+7*i);return {...slot,label:slot.label.trim(),intake_form:form,starts:t.toISOString()}});
  const {error}=await db.from("office_hours").insert(batch);
  wait(false);if(error)return showToast(error.message,"error");
  refresh();showToast("Horario publicado en la agenda.");done();
 }
 return <form className="paper" onSubmit={submit}><h2>Abrir disponibilidad</h2><p>Publica una hora por cita. Después puedes compartir el enlace de cada horario.</p>
 <div className="rsPair"><label>Asunto público<input name="label" maxLength={100} placeholder="Ej. Primera conversación" required/></label><label>Inicio · hora local<input name="starts" type="datetime-local" required/></label>
 <label>Duración en minutos<input name="minutes" type="number" min="10" max="240" required defaultValue="30"/></label>
 <label>Descanso posterior en minutos<input type="number" name="buffer" min="0" max="120" required defaultValue="0"/></label>
 <label>Semanas consecutivas<input name="weeks" type="number" min="1" max="12" required defaultValue="1"/></label>
 {slots.length>0&&<label>Copiar preguntas de otro horario<select defaultValue="" onChange={e=>set(slots.find(s=>s.id===e.target.value)?.intake_form||{})}><option value="">Formulario inicial</option>{slots.map(s=><option key={s.id} value={s.id}>{s.label} · {stamp(s.starts)}</option>)}</select></label>}</div>
 <Config form={form} set={set} showToast={showToast}/><button disabled={busy}>Publicar horarios</button></form>
}
function EditForm({s,refresh,showToast}){
 const [form,set]=useState(s.intake_form||{});
 return <details><summary>Editar preguntas de este horario</summary><Config form={form} set={set} showToast={showToast}/>
 <button onClick={async()=>{const {data,error}=await db.from("office_hours").update({intake_form:form}).eq("id",s.id).eq("available",true).select("id");if(error||!data?.length)return showToast(error?.message||"Este horario ya no está libre.","error");refresh();showToast("Preguntas actualizadas.")}}>Guardar preguntas</button></details>
}
export function Contact({b}){
 const d=b.intake||{};
 return <div className="rsContact"><strong>{d.name||"Contacto"}</strong><div className="actions"><a href={"mailto:"+encodeURIComponent(b.email)}><Mail size={16}/> {b.email}</a>
 {d.phone&&<a href={"https://wa.me/"+d.phone.slice(1)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> WhatsApp · {d.phone}</a>}</div>
 <p>{[d.position,d.company,d.city,d.country].filter(Boolean).join(" · ")}</p></div>
}
function Responses({d}){
 return <dl className="rsDetails">{Object.keys(labels).filter(k=>d[k]).map(k=><div key={k}><dt>{d[k+"Label"]||labels[k]}</dt><dd>{d[k]}</dd></div>)}</dl>
}
async function transact(body){
 const {data,error}=await db.functions.invoke("member-tools",{body});
 if(error){const detail=await error.context?.json?.().catch(()=>null);throw Error(detail?.error||"No se pudo verificar la operación. Revisa Mis reservas antes de volver a intentarlo.")}
 return data;
}
function Intake({s,session,refresh,showToast,previous}){
 const f=s.intake_form||{};
 const [d,set]=useState(()=>Object.fromEntries(contactKeys.map(k=>[k,previous?.[k]||""])));
 const [review,next]=useState(false),[busy,wait]=useState(false),[error,fail]=useState("");
 const code=sessionStorage.getItem("gc-case");
 const [link,associate]=useState(!!code);
 const [consent,accept]=useState(false);
 async function submit(e){
  e.preventDefault();if(busy)return;
  fail("");
  if(!review){
   if(visible(f).some(k=>mode(f,k)==="required"&&!d[k]?.trim()))return fail("Completa los campos marcados con *.");
   set(Object.fromEntries(visible(f).map(k=>[k,(d[k]||"").trim()])));
   next(true);return;
  }
  wait(true);
  try{
   const data=await transact({action:"reserve",id:s.id,answers:d,consent,form_version:f,diagnostic:link?code:null});
   if(code)sessionStorage.removeItem("gc-case");
   showToast(data.sent?"Reserva registrada. Enviamos el comprobante a tu correo.":"Reserva registrada. El correo no pudo enviarse. Consulta Mis reservas.",data.sent?"success":"error");
   refresh();
  }catch(e){fail(e.message)}finally{wait(false)}
 }
 return <form onSubmit={submit}><small>{review?"03 / 03 · Revisa tu reserva":"02 / 03 · Cuéntame sobre ti"}</small>
 <h3>{f.type||"Reunión"} · {format(s)}</h3><p>Correo de la cuenta · {session.user.email}</p>
 {review?<><Responses d={{...Object.fromEntries(Object.entries(f).filter(([k])=>k.endsWith("Label"))),...d}}/>{link&&<p>Punto de partida · {code}</p>}
 <p>Al reservar se aparta este horario. Recibirás un comprobante y, cuando se confirme la cita, la hora definitiva y el enlace si corresponde.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>accept(e.target.checked)} required/> Autorizo el tratamiento de mis datos para coordinar esta cita, contactarme por correo o WhatsApp y hacer seguimiento. <a href="/?view=privacy" target="_blank" rel="noreferrer">Leer privacidad</a></label></>:<>
 <p>* Obligatorio. Evita incluir información sensible.</p><div className="rsPair">{visible(f).map(k=>{
 const props={value:d[k]||"",onChange:e=>set({...d,[k]:e.target.value}),required:mode(f,k)==="required"};
 return <label key={k}>{f[k+"Label"]||labels[k]}{props.required?" *":""}
 {contactKeys.includes(k)?k==="phone"?<><input {...props} autoComplete="tel" type="tel" maxLength={16} pattern="[+][1-9][0-9]{7,14}" placeholder="+573001234567"/><small>Incluye + e indicativo del país, sin espacios.</small></>:<input {...props} maxLength={120} autoComplete={({name:"name",country:"country-name",city:"address-level2",company:"organization",position:"organization-title"})[k]}/>:<textarea rows={3} {...props} maxLength={800}/>}</label>
 })}</div>{code&&<label><input type="checkbox" checked={link} onChange={e=>associate(e.target.checked)}/> Vincular mi diagnóstico · {code}</label>}</>}
 {error&&<p role="alert">{error}</p>}<div className="actions">{review&&<button className="light" type="button" disabled={busy} onClick={()=>next(false)}>Editar datos</button>}
 <button type="submit" disabled={busy}>{busy?"Reservando…":review?"Confirmar reserva":"Revisar datos →"}</button></div></form>
}
function Notebook(props){
 const [opened,open]=useState(false);
 return <details onToggle={e=>{if(e.currentTarget.open)open(true)}}><summary>Notas privadas y compromisos</summary>{opened&&<NotesForm {...props}/>}</details>
}
function NotesForm({b,isViewer,showToast}){
 const [record,load]=useState(null),[error,fail]=useState("");
 useEffect(()=>{db.from("booking_notes").select("*").eq("booking",b.id).maybeSingle().then(({data,error})=>error?fail(error.message):load(data||{}))},[b.id]);
 if(!record)return <p>{error||"Cargando notas…"}</p>;
 return <form onSubmit={async e=>{
  e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));
  const {error}=await db.from("booking_notes").upsert({...values,booking:b.id});
  showToast(error?error.message:"Seguimiento guardado.",error?"error":"success")
 }}><small>Solo para el equipo de Agenda y administración</small>
 <label>Notas privadas<textarea readOnly={isViewer} name="notes" defaultValue={record.notes} maxLength={3000}/></label>
 <label>Compromisos y responsables<textarea readOnly={isViewer} name="commitments" defaultValue={record.commitments} maxLength={2000}/></label>
 {!isViewer&&<button>Guardar seguimiento</button>}</form>
}
export function History({items,isViewer,showToast}){
 return <details><summary>Historial de reuniones · {items.length}</summary>
 {items.map(x=><details className="paper" key={x.id}><summary>{stamp(x.office_hours.starts)} · {x.office_hours.label}</summary>
 <Responses d={x.intake||{}}/><Notebook b={x} isViewer={isViewer} showToast={showToast}/></details>)}</details>
}
function BookingCard({b,s,manager,isViewer,session,refresh,showToast,answers,bookings,slots,calendar,action}){
 const [cancel,setCancel]=useState(false),[busy,wait]=useState(false);
 const alternatives=slots.filter(t=>t.available&&t.label===s.label&&t.minutes===s.minutes&&JSON.stringify(t.intake_form)===JSON.stringify(s.intake_form));
 const history=bookings.filter(x=>x.email===b.email&&x.id!==b.id&&x.office_hours);
 async function move(e){
  e.preventDefault();wait(true);
  try{
   const result=await transact({action:"move",id:s.id,destination:e.currentTarget.elements.newSlot.value});
   refresh();showToast(result.sent?"Horario actualizado. Te enviamos el comprobante.":"Horario actualizado. No se pudo enviar el correo.",result.sent?"success":"error");
   if(new URLSearchParams(location.search).has("slot"))location.href="/?view=member&tab=reservas";
  }catch(e){showToast(e.message,"error")}finally{wait(false)}
 }
 return <div className="rsCard">
 {manager&&<Contact b={b}/>}
 {b.diagnostic_ref&&<p>Punto de partida · {b.diagnostic_ref}</p>}
 <div className="rsNext"><strong>{b.confirmed_at?"Horario definitivo":manager?"Siguiente paso · confirmar la cita":"Horario reservado · pendiente de confirmación final"}</strong>
 {manager&&!isViewer&&<p>{b.confirmed_at?"Si cambias la hora o el enlace, se avisará al participante.":"Usa la hora reservada o elige otra. Añade el enlace si la reunión es virtual y confirma para enviar el correo."}</p>}
 <BookingMeeting key={b.id+s.starts+b.confirmed_at} {...{b,s,refresh,showToast}} edit={manager&&!isViewer}/>
 <p>Asistencia · {answers.find(x=>x.booking===b.id)?.status||"Pendiente"}</p>
 <a href={calendar(s)} target="_blank" rel="noreferrer">Añadir a Google Calendar ↗</a></div>
 {b.intake&&<details open={manager}><summary>Datos y objetivos · {b.intake.type}</summary><Responses d={b.intake}/><small>Autorización registrada · {stamp(b.consent_at)}</small></details>}
 {manager&&<><Notebook {...{b,isViewer,showToast}}/>
 <History items={history} {...{isViewer,showToast}}/></>}
 {!manager&&session?.user.id===b.member&&<details><summary>Cambiar horario</summary>
 {alternatives.length?<form onSubmit={move}><label>Nuevo horario<select required name="newSlot" defaultValue=""><option value="">Seleccionar…</option>{alternatives.map(t=><option key={t.id} value={t.id}>{stamp(t.starts)}</option>)}</select></label><p>El horario anterior quedará libre. El enlace y la confirmación se renovarán.</p><button disabled={busy}>Confirmar cambio</button></form>:<p>No hay otros horarios libres para este tipo de cita.</p>}</details>}
 {(!manager||!isViewer)&&(cancel?<form onSubmit={e=>{e.preventDefault();action(db.rpc("cancel_booking_with_reason",{target:s.id,reason:e.currentTarget.elements.reason.value}),showToast,refresh,"Reserva cancelada.")}}>
 <label>Motivo opcional, sin datos personales<input name="reason" maxLength={240}/></label><p>Se liberará este horario y se eliminarán las respuestas y notas asociadas a la reserva.</p>
 <div className="actions"><button type="button" className="light" onClick={()=>setCancel(false)}>Conservar reserva</button><button className="danger">Confirmar cancelación</button></div>
 </form>:<button className="light" onClick={()=>setCancel(true)}>Cancelar reserva</button>)}
 </div>
}
export function Reservations({embedded=false,panel,session,isViewer,showToast,useRows,AgendaTools,calendar,action}){
 const manager=panel==="slots",member=panel==="member";
 const qs=new URLSearchParams(location.search),exact=panel==="book"&&qs.get("slot");
 const [selected,select]=useState(manager?qs.get("focus"):exact);
 const [tab,open]=useState(manager&&!isViewer&&qs.has("new")?"new":manager&&qs.get("status")==="pending"?"todo":"all"),[term,search]=useState("");
 const [slots,load,err,loading]=useRows(()=>db.from("office_hours").select("*").gte("starts",new Date().toISOString()).order("starts"),[],15000);
 const [bookings,reload,problem,waiting]=useRows(()=>{
  if(!session)return Promise.resolve({data:[]});
  let q=db.from("appointments").select("*,office_hours(label,starts)").order("created_at",{ascending:false});
  return manager?q:q.eq("member",session.user.id)
 },[session?.user.id,manager],15000);
 const [answers,check]=useRows(()=>session?db.rpc("active_bookings"):Promise.resolve({data:[]}),[session?.user.id],30000);
 const [past,historyRefresh]=useRows(()=>member?db.rpc("booking_history"):Promise.resolve({data:[]}),[member]);
 const refresh=()=>{load();reload();check();historyRefresh()};
 const map=new Map(bookings.map(b=>[b.slot,b]));
 const state=s=>s.available?"free":map.get(s.id)?.confirmed_at?"done":"todo";
 const filters=[["all","Agenda"],["todo","Por confirmar"],["done","Confirmadas"],["free","Horarios libres"]];
 const change=t=>{open(t);select(null);search("")};
 const rows=slots.filter(s=>{
  const b=map.get(s.id);
  if(!manager)return (!exact||s.id===exact)&&(b||!member&&s.available);
  return (tab==="all"||state(s)===tab)&&[s.label,b?.intake?.name,b?.email,b?.intake?.phone,b?.intake?.company].join(" ").toLowerCase().includes(term.trim().toLowerCase())
 });
 const previous=bookings.find(b=>b.intake)?.intake;
 const list=!manager||filters.some(([id])=>id===tab);
 return <section className="rs">
 {manager?<><div className="rsTop"><div><small>GESTIÓN / AGENDA</small><h1>Reservas</h1></div>
 {!isViewer&&<button onClick={()=>change("new")}><Plus size={18}/> Abrir horario</button>}</div>
 <div className="rsTabs">{filters.map(([id,title])=><button key={id} aria-pressed={tab===id} onClick={()=>change(id)}><b>{slots.filter(s=>id==="all"||state(s)===id).length}</b>{title}</button>)}</div>
 <div className="actions"><button className={tab==="cal"?"":"light"} onClick={()=>change("cal")}><CalendarDays size={16}/> Calendario y jornada</button>
 <button className={tab==="past"?"":"light"} onClick={()=>change("past")}>Historial</button>
 <button className="light" onClick={refresh}>Actualizar</button></div>
 {list&&<><p>{isViewer?"Vista de consulta. Abre una cita para ver sus detalles.":"Abre un horario y comparte su enlace. Cuando alguien reserve, encontrarás su ficha en Por confirmar."}</p><input type="search" aria-label="Buscar reservas" placeholder="Nombre, asunto, empresa, teléfono o correo" value={term} onChange={e=>search(e.target.value)}/></>}</>:member?<><h2>Mis reservas</h2><details><summary>Historial · {past.length}</summary>{past.map((r,i)=><p key={i}>{r.label} · {stamp(r.starts)} · {r.cancelled?"Cancelada o cambiada":"Fecha pasada"}</p>)}</details><a href="/agenda">Reservar otra cita →</a></>:<>{!selected&&<small>01 / 03 · Elige un horario</small>}{exact&&<p><a href="/agenda">← Todos los horarios</a></p>}</>}
 <p>Hora local · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
 {manager&&tab==="cal"&&<AgendaTools {...{slots,isViewer,showToast}} choose={s=>{change("all");select(s.id)}}/>}
 {manager&&tab==="past"&&<History items={bookings.filter(b=>Date.parse(b.office_hours?.starts)<=Date.now())} {...{isViewer,showToast}}/>}
 {manager&&!isViewer&&tab==="new"&&<OpenSlot {...{slots,refresh,showToast}} done={()=>change("free")}/>}
 {list&&(err||problem?<p role="alert">{err||problem}</p>:loading||waiting?<p>Cargando agenda…</p>:!rows.length?<div className="paper"><h3>{manager?term?"Sin coincidencias":tab==="todo"?"No hay citas pendientes":"No hay horarios en esta vista":exact?"Este horario ya no está disponible":member?"No tienes próximas reservas":"Sin horarios disponibles"}</h3>
 {manager? <p>{tab==="all"?"Abre un horario para empezar a recibir reservas.":"Prueba otra vista de la agenda."}</p>:embedded?<p>Guarda tu referencia y vuelve a consultar <a href="/agenda">la agenda</a> más adelante.</p>:<a href="/punto-de-partida">Preparar entrevista →</a>}</div>:
 rows.map(s=>{
 const b=map.get(s.id),active=selected===s.id;
 return <article className="rsRow" data-state={state(s)} key={s.id} ref={node=>{if(node&&active&&node.dataset.scrolled!=="yes"){node.dataset.scrolled="yes";node.scrollIntoView({block:"nearest"})}else if(node&&!active)delete node.dataset.scrolled}}>
 <button className="rsHead" aria-expanded={active} onClick={()=>select(active?null:s.id)}>
 <span><Clock3 size={16}/> {format(s)}</span><strong>{manager&&b?(b.intake?.name||b.email)+" · ":""}{s.label}</strong>
 <span>{s.available?manager?"Libre":"Reservar":b?.confirmed_at?"Confirmada":manager?"Por confirmar":"Reservada"} <ChevronRight size={18}/></span></button>
 {active&&(b?<BookingCard key={b.id} {...{b,s,manager,isViewer,session,refresh,showToast,answers,bookings,slots,calendar,action}}/>:s.available?<div className="rsCard">
 {manager?<><h3>Comparte este horario</h3><p>El enlace abre directamente el formulario de esta cita.</p></>:session?<Intake key={JSON.stringify(s.intake_form)} {...{s,session,refresh,showToast,previous}}/>:<><p>Accede con tu correo para completar la reserva.</p><a className="pill" href={"/?view=member&reserve="+s.id}>Continuar con mi correo →</a></>}
 <Share view="book" id={s.id} title={s.label+" · "+stamp(s.starts)}/>
 {manager&&!isViewer&&<><EditForm {...{s,refresh,showToast}}/><button className="danger" onClick={()=>confirm("¿Retirar este horario libre?")&&action(db.from("office_hours").delete().eq("id",s.id).eq("available",true),showToast,refresh)}>Retirar horario</button></>}
 </div>:<p>Actualizando reserva…</p>)}</article>
 }))}
 </section>
}

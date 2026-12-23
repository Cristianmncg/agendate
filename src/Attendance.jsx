import {useEffect,useState} from "react";
import {supabase} from "./lib/supabaseClient";

export function RSVP(){
 const [ticket,suggestion]=location.hash.slice(1).split("/");
 const [info,set]=useState(null),[busy,wait]=useState(false),[error,fail]=useState(""),[saved,done]=useState(false);
 async function answer(choice){
  wait(true);fail("");
  const {data,error}=await supabase.rpc("reply_attendance",{ticket,choice});
  if(error)fail("No se pudo confirmar. Comprueba tu conexión y usa el último enlace recibido antes de la hora de inicio.");
  else {set(data);done(choice!==null)}
  wait(false);
 }
 useEffect(()=>{if(ticket)answer(null);else fail("Falta el enlace de la invitación.")},[]);
 return <main className="studio" style={{maxWidth:600,margin:"10vh auto",padding:20,fontFamily:"Inter,sans-serif"}}>
 <section className="paper"><small>GESTIONA CON CRISTIAN</small>
 {info?<><h2>{info.title}</h2><p>{new Date(info.start).toLocaleString("es-CO",{dateStyle:"long",timeStyle:"short"})} · tu hora local</p>
 <h3 role="status">{info.answer===null?"¿Podrás asistir?":info.answer?"Confirmaste que asistirás":"Indicaste que no asistirás"}</h3>
 <p>{saved?"Respuesta guardada. Puedes cambiarla antes del inicio.":"Selecciona una opción para guardar tu respuesta."}</p>
 <div className="actions">{[true,false].map(yes=><button key={String(yes)} disabled={busy} className={(info.answer??(suggestion!=="no"))===yes?"":"light"} onClick={()=>answer(yes)}>{yes?"Asistiré":"No asistiré"}</button>)}</div>
 <a href="?view=member&tab=reservas">Gestionar o reprogramar mis reservas →</a><p>Tu respuesta no cancela tu reserva ni sustituye el ingreso por QR.</p></>:busy&&<p>Consultando invitación…</p>}
 {error&&<p role="alert">{error}</p>}<a href="/">Volver a Gestiona con Cristian</a></section></main>
}

export function ReminderPanel({item,kind,isViewer,showToast}){
 const [rows,set]=useState([]),[hours,change]=useState(item.reminder_hours??3),[busy,wait]=useState(false),[error,fail]=useState(false);
 useEffect(()=>{
  let active=true;
  async function load(){
   const {data,error}=await supabase.rpc("attendance_summary",{kind,source_id:item.id});
   if(active){fail(!!error);if(data)set(data)}
  }
  load();const timer=setInterval(load,15000);
  return ()=>{active=false;clearInterval(timer)}
 },[item.id,kind]);
 async function save(value){
  wait(true);
  const {error}=await supabase.from(kind).update({reminder_hours:value}).eq("id",item.id).select("id").single();
  if(error)showToast("No se pudo guardar el aviso.","error");else{change(value);showToast("Horario de recordatorio guardado.")}
  wait(false)
 }
 const count=value=>rows.filter(r=>r.answer===value&&r.sent_at).length;
 return <section className="studio"><div className="paper">
 <h3>Recordatorio y asistencia</h3>
 <label>Enviar correo a {kind==="events"?"personas inscritas":"invitados y participantes al fijar una reunión"}
 <select disabled={busy||isViewer} value={hours} onChange={e=>save(Number(e.target.value))}>
 {[0,1,2,3,4,6,8,12,24].map(h=><option key={h} value={h}>{h===0?"Desactivado":h===1?"1 hora antes":h+" horas antes"}</option>)}</select></label>
 <p>Un aviso por persona y horario. La respuesta es independiente del ingreso por QR.</p>
 {error?<p>No se pudieron cargar las respuestas.</p>:<><b>Asistirán {count(true)} · No asistirán {count(false)} · Sin respuesta {count(null)}</b>
 {rows.length>0&&<details><summary>Ver respuestas y envíos ({rows.length})</summary>{rows.map(r=><p key={r.email}>{r.email} · {!r.sent_at?r.attempts>=5?"Error de envío":"Procesando":r.answer===null?"Sin respuesta":r.answer?"Asistirá":"No asistirá"}</p>)}</details>}</>}
 </div></section>
}

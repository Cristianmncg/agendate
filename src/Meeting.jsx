import React,{useState,useEffect} from "react";
import {supabase as db} from "./lib/supabaseClient";

export const wall=(date,offset)=>new Date(new Date(date).getTime()+offset*3600000).toISOString().slice(0,16);
export function instant(value,offset){
 const ms=Date.parse(value+"Z")-offset*3600000;
 return Number.isFinite(ms)?new Date(ms).toISOString():null;
}
export const pretty=(date,offset)=>new Date(wall(date,offset)+"Z").toLocaleString("es-CO",{timeZone:"UTC",dateStyle:"full",timeStyle:"short"});
export function Countdown({start,end}){
 const [now,set]=useState(Date.now);
 useEffect(()=>{const timer=setInterval(()=>set(Date.now()),1000);return ()=>clearInterval(timer)},[]);
 const sec=Math.ceil((Date.parse(start)-now)/1000);
 const parts=[Math.floor(sec/3600)%24,Math.floor(sec/60)%60,sec%60];
 return <div className="meetingClock" role="timer">{sec>0?"Faltan "+(sec>=86400?Math.floor(sec/86400)+" d ":"")+parts.map(x=>String(x).padStart(2,"0")).join(":"):now<Date.parse(end)?"Reunión en curso":"Reunión finalizada"}</div>
}
export function useRoom(field,id,start,version){
 const [plan,set]=useState(null);
 useEffect(()=>{
 let active=true;
 if(id&&start)db.from("meeting_plans").select("topic,booking,room,starts").eq(field,id).maybeSingle().then(({data,error})=>{if(active)set({data,error,id,start})});
 return ()=>{active=false};
 },[field,id,start,version]);
 if(!id||!start)return "";
 if(plan?.id!==id||plan?.start!==start)return null;
 if(plan.error)return undefined;
 return Date.parse(plan.data?.starts)===Date.parse(start)?plan.data.room||"":"";
}
export function Room({value}){
 return value?<a href={value} target="_blank" rel="noopener noreferrer">Entrar a la reunión ↗</a>:null;
}
export function MeetingFields({time,change,room,setRoom,offset,zone}){
 const date=instant(time,offset);
 return <div className="meetingFields">
 <label>Fecha y hora · {zone} (UTC{offset>=0?"+":""}{offset})<input type="datetime-local" value={time} onChange={e=>change(e.target.value)}/></label>
 {date&&<strong>{pretty(date,offset)}</strong>}
 {!(Date.parse(date)>Date.now())&&<span role="alert">Elige una fecha y hora futuras.</span>}
 <label>Enlace privado de la reunión (opcional)<input type="url" placeholder="https://meet.google.com/…" value={room} onChange={e=>setRoom(e.target.value)}/></label>
 {room&&!/^https:\/\/\S+$/i.test(room.trim())&&<span role="alert">El enlace debe comenzar por https://</span>}
 </div>
}
export function BookingMeeting({b,s,edit,refresh,showToast}){
 const [busy,set]=useState(false),[open,toggle]=useState(false);
 const [room,update]=useState(""),[time,change]=useState(wall(s.starts,-5));

 const saved=useRoom("booking",b.id,s.starts);
 const [last,setLast]=useState(null);
 const url=last?.date===s.starts?last.room:saved;
 const starts=instant(time,-5);
 async function save(){
 set(true);
 try{
 const {data,error}=await db.functions.invoke("close-topic-email",{body:{booking:b.id,expected:s.starts,starts,room}});
 if(error){const detail=await error.context?.json?.().catch(()=>null);throw new Error(detail?.error||error.message)}
 setLast({date:s.starts,room});toggle(false);refresh();
 showToast(data.sent?"Reserva confirmada. Correo aceptado.":"Reserva guardada. No se pudo enviar el correo.",data.sent?"success":"error");
 }catch(e){showToast(e.message,"error")}finally{set(false)}
 }
 return <div><Countdown start={s.starts} end={new Date(Date.parse(s.starts)+s.minutes*60000).toISOString()}/><Room value={url}/>
 {edit&&(open?<div><MeetingFields {...{time,change,room,offset:-5,zone:"Colombia"}} setRoom={update}/>
 <p>Se actualizará la reserva y se avisará a {b.email}.</p>
 <button disabled={busy||!(Date.parse(starts)>Date.now())} onClick={save}>{busy?"Guardando…":"Confirmar y notificar"}</button> <button className="light" disabled={busy} onClick={()=>toggle(false)}>Volver</button></div>:<button disabled={url==null} onClick={()=>{update(url);change(wall(s.starts,-5));toggle(true)}}>{url===undefined?"No se pudo cargar el enlace":b.confirmed_at?"Editar hora o enlace":"Revisar y confirmar cita"}</button>)}</div>
}

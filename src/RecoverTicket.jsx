import React,{useState,useEffect} from "react";
import {supabase} from "./lib/supabaseClient";

function Recovered({ticket,TicketCard}){
 const [qr,show]=useState("");
 useEffect(()=>{
  let active=true;
  import("qrcode").then(({default:QR})=>QR.toDataURL(ticket.token,{margin:1,width:320})).then(url=>{if(active)show(url)}).catch(()=>show("error"));
  return ()=>{active=false};
 },[ticket.token]);
 if(!qr||qr==="error")return <p role="status">{qr?"No se pudo preparar el QR. Vuelve a abrir el boleto.":"Preparando boleto…"}</p>;
 return <TicketCard ticketData={{...ticket,qrDataUrl:qr}}/>;
}
export default function RecoverTicket({TurnstileWidget,TicketCard}){
 const [email,address]=useState(""),[id,session]=useState(""),[pin,code]=useState(""),[captcha,proof]=useState(""),[reset,refresh]=useState(0);
 const [tickets,list]=useState(null),[busy,wait]=useState(false),[error,notify]=useState(""),[retry,time]=useState(0);
 useEffect(()=>{
  if(!retry)return;
  const t=setTimeout(()=>time(retry-1),1000);return ()=>clearTimeout(t);
 },[retry]);
 function clear(){list(null);address("");session("");code("");proof("");notify("");time(0)}
 useEffect(()=>{
  if(!tickets)return;
  const t=setTimeout(clear,600000);
  window.addEventListener("pagehide",clear);
  return ()=>{clearTimeout(t);window.removeEventListener("pagehide",clear)};
 },[tickets]);
 async function submit(e){
  e.preventDefault();if(busy)return;
  wait(true);notify("");
  try{
   const key=id||crypto.randomUUID();
   const {data,error}=await supabase.functions.invoke("recover-ticket",{body:{action:id?"confirm":"request",email,id:key,token:captcha,code:pin}});
   if(error||!data?.ok){notify(data?.error||"No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.");return}
   if(id){list(data.tickets);code("")}else{session(key);time(60)}
  }catch{notify("No se pudo completar la solicitud. Inténtalo de nuevo.")}
  finally{wait(false);proof("");refresh(n=>n+1)}
 }
 return <section className="chapterRest gcRecover">
 {tickets?<><h2>{tickets.length?"Tus boletos":"No encontramos boletos con este correo"}</h2>
 <p>{tickets.length?"Abre cada boleto para ver el QR o descargar el PDF. Esta consulta se cerrará en 10 minutos.":"Comprueba si te inscribiste con otra dirección."}</p>
 <button onClick={clear}>Cerrar consulta</button>
 {tickets.map(t=><details key={t.registration.code}><summary>{t.event.title} · {t.event.event_date}</summary><Recovered ticket={t} TicketCard={TicketCard}/></details>)}</>:
 <form onSubmit={submit}>
 {id?<><h2>Revisa tu correo</h2><p role="status">Enviamos un código a {email}. Úsalo aquí en los próximos 10 minutos.</p>
 <label>Código de seis dígitos<input required autoFocus type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={e=>code(e.target.value.replace(/\D/g,""))}/></label></>:
 <><h2>Accede sin crear una cuenta</h2>
 <p>Te enviaremos un código de un solo uso para consultar tus entradas. <a href="/?view=privacy" target="_blank" rel="noreferrer">Privacidad</a></p>
 <label>Correo de inscripción<input required type="email" autoComplete="email" maxLength={254} disabled={busy} value={email} onChange={e=>address(e.target.value)}/></label>
 <TurnstileWidget purpose="recover_ticket" onToken={proof} resetSignal={reset}/></>}
 {error&&<p role="alert">{error}</p>}
 <button type="submit" disabled={busy||(id?pin.length!==6:!captcha||!!retry)}>{busy?"Procesando…":id?"Ver mis boletos":retry?"Solicitar otro en "+retry+" s":"Recibir código"}</button>
 {id&&<button type="button" disabled={busy} onClick={()=>{session("");code("");notify("")}}>Cambiar correo o solicitar otro código</button>}
 </form>}
 </section>
}

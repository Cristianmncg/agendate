import {createPortal} from "react-dom";
import React,{useEffect,useState} from "react";
import {Bell,CheckCheck,CircleAlert,CircleCheck,Star,X} from "lucide-react";
import "./alerts.css";

export function Toast({toast,close}){
 const [hover,over]=useState(false),[focus,inside]=useState(false);
 const error=toast?.type==="error";
 useEffect(()=>{
  if(!toast||hover||focus)return;
  const timer=setTimeout(()=>close(null),Math.max(error?9000:4800, String(toast.message).length*65));
  return ()=>clearTimeout(timer);
 },[toast,hover,focus,close,error]);
 if(!toast)return null;
 const Icon=error?CircleAlert:CircleCheck;
 const message=<div className="gcToast" data-error={error} onMouseEnter={()=>over(true)} onMouseLeave={()=>over(false)} onFocus={()=>inside(true)} onBlur={()=>inside(false)} onKeyDown={e=>{if(e.key==="Escape")close(null)}}>
 <Icon aria-hidden size={24}/><div role={error?"alert":"status"}><strong>{error?"Revisa este aviso":"Gestiona con Cristian"}</strong>{toast.message}</div>
 <button type="button" aria-label="Cerrar aviso" onClick={()=>close(null)}><X size={18}/></button></div>;
 const sheet=document.querySelector("dialog.gcSide[open]");
 return sheet?createPortal(message,sheet):message;
}

export function Notices({notices,pending,rate,mark,date}){
 const count=notices.filter(n=>!n.seen).length;
 return <section className="gcNotices"><h2>Notificaciones</h2>
 {count>0&&<small>{count} sin leer</small>}
 {pending.map((x,i)=><article key={i}><Star/><div><small>Tu opinión</small><p>{x.title}</p><button className="light" onClick={rate}>Valorar evento →</button></div></article>)}
 {!pending.length&&!notices.length&&<article><CheckCheck/><div><strong>Estás al día</strong><p>Aquí verás novedades sobre tus reservas, mensajes y entradas.</p></div></article>}
 {notices.map(n=><article key={n.id} data-new={!n.seen}>{n.seen?<CheckCheck/>:<Bell/>}<div><small>{n.seen?"Leído":"Nuevo"} · {date(n.created_at)}</small><p>{n.body}</p>{!n.seen&&<button className="light" onClick={()=>mark(n)}>Marcar como leído</button>}</div></article>)}
 </section>
}
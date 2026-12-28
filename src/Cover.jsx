import {analytics} from "./Privacy";
import React,{useEffect} from "react";
import {supabase} from "./lib/supabaseClient";
export default function Cover({profile,photo,brand}){
 useEffect(()=>{
 try{
 if(!analytics())return;
 const month=new Date().toISOString().slice(0,7);
 if(localStorage.getItem("gc-month")!==month){
 localStorage.setItem("gc-month",month);
 supabase.rpc("count_browser").then(({error})=>{if(error)localStorage.removeItem("gc-month")})
 }
 }catch{}
 },[]);
 const instagram=brand.instagram||"gestionaconcristian";
 return <div className="gcCover">
 <div className="lead"><div><div id="liveSpot" aria-live="polite"/><span className="eyebrow">{profile?.category||"Cristian Cortes"}</span>
 <h1>{profile?.title&&profile.title!=="Gestiona con Cristian"?profile.title:<>¿Sientes que haces mucho <em>y avanzas poco?</em></>}</h1>
 <p>{profile?.summary||"Antes de invertir más tiempo o dinero en tu idea o negocio, miremos juntos qué valoran tus clientes y cuánto te cuesta ofrecérselo."}</p>
 <p className="gcTakeaway">En una primera charla gratuita de 30 minutos, te llevas una prioridad clara y una forma de comprobar si vas por buen camino.</p>
 <div className="ctas"><a href="#primera-conversacion">Ver cómo sería la conversación ↓</a></div></div>
 <div className="photo"><span aria-hidden="true" className="gcOrbit"/><img src={photo} alt="Cristian" fetchPriority="high"/><a href={"https://www.instagram.com/"+instagram+"/"} target="_blank" rel="noopener noreferrer">@{instagram} ↗</a></div></div>
 </div>
}

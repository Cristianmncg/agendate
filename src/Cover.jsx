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
 <div className="lead"><div><div id="liveSpot" aria-live="polite"/><span className="eyebrow">{profile?.category||"Cristian Cortés"}</span>
 <h1>{profile?.title&&profile.title!=="Gestiona con Cristian"?profile.title:<>¿Dónde está el valor<br/><em>de tu negocio?</em></>}</h1>
 <p>{profile?.summary||"Te ayudo a entender qué valoran tus clientes y a decidir qué ofrecer, cuánto cobrar y cómo comunicarlo."}</p>
 <div className="ctas"><a href="/punto-de-partida">Empezar mi diagnóstico ↗</a><a href="/agenda">Agendar reunión</a></div></div>
 <div className="photo"><span aria-hidden="true" className="gcOrbit"/><img src={photo} alt="Cristian" fetchPriority="high"/><a href={"https://www.instagram.com/"+instagram+"/"} target="_blank" rel="noopener noreferrer">@{instagram} ↗</a></div></div>
 </div>
}

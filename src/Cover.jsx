import React,{useEffect} from "react";
import {supabase} from "./lib/supabaseClient";
export default function Cover({profile,photo,brand}){
 useEffect(()=>{
 try{
 const month=new Date().toISOString().slice(0,7);
 if(localStorage.getItem("gc-month")!==month){
 localStorage.setItem("gc-month",month);
 supabase.rpc("count_browser").then(({error})=>{if(error)localStorage.removeItem("gc-month")})
 }
 }catch{}
 },[]);
 const instagram=brand.instagram||"gestionaconcristian";
 return <div className="gcCover">
 <div className="lead"><div><div id="liveSpot" aria-live="polite"/><span className="eyebrow">Hola, soy Cristian</span>
 <h1>{profile?.title&&profile.title!=="Gestiona con Cristian"?profile.title:<>Gestiona<br/><em>con Cristian.</em></>}</h1>
 <p>{profile?.summary||"Un espacio para organizar tus ideas, aprender con otros y poner en marcha tus proyectos."}</p>
 <div className="ctas"><a href="/punto-de-partida">Punto de partida ↗</a><a href="/agenda">Agendar reunión →</a></div></div>
 <div className="photo"><img src={photo} alt="Cristian" fetchPriority="high"/><a href={"https://www.instagram.com/"+instagram+"/"} target="_blank" rel="noopener noreferrer">@{instagram} ↗</a></div></div>
 <div className="ribbon">{[["resources","Recursos"],["events","Eventos"],["blog","Blog"],["courses","Aula"],["community","Comunidad"]].map(([k,t])=><a key={k} href={"?view="+k}>{t}</a>)}</div>
 </div>
}

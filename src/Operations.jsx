import React,{useState,useEffect} from "react";
import {supabase as db} from "./lib/supabaseClient";
import {usePreference} from "./ValueSuite";
const parts=[["program","Programa","09:00 | Apertura"],["people","Ponentes","Nombre | Trayectoria y tema"],["partners","Patrocinadores","Marca | Participación"]];
export function ProgramEdit({value,update}){
 return <details className="paper"><summary>Programa, ponentes y patrocinadores</summary><p>Información pública. Una entrada por línea. Separa el título y la descripción con |.</p>{parts.map(([k,name,h])=><label key={k}>{name}<textarea placeholder={h} maxLength={1800} rows={3} value={value[k]||""} onChange={e=>update({...value,[k]:e.target.value})}/></label>)}</details>
}
export function Program({event}){
 const data=event.fields_config?.programDetails||{};
 return parts.map(([key,name])=>data[key]?.trim()&&<details className="programRow" key={key}><summary>{name}</summary>{data[key].split("\n").filter(x=>x.trim()).map((line,i)=>{const [title,...rest]=line.split("|");return <p key={i}><b>{title}</b> {rest.join("|")}</p>})}</details>);
}
export function CampaignKit(){
 const [source,set]=useState("instagram"),[target,to]=useState("/observatorio"),[qr,image]=useState(""),[status,say]=useState("");
 const [stats,load]=useState(null);
 useEffect(()=>{db.rpc("channel_report").then(({data,error})=>load(error?false:data||[]))},[]);
 let url="";
 try{
 const dest=new URL(target,"https://gestiona.cristianmncg.tech");
 if(dest.origin==="https://gestiona.cristianmncg.tech"&&!dest.username&&!dest.password&&/^\/(blog|recursos|proyectos|laboratorio|observatorio|eventos|comunidad|punto-de-partida|agenda|aula)?\/?$/.test(dest.pathname)){
 const keep=new URLSearchParams();
 for(const k of ["item","event","reto"])if(/^[\w-]{1,80}$/.test(dest.searchParams.get(k)||""))keep.set(k,dest.searchParams.get(k));
 keep.set("utm_source",source);dest.search=keep;dest.hash="";url=dest.href;
 }
 }catch{}
 useEffect(()=>{let live=true;image("");say("");if(url)import("qrcode").then(q=>q.default.toDataURL(url,{width:600,margin:4})).then(x=>{if(live)image(x)}).catch(()=>say("No se pudo generar el QR."));return ()=>{live=false}},[url]);
 return <details className="paper"><summary>Enlaces, códigos QR y resultados por canal</summary>
 <label>Página pública<input value={target} onChange={e=>to(e.target.value.trim())}/></label>
 <label>Origen<select value={source} onChange={e=>set(e.target.value)}>{["instagram","facebook","linkedin","whatsapp","boletin","impreso"].map(s=><option key={s}>{s}</option>)}</select></label>
 {url?<><p style={{overflowWrap:"anywhere"}}>{url}</p><button onClick={()=>navigator.clipboard.writeText(url).then(()=>say("Enlace copiado"),()=>say("Copia el enlace de arriba."))}>Copiar enlace</button>
 {qr&&<a href={qr} download={"campaña-"+source+".png"}><img width="130" src={qr} alt=""/> Descargar QR</a>}</>:<p>Introduce una ruta pública, por ejemplo /eventos.</p>}
 <p role="status">{status}</p><h3>Últimos 30 días</h3><p>Sesiones con permiso de analítica. Se cuenta una vez por pestaña y canal. La conversión corresponde a casos compartidos.</p>
 {stats===null?"Consultando…":stats===false?"Informe sin conexión":!stats.length?"Aún no hay datos":stats.map(r=><p key={r.channel}><b>{r.channel}</b> · {r.arrivals} visitas · {r.starts} inicios · {r.done} casos · {r.arrivals?(100*r.done/r.arrivals).toFixed(1)+"%":"—"}</p>)}
 </details>
}
export function LayoutChoice({children}){
 const [hidden,save]=usePreference("gc-office-layout",[]);
 const labels=["Pendientes","Resumen y métricas","Acciones rápidas","Punto de partida","Tendencias y contactos","Ocupación"];
 return <><details className="paper"><summary>Personalizar mi oficina</summary><p>Elige los módulos visibles en este navegador.</p>{labels.map((l,i)=><label key={l}><input type="checkbox" style={{width:"auto"}} checked={!hidden.includes(i)} onChange={()=>save(hidden.includes(i)?hidden.filter(x=>x!==i):[...hidden,i])}/> {l}</label>)}</details>
 {React.Children.map(children,(x,i)=>hidden.includes(i)?null:x)}</>
}
export function DraftMail({send,uid}){
 const key="gc-mail-draft-"+uid;
 const [saved]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(key))||{}}catch{return {}}});
 const [subject,title]=useState(saved.subject||""),[body,text]=useState(saved.body||"");
 useEffect(()=>{try{if(body||subject)sessionStorage.setItem(key,JSON.stringify({subject,body}));else sessionStorage.removeItem(key)}catch{}},[body,subject,key]);
 return <form className="paper" onSubmit={e=>send(e,()=>{title("");text("")})}>
 <small>Recuperación de borrador en esta pestaña · no incluye envío automático</small><label>Asunto<input name="subject" required maxLength={150} value={subject} onChange={e=>title(e.target.value)}/></label><label>Mensaje<textarea name="body" required rows={7} maxLength={12000} value={body} onChange={e=>text(e.target.value)}/></label>
 <details className="programRow"><summary>Previsualizar mensaje</summary><small>GESTIONA CON CRISTIAN</small><h3>{subject||"Asunto"}</h3><p style={{whiteSpace:"pre-wrap"}}>{body}</p><small>El envío añade el enlace para cancelar la suscripción.</small></details><button>Guardar borrador</button></form>
}
export function Poll(){
 const [data,set]=useState(null),[busy,wait]=useState(false),[error,say]=useState("");
 const [voted,save]=usePreference("gc-opinion-week","");
 useEffect(()=>{db.rpc("weekly_opinion").then(({data})=>set(data))},[]);
 if(!data)return null;
 const options=["Entender al cliente","Cumplir a tiempo","Elegir un precio","Coordinar al equipo"];
 const total=Object.values(data.counts||{}).reduce((a,b)=>a+Number(b),0);
 async function vote(answer){
  wait(true);
  const r=await db.rpc("weekly_opinion",{answer,period:data.week});
  if(r.error)say("No pudimos registrar tu voto. Actualiza la página.");
  else{set(r.data);save(data.week);say("Gracias por participar.")}
  wait(false);
 }
 return <section className="paper valueSuite"><small>SONDEO INFORMAL · SEMANA DEL {data.week}</small>
 <h2>¿Qué te ha costado más esta semana?</h2><p>Participación voluntaria. Solo contamos las opciones, sin asociarlas a tu perfil. El límite de un voto se aplica en este navegador.</p>
 {options.map((o,i)=><div key={o} className="pollLine"><button className="light" disabled={busy||voted===data.week} onClick={()=>vote(i)}>{o}</button><progress aria-label={o} max={total||1} value={data.counts?.[i]||0}/><span>{data.counts?.[i]||0}</span></div>)}
 <p role="status">{error} {total} votos. Los resultados describen a quienes participaron.</p></section>
}

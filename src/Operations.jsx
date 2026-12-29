import {useChoices,ChoiceStatus} from "./Choices";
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
 const [variant,vary]=useState("");
 const [source,set]=useState("instagram"),[target,to]=useState("/observatorio"),[qr,image]=useState(""),[status,say]=useState("");
 const [stats,load]=useState(null);
 useEffect(()=>{db.rpc("channel_report").then(({data,error})=>load(error?false:data||[]))},[]);
 let url="";
 try{
 const dest=new URL(target,"https://gestiona.cristianmncg.tech");
 if(dest.origin==="https://gestiona.cristianmncg.tech"&&!dest.username&&!dest.password&&/^\/(blog|recursos|proyectos|laboratorio|observatorio|eventos|comunidad|punto-de-partida|agenda|aula)?\/?$/.test(dest.pathname)){
 const keep=new URLSearchParams();
 for(const k of ["item","event","reto"])if(/^[\w-]{1,80}$/.test(dest.searchParams.get(k)||""))keep.set(k,dest.searchParams.get(k));
 keep.set("utm_source",source);if(variant)keep.set("utm_content",variant);dest.search=keep;dest.hash="";url=dest.href;
 }
 }catch{}
 useEffect(()=>{let live=true;image("");say("");if(url)import("qrcode").then(q=>q.default.toDataURL(url,{width:600,margin:4})).then(x=>{if(live)image(x)}).catch(()=>say("No se pudo generar el QR."));return ()=>{live=false}},[url]);
 return <details className="paper"><summary>Enlaces, códigos QR y resultados por canal</summary>
 <label>Página pública<input value={target} onChange={e=>to(e.target.value.trim())}/></label>
 <label>Origen<select value={source} onChange={e=>set(e.target.value)}>{["instagram","facebook","linkedin","whatsapp","boletin","impreso"].map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Mensaje para comparar<select value={variant} onChange={e=>vary(e.target.value)}><option value="">Sin comparación</option><option value="a">Versión A</option><option value="b">Versión B</option></select></label>
 {variant&&<p>Distribuye A y B a grupos comparables del mismo canal. Usa una sola comparación por canal cada 30 días. Los resultados son orientativos.</p>}
 {url?<><p style={{overflowWrap:"anywhere"}}>{url}</p><button onClick={()=>navigator.clipboard.writeText(url).then(()=>say("Enlace copiado"),()=>say("Copia el enlace de arriba."))}>Copiar enlace</button>
 {qr&&<a href={qr} download={"campaña-"+source+variant+".png"}><img width="130" src={qr} alt=""/> Descargar QR</a>}</>:<p>Introduce una ruta pública, por ejemplo /eventos.</p>}
 <p role="status">{status}</p><h3>Últimos 30 días</h3><p>Sesiones con permiso de analítica. Se cuenta una vez por pestaña y canal. La conversión corresponde a casos compartidos.</p>
 {stats===null?"Consultando…":stats===false?"Informe sin conexión":!stats.length?"Aún no hay datos":stats.map(r=><p key={r.channel}><b>{r.channel}</b> · {r.arrivals} visitas · {r.starts} inicios · {r.done} casos · {r.arrivals?(100*r.done/r.arrivals).toFixed(1)+"%":"—"}</p>)}
 </details>
}
export function LayoutChoice({children}){
 const [layout,save,state]=useChoices("office",Number.isInteger);
 const labels=["Pendientes","Resumen y métricas","Acciones rápidas","Punto de partida","Tendencias y contactos","Ocupación"];
 const modules=React.Children.map(children,(x,i)=><React.Fragment key={i}>{x}</React.Fragment>);
 const order=layout.length===6&&new Set(layout.map(Math.abs)).size===6&&layout.every(n=>Math.abs(n)>=1&&Math.abs(n)<=6)?layout:[1,2,3,4,5,6];
 function move(from,to){
  if(from===to||!Number.isInteger(from)||from<0||from>=6)return;
  const next=[...order];next.splice(to,0,...next.splice(from,1));save(next)
 }
 return <><details className="paper"><summary>Personalizar mi oficina</summary>
 <p>Arrastra cada módulo o usa las flechas. Desmarca para ocultarlo.</p><ChoiceStatus state={state}/>
 {order.map((n,i)=>{const title=labels[Math.abs(n)-1];return <div className="gcOrder" key={title} draggable={!state.busy} onDragStart={e=>e.dataTransfer.setData("application/x-office",String(i))} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(parseInt(e.dataTransfer.getData("application/x-office")),i)}}>
 <label><input type="checkbox" disabled={state.busy} style={{width:"auto"}} checked={n>0} onChange={()=>save(order.map(v=>v===n?-v:v))}/> {title}</label>
 {[-1,1].map(d=><button className="light" key={d} aria-label={(d<0?"Subir ":"Bajar ")+title} disabled={state.busy||i+d<0||i+d>=6} onClick={()=>move(i,i+d)}>{d<0?"↑":"↓"}</button>)}</div>})}
 <button disabled={state.busy} onClick={()=>save([])}>Restablecer vista</button></details>
 {order.filter(n=>n>0).map(n=>modules[n-1])}</>
}
export const audiences={all:"Eventos · suscripción general",events:"Eventos · interés explícito",articles:"Artículos",resources:"Recursos"};
export function DraftMail({send,uid}){
 const key="gc-mail-draft-"+uid;
 const [saved]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(key))||{}}catch{return {}}});
 const [audience,choose]=useState(saved.audience||"all");
 const [subject,title]=useState(saved.subject||""),[body,text]=useState(saved.body||"");
 useEffect(()=>{try{if(body||subject)sessionStorage.setItem(key,JSON.stringify({subject,body,audience}));else sessionStorage.removeItem(key)}catch{}},[body,subject,key,audience]);
 return <form className="paper" onSubmit={e=>send(e,()=>{title("");text("");choose("all")})}>
 <label>Destinatarios<select name="audience" value={audience} onChange={e=>choose(e.target.value)}>{Object.entries(audiences).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><p>{audience==="all"?"Solo novedades de eventos para suscriptores generales y quienes eligieron eventos.":"Solo suscriptores confirmados que eligieron este tema. El saludo usa su nombre de perfil si existe."}</p>
 <small>Recuperación de borrador en esta pestaña · no incluye envío automático</small><label>Asunto<input name="subject" required maxLength={150} value={subject} onChange={e=>title(e.target.value)}/></label><label>Mensaje<textarea name="body" required rows={7} maxLength={12000} value={body} onChange={e=>text(e.target.value)}/></label>
 <details className="programRow"><summary>Previsualizar mensaje</summary><small>GESTIONA CON CRISTIAN</small><h3>{subject||"Asunto"}</h3>{audience!=="all"&&<p>Hola, Andrea. (nombre de ejemplo)</p>}<p style={{whiteSpace:"pre-wrap"}}>{body}</p><small>El envío añade el enlace para cancelar la suscripción.</small></details><button>Guardar borrador</button></form>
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
 <p role="status">{error} {total} votos. Los resultados describen a quienes participaron.</p><Practice week={data.week}/></section>
}

function Practice({week}){
 const [saved,save,state]=useChoices("challenge",n=>typeof n==="string");
 const tasks=[
 ["Escuchar antes de cambiar","Pregunta a una persona qué intentó resolver la última vez que te buscó.","Anota qué hizo antes de llegar a ti.","Cambia una frase de tu propuesta y comprueba si se entiende mejor."],
 ["Recuperar tiempo","Elige una entrega reciente y reconstruye sus pasos.","Identifica la espera más larga y mide cuánto duró.","Acuerda un cambio pequeño y compara la siguiente entrega."],
 ["Entender el precio","Escoge una venta y calcula cuánto quedó después de atenderla.","Simula un cambio de precio en el laboratorio.","Contrasta la alternativa con lo que el cliente valora."],
 ["Coordinar una entrega","Identifica una decisión que quedó sin responsable.","Acuerda con el equipo quién decide y en qué fecha.","Verifica qué cambió y qué obstáculo sigue pendiente."]
 ];
 const [title,...steps]=tasks[Math.floor(Date.parse(week)/604800000)%tasks.length];
 const progress=steps.filter((_,i)=>saved.includes(week+i)).length;
 return <details><summary>Reto semanal · {title} · {progress}/3</summary>
 <p>Prueba estas acciones durante la semana. El progreso se renueva cada lunes.</p>
 {steps.map((s,i)=><label key={s} className="gcPractice"><input type="checkbox" disabled={state.busy} checked={saved.includes(week+i)} onChange={e=>save([...saved.filter(x=>x.startsWith(week)&&x!==week+i),...(e.target.checked?[week+i]:[])])}/>{s}</label>)}
 <ChoiceStatus state={state}/>{progress===3&&<p role="status">Reto completado · ¿Qué repetirías la próxima semana? Puedes compartir tu aprendizaje en Comunidad sin incluir datos privados.</p>}</details>
}

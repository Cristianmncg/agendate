import React,{useRef,useState} from "react";
import {questions,roadmap,validate,paths,priority} from "../supabase/functions/_shared/starting.mjs";
import {supabase} from "./lib/supabaseClient";

export default function StartingPoint({Captcha,agenda}){
 const [d,set]=useState({}),[step,go]=useState(0),[token,verify]=useState(""),[reset,renew]=useState(0),[busy,wait]=useState(false),[error,fail]=useState("");
 const [summary,remember]=useState(null),[previous,compare]=useState("");
 const [booking,open]=useState(false),[quote,show]=useState(null);
 React.useEffect(()=>{let active=true;supabase.from("portfolio").select("title,summary").eq("kind","quote").is("trashed_at",null).lte("published_at",new Date().toISOString()).order("featured",{ascending:false}).limit(1).then(({data})=>{if(active)show(data?.[0])});return()=>{active=false}},[]);
 const current=d.kind&&paths[d.kind]?.[5].indexOf(d.stage);

 async function pdf(){
 const {jsPDF}=await import("jspdf");const doc=new jsPDF();
 let y=24;
 for(const [title,text] of summary||build()){
 doc.setFontSize(13);doc.setTextColor(166,70,12);if(y>256){doc.addPage();y=22}
 doc.text(title,18,y);y+=8;doc.setTextColor(32,34,43);doc.setFontSize(11);
 for(const line of doc.splitTextToSize(text,170)){if(y>277){doc.addPage();y=22}doc.text(line,18,y);y+=6}y+=7}
 doc.save("ruta-"+id.current.slice(0,8)+".pdf")
 }
 const id=useRef(crypto.randomUUID()),lock=useRef(false);
 const steps=questions(d);
 const pages=[[steps[0][1]],[steps[0][0],steps[1][0]],[steps[1][1],steps[1][2]],[steps[2][0]],[steps[2][1],steps[2][2]],[steps[2][3]],[],[],steps[3]];
 const titles=["¿Cuál es tu reto hoy?","¿En qué etapa estás?","Tu situación actual","¿Qué quieres conseguir?","Lo que ya sabes","Define tu meta","¿Qué tan prioritario es?","Tu hoja de ruta","Comparte tu caso","Tu informe está en camino"];
 const build=()=>[["Gestiona con Cristian · "+id.current.slice(0,8),d.stage+" · "+priority(d)],["Primer paso",paths[d.kind][4]],...(previous?[["Comparación con la etapa anterior",previous+" → "+d.stage]]:[]),...roadmap(d)];
 function book(link){if(link)sessionStorage.setItem("gc-case",id.current.slice(0,8));else sessionStorage.removeItem("gc-case");open(true)}

 function change(key,value){
  if(d[key]===value)return;
  const next={...d,[key]:value,consent:false};
  if(key==="kind")compare("");
  if(key==="kind")for(const k of ["stage","case","detail"])delete next[k];
  if(key==="profile")delete next.context;
  if(key==="intent")delete next.focus;
  id.current=crypto.randomUUID();set(next);fail("");
 }
 function move(n){go(n);fail("");verify("");window.scrollTo({top:0,behavior:"instant"})}
 async function submit(e){
  e.preventDefault();
  if(step<8)return move(step+1);
  if(lock.current||!token||!validate(d))return fail("Comprueba los campos y la verificación.");
  lock.current=true;wait(true);
  try{
   const res=await supabase.functions.invoke("starting-point",{body:{answers:d,token,id:id.current}});
   if(res.error||!res.data?.ok)throw Error();
   remember(build());set({});move(9)
  }catch{fail("No pudimos confirmar el envío. Tus respuestas siguen en esta pantalla. Verifica de nuevo y reintenta.");verify("");renew(n=>n+1)}
  finally{lock.current=false;wait(false)}
 }
 return <div className="studio start gcIntake">
 <section className="paper"><small>PUNTO DE PARTIDA · {step<7?(step+1)+" DE 7":step===7?"RESULTADO":step===8?"CONTACTO OPCIONAL":"INFORME ENVIADO"}</small>
 <progress aria-label="Avance del diagnóstico" max="7" value={Math.min(7,step+1)}/><h1>{titles[step]}</h1>
 {step===9?<><p>El servicio de correo aceptó tu informe. Tu referencia es <b>{id.current.slice(0,8)}</b>. Aún no tienes una reunión confirmada.</p>
 <h3>Para aprovechar la conversación</h3><p>Trae un ejemplo reciente, un dato que muestre el problema y la decisión que quieres tomar. El primer paso que te propongo es el siguiente.</p><p>{summary[1][1]}</p>
 <div className="actions"><button onClick={()=>book(true)}>Elegir horario con mi referencia</button><button className="light" onClick={()=>book(false)}>Reservar sin vincular</button><button className="light" onClick={pdf}>Guardar PDF</button></div></>:<>
 {step===0&&<p>Si estás emprendiendo o diriges un equipo, identifica qué probar primero. Responde unas preguntas, descarga tu guía sin dar tu correo y decide si quieres conversar conmigo.</p>}
 {step===2&&<p>Describe un ejemplo breve. Evita datos sensibles, nombres de terceros o información confidencial.</p>}
 {step===3&&<aside><b>Una primera acción para tu caso</b><p>{paths[d.kind][4]}</p></aside>}
 {step===5&&<p>Piensa en un cambio que puedas observar o medir y fija una fecha para revisarlo.</p>}
 <form key={step} onSubmit={submit}><fieldset disabled={busy}>
 {step===6&&<fieldset><legend>Prioridad del caso</legend>{[["urgency","Urgencia",["Alta","Baja"]],["impact","Impacto",["Alto","Bajo"]]].map(([k,t,opts])=><label key={k}>{t}<select required value={d[k]||""} onChange={e=>change(k,e.target.value)}><option value="">Seleccionar</option>{opts.map(x=><option key={x}>{x}</option>)}</select></label>)}<p>{priority(d)}</p></fieldset>}

 {step===7&&<><aside><small>{d.stage} · {priority(d)}</small><p>{paths[d.kind][4]}</p></aside>
 <details><summary>Guía para una conversación de 30 minutos</summary>{roadmap(d).map(([t,p])=><p key={t}><b>{t}</b><br/>{p}</p>)}</details>
 <details><summary>Revisar mis respuestas</summary>{steps.slice(0,3).flat().map(([k,label,o])=><p key={k}><b>{label}</b><br/>{o?o[d[k]][0]:d[k]}</p>)}</details>
 <details><summary>Comparar con otra etapa</summary><label>Etapa anterior (solo en el PDF)<select value={previous} onChange={e=>compare(e.target.value)}><option value="">Sin comparación</option>{paths[d.kind][5].map(s=><option key={s}>{s}</option>)}</select></label>
 {previous&&<p>{previous} → {d.stage} · {Math.abs(current-paths[d.kind][5].indexOf(previous))} etapas de diferencia.</p>}</details>
 <button type="button" onClick={pdf}>Descargar mi hoja de ruta en PDF</button>
 <p>Tu informe sigue en este dispositivo. Si lo compartes, Cristian podrá revisar tu caso antes de la reunión. Después podrás elegir un horario disponible.</p>
 {quote?.summary&&<blockquote>{quote.summary}<br/>— {quote.title}</blockquote>}</>}
 {pages[step].map(([k,label,options])=>!label?null:options?<fieldset key={k}><legend>{label}</legend><div className="choices">{Object.entries(options).map(([value,[text]])=><label key={value}><input type="radio" name={k} checked={d[k]===value} onChange={()=>change(k,value)} required/>{text}</label>)}</div></fieldset>:
 <label key={k}>{label}{step===8?<input type={k==="email"?"email":"text"} autoComplete={k} required maxLength={k==="name"?80:254} value={d[k]||""} onChange={e=>change(k,e.target.value)}/>:<textarea required rows={3} maxLength={600} value={d[k]||""} onChange={e=>change(k,e.target.value)}/>}</label>)}

 {step===8&&<><p>Las respuestas se procesan en una función de Supabase y se envían por Resend al correo de Cristian. No se guardan en la base de datos. El proveedor de correo y el buzón pueden conservar el mensaje.</p>
 <label><input type="checkbox" required checked={!!d.consent} onChange={e=>set({...d,consent:e.target.checked})}/> Autorizo el envío de mis datos y el contacto para preparar la entrevista. <a target="_blank" rel="noopener" href="?view=privacy">Privacidad</a></label>
 <Captcha purpose="starting_point" resetSignal={reset} onToken={verify}/>{!import.meta.env.VITE_TURNSTILE_SITE_KEY&&<p>Verificación no disponible. El envío está desactivado.</p>}
 </>}
 {error&&<p role="alert">{error}</p>}
 <div className="actions">{step>0&&<button type="button" className="light" onClick={()=>move(step-1)}>Atrás</button>}
 <button disabled={busy||step===8&&!token}>{step===8?busy?"Enviando…":"Enviar mi caso a Cristian":step===7?"Quiero compartir mi caso":step===6?"Ver mi hoja de ruta":step===0?"Evaluar mi caso →":"Continuar →"}</button></div>
 </fieldset></form></>}</section>
 {booking&&<div className="gcBooking" ref={node=>{if(node&&!node.dataset.ready){node.dataset.ready="1";node.scrollIntoView({block:"start"})}}}>{agenda}</div>}</div>
}

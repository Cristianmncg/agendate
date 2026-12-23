import React,{useRef,useState} from "react";
import {questions,roadmap,validate} from "../supabase/functions/_shared/starting.mjs";
import {supabase} from "./lib/supabaseClient";

export default function StartingPoint({Captcha}){
 const [d,set]=useState({}),[step,go]=useState(0),[token,verify]=useState(""),[reset,renew]=useState(0),[busy,wait]=useState(false),[error,fail]=useState("");
 const id=useRef(crypto.randomUUID()),lock=useRef(false);
 const steps=questions(d),titles=["Tu punto de partida","Cuéntame el contexto","El resultado que buscas","Revisa y envía","Gracias por compartir tu caso"];
 function change(key,value){
  const next={...d,[key]:value,consent:false};
  if(key==="kind")for(const k of ["stage","case","detail"])delete next[k];
  if(key==="profile")delete next.context;
  if(key==="intent")delete next.focus;
  id.current=crypto.randomUUID();set(next);fail("");
 }
 function move(n){go(n);fail("");verify("");window.scrollTo(0,0)}
 async function submit(e){
  e.preventDefault();
  if(step<3)return move(step+1);
  if(lock.current||!token||!validate(d))return fail("Comprueba los campos y la verificación.");
  lock.current=true;wait(true);
  try{
   const res=await supabase.functions.invoke("starting-point",{body:{answers:d,token,id:id.current}});
   if(res.error||!res.data?.ok)throw Error();
   set({});move(4)
  }catch{fail("No pudimos confirmar el envío. Tus respuestas siguen en esta pantalla. Verifica de nuevo y reintenta.");verify("");renew(n=>n+1)}
  finally{lock.current=false;wait(false)}
 }
 return <div className="studio start"><a href="/">← Inicio</a>
 <section className="paper"><small>{step===4?"ENVÍO ACEPTADO":"PUNTO DE PARTIDA  /  "+(step+1)+" DE 4"}</small>
 <progress max="4" value={Math.min(4,step+1)}/><h1>{titles[step]}</h1>
 {step===4?<><p>El servicio de correo aceptó tu informe. Guarda la referencia <b>{id.current.slice(0,8)}</b> para mencionarla en la reunión. Aún falta elegir una fecha.</p><a className="pill" href="?view=book">Ver horarios →</a></>:<>
 {step===0&&<p>Prepara tu conversación con Cristian. Las preguntas cambian según tu caso. Evita incluir contraseñas, datos sensibles, nombres de terceros o información confidencial de tu organización.</p>}
 <form onSubmit={submit}><fieldset disabled={busy}>
 {step===3&&<><details open><summary>Tus respuestas</summary>{steps.slice(0,3).flat().map(([k,label,o])=><p key={k}><b>{label}</b><br/>{o?o[d[k]][0]:d[k]}</p>)}</details>
 <details><summary>Guía sugerida para la reunión · 30 min</summary>{roadmap(d).map(([t,p])=><p key={t}><b>{t}</b><br/>{p}</p>)}</details></>}
 {steps[step].map(([k,label,options])=>!label?null:options?<fieldset key={k}><legend>{label}</legend><div className="choices">{Object.entries(options).map(([value,[text]])=><label key={value}><input type="radio" name={k} checked={d[k]===value} onChange={()=>change(k,value)} required/>{text}</label>)}</div></fieldset>:
 <label key={k}>{label}{step===3?<input type={k==="email"?"email":"text"} autoComplete={k} required maxLength={k==="name"?80:254} value={d[k]||""} onChange={e=>change(k,e.target.value)}/>:<textarea required rows={3} maxLength={600} value={d[k]||""} onChange={e=>change(k,e.target.value)}/>}</label>)}
 {step===3&&<><p>Las respuestas se procesan en una función de Supabase y se envían por Resend al correo de Cristian. No se guardan en la base de datos. El proveedor de correo y el buzón pueden conservar el mensaje.</p>
 <label><input type="checkbox" required checked={!!d.consent} onChange={e=>set({...d,consent:e.target.checked})}/> Autorizo el envío de mis datos y el contacto para preparar la entrevista. <a target="_blank" rel="noopener" href="?view=privacy">Privacidad</a></label>
 <Captcha purpose="starting_point" resetSignal={reset} onToken={verify}/>{!import.meta.env.VITE_TURNSTILE_SITE_KEY&&<p>Verificación no disponible. El envío está desactivado.</p>}</>}
 {error&&<p role="alert">{error}</p>}
 <div className="actions">{step>0&&<button type="button" className="light" onClick={()=>move(step-1)}>Atrás</button>}
 <button disabled={busy||step===3&&!token}>{step<3?"Continuar →":busy?"Enviando…":"Enviar a Cristian"}</button></div>
 </fieldset></form></>}</section></div>
}

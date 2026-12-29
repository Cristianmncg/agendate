import {stage} from "./channels";
import React,{useState,useEffect,useRef} from "react";
import {supabase} from "./lib/supabaseClient";
import {analytics,Cookies} from "./Privacy";
import {callOffer,callScope,brief,draft,routes,stages,options,invalid,pages,emailOK,unknownGoal} from "../supabase/functions/_shared/intake.mjs";
import "./intake.css";
const path="/punto-de-partida",thanks=path+"/gracias",key="gc-point-12",day=86400000;
const hashes=["paso-1","paso-2","paso-3","paso-4","paso-5","resumen","paso-6"];
const titles=["¿Qué te gustaría trabajar?","¿Desde dónde partes?","Cuéntame qué ocurre","¿Dónde se pierde valor?","¿Qué te gustaría cambiar?","Tu caso, en tus palabras","Comparte tu caso","Gracias por contarme tu caso"];
const read=()=>{try{const v=JSON.parse(sessionStorage.getItem(key));if(v&&Date.now()-v.created<day)return v;sessionStorage.removeItem(key)}catch{}return null};
const remove=()=>{try{sessionStorage.removeItem(key)}catch{}};
function initial(){
 const url=new URL(location.href),saved=read(),kind=url.searchParams.get("reto");
 const d=saved?.answers?.kind?saved.answers:(Object.hasOwn(routes,kind)?{kind}:{});
 const first=pages.findIndex(group=>group.some(k=>invalid(d)[k]));
 const requested=hashes.indexOf(url.hash.slice(1));
 return {d,created:saved?.created||Date.now(),step:url.pathname===thanks?7:Math.min(first,requested<0?saved?.step||0:requested),link:saved?.link,view:saved?.view,seconds:saved?.seconds,entry:saved?.entry||url.searchParams.get("desde"),source:saved?.source||(url.searchParams.get("utm_source")==="instagram"?"instagram":!document.referrer?"directo":/google|bing|duckduckgo/.test(document.referrer)?"busqueda":"referido")};
}
async function call(body){
 const {data,error}=await supabase.functions.invoke("starting-point",{body});
 if(error||!data?.ok)throw Error(data?.error||"No pude confirmar la operación. Comprueba tu conexión y vuelve a intentarlo.");
 return data;
}
function Notice(){return <p className="ipNote">Cristian Manuel Cortes Gutierrez es responsable del tratamiento. <a href="/?view=privacy" target="_blank" rel="noopener">Consulta mis datos de contacto, tus derechos y la política de privacidad</a>. No te suscribiré a publicidad.</p>}
function Verification({d,change,Captcha,resume,step,link,done,errors,measure,view,busy,wait}){
 const [token,setToken]=useState(""),[pin,code]=useState(""),[sent,request]=useState(false),[timer,tick]=useState(0),[err,fail]=useState(""),[reset,renew]=useState(0),[email,setEmail]=useState(d.email||""),[permission,agree]=useState(false);
 const id=useRef(crypto.randomUUID()),lock=useRef(false);
 useEffect(()=>{if(timer){const t=setTimeout(()=>tick(timer-1),1000);return()=>clearTimeout(t)}},[timer]);
 const data=resume?{...draft(d),consent:permission}:{...d,email};
 async function run(confirm){
  if(lock.current)return;
  const invalidFields=invalid(data);
  if(!resume&&Object.keys(invalidFields).length){errors(invalidFields);return}
  if(!emailOK(email)||!data.consent)return fail("Comprueba el correo y la autorización.");
  if(confirm&&!/^\d{6}$/.test(pin))return fail("Escribe los seis dígitos del código.");
  lock.current=true;wait(true);fail("");
  try{
   const common={id:id.current,email,purpose:resume?"resume":"share",notice:"1.3"};
   if(!confirm){
    id.current=crypto.randomUUID();common.id=id.current;
    await call({...common,action:"request",permission:true,token});
    request(true);tick(60);code("");
   }else{
    const body={...common,code:pin,action:"confirm",step,old:link,answers:data,measure:analytics(),view};
    const result=await call(body);
    if(!resume)measure(7);
    done(result,body);
   }
  }catch(e){fail(e.message)}
  finally{if(!confirm){setToken("");renew(v=>v+1)}wait(false);lock.current=false}
 }
 return <div className="ipVerify"><Notice/>
 <label>Correo electrónico<input id="ip-email" type="email" autoComplete="email" value={email} disabled={sent||busy} maxLength={254} onChange={e=>{setEmail(e.target.value.trim());if(!resume)change("email",e.target.value.trim());else agree(false);fail("")}}/></label>
 {resume?<label className="ipCheck"><input type="checkbox" checked={permission} disabled={sent} onChange={e=>agree(e.target.checked)}/>Autorizo verificar mi correo y guardar una copia temporal para retomarla durante 24 horas. No recibiré seguimiento por abandonar.</label>:<label className="ipCheck"><input id="ip-consent" type="checkbox" checked={!!d.consent} onChange={e=>change("consent",e.target.checked)}/>Autorizo a Cristian Manuel Cortes Gutierrez a revisar mis respuestas, conservar una ficha privada del caso hasta 90 días, enviarme el resumen y contactarme para preparar la conversación y compartir la hoja de ruta que acordemos.</label>}
 {sent&&<><p role="status">Revisa tu correo. El código vence en 10 minutos. Al pedir otro, el anterior deja de funcionar.</p><label>Código de verificación<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={pin} onChange={e=>code(e.target.value.replace(/\D/g,""))}/></label>
 <button type="button" disabled={busy||pin.length!==6} onClick={()=>run(true)}>{busy?"Procesando…":resume?"Guardar y recibir enlace":"Compartir mi caso"}</button>
 <button type="button" className="light" disabled={busy} onClick={()=>{request(false);code("");fail("")}}>Corregir correo</button></>}
 {(!sent||timer===0)&&<Captcha purpose="starting_point" resetSignal={reset} onToken={setToken}/>}
 <button type="button" className={sent?"light":""} disabled={busy||timer>0||!token} onClick={()=>run(false)}>{timer?"Solicitar otro código en "+timer+" s":sent?"Reenviar código":"Verificar mi correo"}</button>
 {!import.meta.env.VITE_TURNSTILE_SITE_KEY&&<p>Verificación temporalmente no disponible.</p>}
 {err&&<p role="alert">{err}</p>}</div>
}
export default function StartingPoint({Captcha,agenda}){
 const [init]=useState(initial),[step,setStep]=useState(init.step),[d,set]=useState(init.d),[link,saveLink]=useState(init.link);
 const [errors,report]=useState({}),[notice,tell]=useState(""),[busy,wait]=useState(false),[resume,toggle]=useState(false),[result,finish]=useState(null),[booking,book]=useState(false),[memory,volatile]=useState(false);
 useEffect(()=>{if(step===7&&result)stage("done");else if(step>0&&step<7)stage("start")},[step,!!result]);
 const [restore,offer]=useState(()=>location.hash.match(/^#retomar=([a-f0-9-]{36})$/)?.[1]);
 const title=useRef(null),view=useRef(init.view||crypto.randomUUID()),clock=useRef(init.seconds||0),started=useRef(init.created),retry=useRef(null),maxStep=useRef(0),seen=useRef(false);
 function measure(steps,pdf=false){
  maxStep.current=Math.max(steps,maxStep.current);
  if(!analytics()||step===7)return;
  call({action:"measure",id:view.current,entry:init.entry,source:init.source,steps:maxStep.current,seconds:Math.min(clock.current,86400),pdf}).catch(()=>{});
 }
 useEffect(()=>{
  const t=setInterval(()=>{if(step!==7&&Date.now()-started.current>=day){remove();set({});started.current=Date.now();move(0,true);tell("El avance venció. Puedes comenzar de nuevo.")}},1000);
  function historyChange(){
   if(location.pathname===thanks){setStep(7);return}
   if(result){set({});finish(null);book(false);saveLink(null);started.current=Date.now();view.current=crypto.randomUUID();maxStep.current=0;clock.current=0;move(0,true);return}
   if(!location.hash&&step===0)return;
   const target=hashes.indexOf(location.hash.slice(1)),first=pages.slice(0,6).findIndex(g=>g.some(k=>invalid(d)[k]));
   const next=Math.max(0,Math.min(first===-1?6:first,target));
   if(next!==target)history.replaceState(null,"",path+"#"+hashes[next]);
   toggle(false);setStep(next);report({});tell("");
  }
  function leave(e){if((d.story||d.goal||d.extra)&&step!==7){e.preventDefault();e.returnValue=true}}
  window.addEventListener("popstate",historyChange);window.addEventListener("hashchange",historyChange);window.addEventListener("beforeunload",leave);
  return()=>{clearInterval(t);window.removeEventListener("popstate",historyChange);window.removeEventListener("hashchange",historyChange);window.removeEventListener("beforeunload",leave)}
 },[d,step,result]);
 useEffect(()=>{
  document.title="Punto de partida · Gestiona con Cristian";
  if(!restore&&step!==7)history.replaceState(history.state,"",path+"#"+hashes[step]);
  if(!seen.current&&step!==7&&!restore){seen.current=true;measure(step?Math.min(6,step+1):0)}
 },[]);
 useEffect(()=>{if(step===7||restore)return;
  try{sessionStorage.setItem(key,JSON.stringify({step,answers:draft(d),created:started.current,link,...(analytics()?{view:view.current,entry:init.entry,source:init.source,seconds:clock.current}:{})}))}catch{volatile(true)}
 },[step,d,link,restore]);
 useEffect(()=>{title.current?.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"})},[step,restore]);
 useEffect(()=>{
  const time=setInterval(()=>{if(!document.hidden&&step!==7&&maxStep.current>0)clock.current++},1000);
  const consent=()=>measure(maxStep.current);
  window.addEventListener("gc-analytics",consent);
  return()=>{clearInterval(time);window.removeEventListener("gc-analytics",consent)};
 },[step]);
 function move(n,back=false){
  if(back&&history.state?.gcFrom===n){history.back();return}
  history[back?"replaceState":"pushState"]({gcFrom:back?null:step},"",path+"#"+hashes[n]);setStep(n);toggle(false);report({});tell("");
 }
 function change(k,value){
  if(step===0&&maxStep.current===0)measure(1);
  if(k==="kind"&&d.kind&&d.kind!==value&&(d.stage||d.story)&&!confirm("Cambiar el reto borrará la etapa y la descripción. ¿Continuar?"))return;
  const next={...d,[k]:value};
  if(k==="kind"&&d.kind!==value){delete next.stage;delete next.story}
  if(k==="profile"&&value!=="Empresa")delete next.size;
  if(k==="phone"&&!value)delete next.wa;
  if(k==="email")delete next.consent;
  set(next);report({});tell("");
 }
 function error(fields){
  report(fields);const k=Object.keys(fields)[0];
  requestAnimationFrame(()=>{const el=document.getElementById("ip-"+k);el?.focus();el?.scrollIntoView({block:"center"})});
 }
 function next(e){
  e.preventDefault();if(busy||step>5)return;
  const issues=invalid(d),bad=Object.fromEntries(pages[step].filter(k=>issues[k]).map(k=>[k,issues[k]]));
  if(Object.keys(bad).length)return error(bad);
  measure(Math.min(step+2,6));move(step+1);
 }
 async function clear(){
  if(!confirm("¿Borrar el avance y la última copia vinculada a esta pestaña?"))return;
  try{if(link)await call({action:"erase",id:link})}catch{return tell("No pude borrar la copia remota. Vuelve a intentarlo. El acceso vence a las 24 horas.")}
  remove();set({});saveLink(null);started.current=Date.now();view.current=crypto.randomUUID();maxStep.current=0;clock.current=0;move(0,true);
 }
 async function recover(){
  if(Object.keys(d).length&&!confirm("¿Sustituir el avance de esta pestaña por la copia del enlace?"))return;
  wait(true);
  try{const v=await call({action:"recover",id:restore});started.current=Date.now();set(v.answers);offer(null);saveLink(null);measure(Math.min(6,v.step+1));move(Math.min(v.step,pages.findIndex(g=>g.some(k=>invalid(v.answers)[k]))),true)}
  catch(e){tell(e.message)}finally{wait(false)}
 }
 async function pdf(){
  try{const {casePdf}=await import("./CasePdf.mjs");casePdf(brief(d),result?.ref||"BORRADOR").save("mi-caso.pdf");measure(6,true)}
  catch{tell("Tu resumen sigue aquí. Abre el sitio en el navegador para descargarlo.")}
 }
 function complete(res,body){
  if(res.link){saveLink(res.link);toggle(false);tell("Revisa tu correo. La copia corresponde a este momento y vence en 24 horas. Si cambias respuestas, actualízala.");return}
  retry.current=res.copy?null:body;finish(res);remove();history.replaceState(null,"",thanks);setStep(7);tell("");report({});
 }
 const issue=k=>errors[k]&&<small className="ipError" id={"err-"+k}>{errors[k]}</small>;
 const attrs=k=>({id:"ip-"+k,"aria-invalid":!!errors[k],"aria-describedby":errors[k]?"err-"+k:undefined});
 function group(k,label,opts=options[k],multi=false){
  const values=Array.isArray(opts)?opts.map(v=>[v,v]):Object.entries(opts);
  return <fieldset className="ipOptions"><legend>{label}</legend>{values.map(([v,t],i)=><label key={v}><input {...attrs(k)} id={i?"ip-"+k+i:"ip-"+k} name={k} type={multi?"checkbox":"radio"} checked={multi?!!d.loss?.includes(v):d[k]===v} onChange={e=>change(k,!multi?v:!e.target.checked?d.loss.filter(x=>x!==v):v==="No lo sé"?[v]:[...(d.loss||[]).filter(x=>x!=="No lo sé"),v])}/>{t}</label>)}{issue(k)}</fieldset>
 }
 function select(k,label,opts=options[k]){
  return <label>{label}<select {...attrs(k)} value={d[k]||""} onChange={e=>change(k,e.target.value)}><option value="">Seleccionar</option>{opts.map(x=><option key={x}>{x}</option>)}</select>{issue(k)}</label>
 }
 function area(k,label,n=400){
  return <label>{label}<textarea {...attrs(k)} rows={3} value={d[k]||""} maxLength={n} onChange={e=>change(k,e.target.value)}/><small>Evita datos sensibles y nombres de terceros. {(d[k]||"").length} / {n}</small>{issue(k)}</label>
 }
 const verifyProps={d,change,Captcha,step,link,done:complete,errors:error,measure,view:view.current,busy,wait};
 const summary=()=> <><div className="ipSummary"><small>{d.profile} · {d.stage}</small><h2>{d.goal}</h2><p>{d.story}</p><b>Valor en juego</b><p>{d.loss.join(" · ")}</p><b>Para conversar</b><p>{brief(d).question}</p></div>
 <button className="light" type="button" onClick={pdf}>Descargar mi resumen en PDF</button>
 <details><summary>¿No se descarga en Instagram?</summary>Abre el menú de Instagram y elige «Abrir en el navegador». La sesión no se transfiere. Guarda antes un enlace privado si necesitas recuperar tus respuestas.<button className="light" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+path);tell("Enlace público copiado, sin tus respuestas.")}catch{tell(location.origin+path)}}}>Copiar enlace público</button></details></>;
 const offerText=<section className="ipOffer"><h3>¿Qué te llevas de la primera conversación?</h3><p>{callOffer}</p><p><small>{callScope}</small></p></section>;
 return <div className="studio ipFlow">
 <header><a href="/" aria-label="Gc · Gestiona con Cristian · Salir">Gc · Gestiona con Cristian</a><a href="/?view=privacy" target="_blank" rel="noopener">Privacidad ↗</a></header>
 <section className="ipCard">
 <small role="status">PUNTO DE PARTIDA · {restore?"RECUPERAR":step===7?"CIERRE":step===5?"RESUMEN":("PASO "+(step===6?6:step+1)+" DE 6")}</small>
 {step<7&&!restore&&<progress aria-label="Avance" max={6} value={Math.min(step+1,6)}/>}
 <h1 tabIndex={-1} ref={title}>{restore?"Retoma tu caso":step===7&&!result?"Punto de partida":titles[step]}</h1>
 {restore?<><p>Este enlace personal se usa una sola vez. Al continuar recuperarás las respuestas en esta pestaña.</p><button disabled={busy} onClick={recover}>Continuar mi caso</button><a href={path}>Empezar de nuevo</a></>:step===7?result?<><p>Recibí tu caso <b>{result.ref}</b>. Te responderé en un máximo de tres días hábiles. Aún no tienes una cita confirmada.</p><p>Para aprovechar nuestra videollamada, piensa en una situación reciente y en la decisión que te gustaría aclarar. No necesitas preparar una presentación.</p>
 {result.copy?<p>El servicio de correo aceptó tu copia. Revisa también el correo no deseado.</p>:<><p>Tu caso llegó, pero no pude confirmar la copia.</p><button disabled={busy} onClick={async()=>{wait(true);try{complete(await call(retry.current),retry.current)}catch{tell("No pude reenviar la copia. Conserva tu PDF.")}finally{wait(false)}}}>Reintentar mi copia</button></>}
 {result.next[1]==="/agenda"?<button onClick={()=>{try{sessionStorage.setItem("gc-case",result.ref)}catch{}book(true)}}>Elegir horario con mi referencia</button>:<a className="pill" href={result.next[1]}>{result.next[0]} ↗</a>}
 <a href="/agenda" onClick={()=>{try{sessionStorage.removeItem("gc-case")}catch{}}}>Consultar agenda sin vincular</a>
 {summary()}</>:<><p>Para proteger los datos, esta página no conserva el resumen tras una recarga.</p><a href={path}>Volver al inicio del formulario</a></>:<form noValidate onSubmit={next}><fieldset disabled={busy}>
 {step===0&&<><p>Cuéntame qué está pasando. Puedes descargar un resumen sin dar tu correo y decidir después si quieres conversar conmigo.</p><details><summary>¿Cómo puedo ayudarte en 30 minutos?</summary>{offerText}</details>{group("kind","Elige lo que mejor describa tu situación",Object.fromEntries(Object.entries(routes).map(([k,v])=>[k,v[0]])))}</>}
 {step===1&&<>{group("profile","¿Cuál es tu perfil?")}{select("stage","Etapa actual",stages(d))}{d.profile==="Empresa"&&select("size","¿Cuántas personas integran la empresa?")}</>}
 {step===2&&<>{area("story",routes[d.kind][1])}{group("decision","¿Quién toma la decisión?")}</>}
 {step===3&&group("loss",d.kind==="idea"?"¿Qué te preocupa perder? Marca una o varias.":"¿Qué notas que se pierde? Marca una o varias.",options.loss,true)}
 {step===4&&<>{d.goal!==unknownGoal&&area("goal","¿Qué resultado esperas?")}<label className="ipCheck"><input type="checkbox" checked={d.goal===unknownGoal} onChange={e=>change("goal",e.target.checked?unknownGoal:"")}/>{unknownGoal}</label>{select("term","¿Cuándo esperas decidir?")}<details><summary>Añadir más detalle · opcional</summary>{select("urgency","Urgencia")}{select("impact","Impacto")}{select("budget","Inversión para el acompañamiento completo · COP")}{area("extra","¿Qué más debería saber?",600)}</details></>}
 {step===5&&<>{summary()}<details><summary>Revisar mis respuestas</summary>{[d.size,d.decision,d.term,d.urgency,d.impact,d.budget,d.extra].filter(Boolean).map((v,i)=><p key={i}>{v}</p>)}<button type="button" onClick={()=>move(0,true)}>Editar respuestas</button></details>{offerText}<p>Este resumen recoge lo que me contaste. Revisaré tu caso personalmente si decides compartirlo.</p></>}
 {step===6&&<><p><b>Videollamada inicial · 30 minutos sin costo</b></p><p>Te responderé en un máximo de tres días hábiles. Verifica tu correo para recibir una copia.</p>
 <label>Nombre<input {...attrs("name")} autoComplete="name" value={d.name||""} maxLength={80} onChange={e=>change("name",e.target.value)}/>{issue("name")}</label>
 <label>WhatsApp con prefijo de país · opcional<input {...attrs("phone")} type="tel" autoComplete="tel" placeholder="+57…" value={d.phone||""} onChange={e=>change("phone",e.target.value.replace(/[ ()-]/g,""))}/>{issue("phone")}</label>
 {d.phone&&<label className="ipCheck"><input type="checkbox" checked={!!d.wa} onChange={e=>change("wa",e.target.checked)}/>Acepto que me contactes por WhatsApp sobre este caso.</label>}
 <Verification {...verifyProps}/></>}
 {Object.keys(errors).length>0&&<p role="alert">{Object.values(errors)[0]}</p>}
 {!resume&&<div className="ipActions">{step>0&&<button type="button" className="light" onClick={()=>move(step-1,true)}>Atrás</button>}{step<6&&<button type="submit">{step===0?"Empezar":step===4?"Ver mi resumen":step===5?"Quiero compartir mi caso":"Continuar"} →</button>}</div>}
 </fieldset></form>}
 {step<7&&!restore&&<div className="ipDraft"><small>{memory?"Esta pestaña no permite guardar. Si recargas perderás el avance.":"Avance en esta pestaña hasta 24 h. Si la cierras, podrías perderlo."}</small>
 {step>=1&&step<=5&&<><button className="light" disabled={busy} onClick={()=>{toggle(!resume);tell("")}}>{resume?"Cancelar":link?"Actualizar copia":"Retomar en otro dispositivo"}</button>
 {resume&&<><p>Recibirás un enlace personal de un solo uso, válido por 24 horas. Solo se guarda lo que hayas escrito hasta ahora.</p><Verification {...verifyProps} resume/></>}</>}
 <button className="light" disabled={busy} onClick={clear}>Borrar avance</button></div>}
 {notice&&<p role="status">{notice}</p>}</section>{booking&&agenda}<Cookies/></div>
}

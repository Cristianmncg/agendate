import React,{useState,useEffect} from "react";
import {supabase as db} from "./lib/supabaseClient";
import {ShieldCheck,Mail} from "lucide-react";
const key="gc-consent-20261227";
function choice(){try{return localStorage.getItem(key)}catch{return "no"}}
export const analytics=()=>choice()==="yes";
export function Cookies(){
 const [value,set]=useState(choice),[open,show]=useState(false);
 function choose(yes){
  const next=yes?"yes":"no";
  try{localStorage.setItem(key,next);if(!yes){localStorage.removeItem("gc-month");for(const k of Object.keys(sessionStorage))if(k.startsWith("agendate_viewed_event_")||k.startsWith("gc-channel"))sessionStorage.removeItem(k)}}catch{}
  set(next);show(false);if(yes)window.dispatchEvent(new Event("gc-analytics"));
 }
 return <><button className="gcCookieLink" onClick={()=>show(true)}>Configurar cookies</button>
 {(!value||open)&&<aside className="gcConsent" aria-label="Preferencias de privacidad">
 <strong>Tu privacidad</strong><p>Usamos almacenamiento para iniciar sesión, recordar tus ajustes y guardar el progreso. Con tu permiso contamos visitas, lecturas, descargas, origen de campañas y avance de Punto de partida. Puedes cambiar tu decisión en el pie de página. <a href="/?view=privacy#cookies">Más información</a></p>
 {value&&<p>Analítica opcional · {value==="yes"?"activada":"desactivada"}</p>}
 <div><button onClick={()=>choose(false)}>Solo necesarias</button><button onClick={()=>choose(true)}>Aceptar analítica</button></div>
 </aside>}</>
}
function Preferences({target=null,showToast}){
 const [p,set]=useState(null),[busy,wait]=useState(false),[error,fail]=useState("");
 async function change(op){
  wait(true);fail("");
  const {data,error}=await db.rpc("communication_settings",{op,target});
  if(error)fail("No se pudo consultar o actualizar la preferencia.");else{set(data);if(op!=="read")showToast("Preferencias actualizadas.")}
  wait(false)
 }
 useEffect(()=>{change("read")},[target]);
 return <section className="paper"><h3>Comunicaciones</h3>
 {error&&<p role="alert">{error}</p>}
 {p&&<><p><Mail size={16}/> Boletín de eventos · {p.newsletter?"Suscripción confirmada":"Sin suscripción confirmada"}</p>
 <button className="light" disabled={busy} onClick={()=>change("unsubscribe")}>Cancelar boletín y altas pendientes</button>
 <p>Invitaciones y recordatorios por correo · {p.reminders?"Permitidos":"Desactivados"}</p>
 {(!target||p.reminders)&&<button disabled={busy} className="light" onClick={()=>change(p.reminders?"mute":"resume")}>{p.reminders?"Desactivar recordatorios e invitaciones":"Volver a recibir avisos por correo"}</button>}
 {target&&p.internal!=null&&<><p>Avisos internos · {p.internal?"Activados":"Desactivados"}</p>{p.internal&&<button disabled={busy} className="light" onClick={()=>change("stop_internal")}>Desactivar avisos internos</button>}</>}
 <p>Seguirás recibiendo los comprobantes, boletos, cambios de cita y mensajes de seguridad necesarios para los servicios solicitados. Los mensajes ya en envío podrían llegar.</p></>}</section>
}
function Requests({admin=false,showToast}){
 const [list,set]=useState([]),[busy,wait]=useState(false),[error,fail]=useState("");
 async function load(){
  let q=db.from("data_requests").select("*").order("created_at",{ascending:false});
  if(!admin){const {data}=await db.auth.getUser();if(!data.user)return;q=q.eq("member",data.user.id)}
  const r=await q;fail(r.error?"No se pudieron cargar las solicitudes.":"");set(r.data||[])
 }
 useEffect(()=>{load()},[admin]);
 async function save(e,id){
  e.preventDefault();const form=e.currentTarget,d=Object.fromEntries(new FormData(form));wait(true);
  const {error}=await (id?db.from("data_requests").update(d).eq("id",id):db.from("data_requests").insert(d));
  wait(false);if(error)return showToast(error.message,"error");
  if(!id)form.reset();showToast(id?"Estado actualizado.":"Solicitud recibida. Consulta la respuesta aquí.");load()
 }
 return <section><h2>Solicitudes de privacidad</h2>{!admin?<form className="paper" onSubmit={e=>save(e)}>
 <label>¿Qué necesitas?<select name="kind">{["Consulta","Corrección","Supresión","Revocación","Prueba de autorización","Reclamo"].map(k=><option key={k}>{k}</option>)}</select></label>
 <label>Identifica el registro y describe tu solicitud. Evita adjuntar datos sensibles.<textarea name="message" required minLength={5} maxLength={1500}/></label>
 <p>Usaremos tu cuenta, correo y mensaje para atender la solicitud. La respuesta aparecerá en esta sección.</p><button disabled={busy}>Enviar solicitud</button></form>:<p>Verifica la identidad y ejecuta la acción correspondiente antes de cerrar el caso. Cambiar el estado no borra registros. La respuesta queda visible para el titular en Mi espacio.</p>}
 {error&&<p role="alert">{error}</p>}{list.map(r=><details className="paper" key={r.id}><summary>{r.kind} · {r.status} · {new Date(r.created_at).toLocaleDateString("es-CO")} · {r.id.slice(0,8)}</summary>
 <p>{r.email}</p><p>{r.message}</p>{admin?<form onSubmit={e=>save(e,r.id)}><label>Estado<select name="status" defaultValue={r.status}>{["Recibida","En trámite","Requiere información","Atendida"].map(k=><option key={k}>{k}</option>)}</select></label><label>Respuesta al titular<textarea name="reply" maxLength={2000} defaultValue={r.reply||""} required/></label><button disabled={busy}>Guardar respuesta</button></form>:<p>{r.reply}</p>}</details>)}</section>
}
export function PrivacyAdmin({showToast}){
 const [target,set]=useState("");
 return <><h1>Privacidad y bajas</h1><p><a href="/?view=retention">Plazos de conservación, revisiones y seguridad →</a></p><form className="paper" onSubmit={e=>{e.preventDefault();set(e.currentTarget.elements.address.value.trim().toLowerCase())}}><label>Correo del titular que solicita la baja<input name="address" type="email" required maxLength={254}/></label><button>Consultar preferencias</button></form>
 {target&&<><strong>{target}</strong><Preferences key={target} target={target} showToast={showToast}/></>}
 <Requests admin showToast={showToast}/></>
}
export function MemberPrivacy({showToast}){return <><Preferences showToast={showToast}/><p>Para cambiar los avisos internos, abre Perfil.</p><Requests showToast={showToast}/></>}
export function Unsubscribe({showToast}){
 const kind=new URLSearchParams(location.search).get("kind");
 const confirm=kind==="confirm",reminders=kind==="reminders";
 const [done,set]=useState(false),[busy,wait]=useState(false);
 async function change(){
  const code=location.hash.slice(1);
  if(!/^[a-f0-9-]{36}$/i.test(code))return showToast("Abre el enlace completo de tu correo.","error");
  wait(true);
  const {error}=await db.rpc(confirm?"confirm_news":reminders?"stop_reminders":"stop_newsletter",{code});
  wait(false);if(error)return showToast("El enlace no está disponible. Solicita uno nuevo o contacta con Privacidad.","error");
  history.replaceState(null,"",location.pathname+location.search);set(true)
 }
 return <div className="paper"><h2>{reminders?"Invitaciones y recordatorios":"Boletín de eventos"}</h2>
 {done?<p>{confirm?"Suscripción confirmada.":"Solicitud de baja procesada."}</p>:<><p>{confirm?"Al confirmar autorizas recibir novedades de eventos en tu correo. Puedes cancelar en cualquier momento.":"La baja no modifica tus reservas ni tus inscripciones."}</p><button disabled={busy} onClick={change}>{confirm?"Confirmar suscripción":"Confirmar baja"}</button></>} <a href="/?view=privacy">Privacidad</a></div>
}
export function Privacy({brand}){
 const [info,set]=useState(null);
 const [terms,loadTerms]=useState([]);
 useEffect(()=>{db.rpc("public_retention_terms").then(({data})=>loadTerms(data||[]))},[]);
 useEffect(()=>{db.from("privacy_contact").select("*").single().then(({data})=>set(data||false))},[]);
 return <article className="paper reading gcLegal"><ShieldCheck/><h1>Privacidad y tratamiento de datos</h1>
 <small>Colombia · Vigente desde el 27 de diciembre de 2026</small>
 <p>Gestiona con Cristian es una marca personal. El responsable y encargado de atender tus solicitudes es la persona natural indicada aquí.</p>
 {info?<address><strong>{info.name}</strong><br/>{info.address}<br/><a href={"tel:+57"+info.phone}>+57 {info.phone}</a><br/><a href={"mailto:"+info.email}>{info.email}</a></address>:<p>{info===false?"No se cargaron los datos de contacto. Recarga la página o usa el enlace a Mi espacio.":"Consultando datos de contacto…"}</p>}
 <p><a href="/?view=member&tab=privacidad">Mis preferencias y solicitudes →</a></p>
 <h2>Qué usamos y para qué</h2>
 <ul><li>Cuenta, correo y datos técnicos de sesión para identificarte, controlar accesos, prevenir abusos y proteger la plataforma.</li>
 <li>Datos de contacto, disponibilidad, respuestas, asistencia y notas de seguimiento para coordinar citas y eventos, emitir boletos y certificados y atenderte por correo o WhatsApp. Agenda y Eventos tienen equipos con permisos diferenciados. Administración general puede relacionar registros por correo en el directorio.</li>
 <li>En eventos de terceros, revisa quién organiza y qué datos solicita. El organizador puede recibir datos de inscripción para gestionar el evento. Alojar una convocatoria no implica patrocinarla.</li>
 <li>Punto de partida mantiene el avance en esta pestaña hasta 24 horas. Solo si lo solicitas guardamos una copia temporal para retomar mediante enlace, con acceso por 24 horas y limpieza cada hora. Verificamos el correo antes de enviarte el enlace o el resumen. Si compartes tu caso, uso tus respuestas para preparar la conversación, priorizar el seguimiento y sugerir contenidos. Puedes pedir revisión personal. La clasificación no limita las reservas. Conservamos la referencia, constancia de autorización y seguimiento durante 90 días. Durante ese mismo plazo puedo guardar una ficha privada con tu nombre, correo, situación, meta y contexto de valor para preparar la entrevista, tomar notas y enviarte una hoja de ruta si la acordamos. Solo administración general puede abrir el expediente. Si publicamos tu hoja en Mi espacio, tu cuenta con correo verificado verá la meta, la etapa y la hoja compartida. Allí puedes guardar avances, opiniones privadas y cálculos voluntarios durante el mismo plazo. Puedes retirar el permiso de avisos de cada caso en Mi espacio → Consultoría. Conservamos hasta tres borradores anteriores y quince registros de cambios dentro de la ficha. El laboratorio guarda las comparaciones que elijas en esta pestaña hasta cerrarla o quitarlas. Con analítica autorizada contamos selecciones de calculadoras y el contenido que lleva al formulario, sin registrar tus cifras. Los documentos se generan al solicitarlos. El correo y los proveedores pueden conservar el informe. La reserva puede guardar su referencia. Con tu permiso medimos el recorrido durante 30 días, sin incluir tus textos ni datos de contacto en la analítica.</li>
 <li>En Comunidad se publican nombre y mensajes aprobados. Guardamos avances, evaluaciones, recursos guardados y certificados para tu aprendizaje. La verificación de certificados permite consultar el nombre y el logro con su código.</li>
 <li>El boletín requiere confirmación aparte. Puedes cancelar desde cada envío. Las bajas de invitaciones y recordatorios se gestionan por separado.</li></ul>
 <p>Los campos marcados como obligatorios son necesarios para el trámite indicado. Evita incluir información sensible. Responder sobre datos sensibles o de menores es facultativo. No envíes datos de menores por estos formularios sin consultar previamente al responsable.</p>
 <h2 id="cookies">Cookies y almacenamiento local</h2>
 <p>El navegador conserva la sesión, el tema, la barra lateral y las marcas de retos hasta cerrar sesión, modificarlos o borrar datos del sitio, según el caso. Los borradores y la referencia de diagnóstico usan almacenamiento de sesión. Cloudflare Turnstile trata señales técnicas para distinguir personas de automatizaciones.</p>
 <p>Si aceptas analítica, se guarda el mes de visita en este dispositivo y se cuentan accesos a la portada, vistas de eventos durante la sesión, lecturas y descargas. Retirar el permiso detiene nuevos conteos opcionales en este navegador. No deshace estadísticas agregadas anteriores. Puedes borrar datos desde tu navegador y revisar la elección al pie de página.</p>
 <h2>Proveedores y conservación</h2>
 <p>Supabase aloja cuentas, datos y archivos. Vercel sirve la web, Resend entrega correos y Cloudflare ayuda a controlar el abuso. Pueden procesar información fuera de Colombia. Al abrir WhatsApp, calendarios, videos o enlaces externos se aplican también las políticas de esos proveedores.</p>
 <p>Las bases de datos se mantienen mientras sean necesarias para las finalidades indicadas y las obligaciones legales o contractuales aplicables. Se revisarán los registros para suprimirlos o anonimizarlos al agotarse su finalidad. Se conserva evidencia de autorizaciones y bajas para respetar tus elecciones y atender reclamos. Las copias de seguridad pueden tener ciclos distintos.</p>
 <details><summary>Plazos actuales de revisión</summary><p>Son puntos de revisión en días calendario. Pueden acortarse si la finalidad termina antes o ampliarse por un motivo documentado. No equivalen a un borrado automático.</p>{terms.map(t=><p key={t.label}><strong>{t.label} · {t.days} días</strong><br/>{t.basis}</p>)}{!terms.length&&<p>Consulta los plazos con el responsable.</p>}</details><h2>Derechos y procedimiento</h2>
 <p>Puedes consultar gratis tus datos, conocer su uso, pedir prueba de autorización, actualizar, corregir, revocar o solicitar supresión, salvo deber de conservación. Escribe al correo o dirección indicados, incluso sin cuenta. Incluye nombre, medio de respuesta, registro, hechos, petición y soportes pertinentes. Podremos verificar tu identidad o representación antes de entregar o modificar información.</p>
 <p>Consultas en hasta 10 días hábiles desde su recepción, prorrogables por 5. Reclamos en hasta 15 días hábiles contados desde el día siguiente a su recepción, prorrogables por 8. Se informarán el motivo y la fecha de respuesta antes de vencer el término. Si el reclamo está incompleto se pedirá subsanación en 5 días. Tras dos meses sin subsanar se entenderá desistido. Una vez completo se registrará el reclamo en trámite en un máximo de dos días hábiles.</p>
 <p>Agotado el trámite ante el responsable o encargado puedes acudir a la <a href="https://www.sic.gov.co/">Superintendencia de Industria y Comercio</a>. Aplican la Ley 1581 de 2012 y el Decreto 1074 de 2015. Los cambios sustanciales se comunicarán antes de su aplicación y se pedirá nueva autorización cuando corresponda.</p>
 <p style={{whiteSpace:"pre-wrap"}}>{brand.privacy}</p></article>
}
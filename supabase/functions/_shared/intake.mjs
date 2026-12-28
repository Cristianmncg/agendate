export const routes={
 idea:["Una idea","¿Qué necesidad observaste y cómo se resuelve hoy?",["Exploración","Conversaciones","Prototipo","Primeras ventas"]],
 proceso:["Un proceso","¿Cómo se hace el trabajo y en qué momento se complica?",["Sin documentar","Documentado","En uso","En mejora"]],
 proyecto:["Un proyecto","¿Qué quieres entregar y qué condiciona el avance?",["Definición","Planificación","Ejecución","Cierre"]],
 problema:["Un problema","¿Qué pasó la última vez y a quién afectó?",["Aislado","Recurrente","En investigación","Solución en prueba"]],
 explorar:["Aún no lo tengo claro","Piensa en algo reciente. ¿Qué esperabas que pasara y qué ocurrió?",["Algo cambió","Percibo una dificultad","Quiero explorar"]]
};
export const unsure="Aún no lo sé",unknownGoal="Quiero aclararlo con Cristian";
export const options={
 profile:["Emprendimiento","Empresa","Marca personal","Organización social o cultural","Iniciativa individual sin actividad comercial"],
 size:["1 a 9","10 a 49","50 a 249","250 o más",unsure],
 decision:["Yo decido","Decido con otras personas","Solo estoy explorando"],
 loss:["Tiempo","Dinero","Clientes","Calidad","Motivación del equipo","Reputación o confianza","Impacto en la comunidad","No lo sé"],
 term:["Hasta un mes","Más de uno y hasta tres meses","Más de tres meses","Sin fecha"],
 urgency:["Alta","Baja",unsure],impact:["Alto","Bajo",unsure],
 budget:["Menos de 500 000","500 000 a menos de 2 millones","2 a menos de 10 millones","10 millones o más","Sin presupuesto definido","Prefiero hablarlo"]
};
export const stages=d=>[...(routes[d.kind]?.[2]||[]),unsure];
const text=(v,n)=>typeof v==="string"&&!!v.trim()&&v.length<=n;
export const emailOK=v=>text(v,254)&&/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(v);
export const fields=["kind","profile","size","stage","story","decision","loss","term","goal","urgency","impact","budget","extra"];
export function draft(d){return Object.fromEntries(fields.filter(k=>d[k]!=null&&d[k]!=="").map(k=>[k,d[k]]))}
export function invalid(d){
 const e={};
 if(typeof d.kind!=="string"||!Object.hasOwn(routes,d.kind))e.kind="Elige un reto o la opción para explorar.";
 if(!options.profile.includes(d.profile))e.profile="Selecciona tu perfil.";
 if(!stages(d).includes(d.stage))e.stage="Indica la etapa.";
 if(d.profile==="Empresa"&&!options.size.includes(d.size))e.size="Elige el tamaño aproximado.";
 if(!text(d.story,400))e.story="Describe tu situación en hasta 400 caracteres.";
 if(!options.decision.includes(d.decision))e.decision="Selecciona quién decide.";
 if(!Array.isArray(d.loss)||!d.loss.length||new Set(d.loss).size!==d.loss.length||d.loss.some(x=>!options.loss.includes(x))||d.loss.includes("No lo sé")&&d.loss.length>1)e.loss="Elige una opción o varias pérdidas de valor.";
 if(!text(d.goal,400))e.goal="Indica una meta o elige aclararla conmigo.";
 if(!options.term.includes(d.term))e.term="Elige el plazo o indica que no hay fecha.";
 for(const k of ["urgency","impact","budget"])if(d[k]&&!options[k].includes(d[k]))e[k]="Revisa esta opción.";
 if(d.extra&&!text(d.extra,600))e.extra="Usa hasta 600 caracteres.";
 if(!text(d.name,80)||/[\r\n]/.test(d.name))e.name="Escribe tu nombre.";
 if(!emailOK(d.email))e.email="Revisa tu correo.";
 if(d.phone&&(!/^\+[1-9]\d{7,14}$/.test(d.phone)||d.wa!==true))e.phone="Incluye el prefijo internacional y autoriza WhatsApp o deja el número vacío.";
 if(d.consent!==true)e.consent="Autoriza el tratamiento para compartir tu caso.";
 return e;
}
export const pages=[["kind"],["profile","stage","size"],["story","decision"],["loss"],["goal","term","urgency","impact","budget","extra"],[],["name","email","phone","consent"]];
export function grade(d){
 const signals=[["Urgencia","urgency",1],["Impacto","impact",1],["Decisión","decision",2],["Plazo","term",2],["Inversión","budget",0]].map(([label,key,n])=>{
 const i=options[key].indexOf(d[key]);
 const points=i<0||i>=({urgency:2,impact:2,decision:3,term:3,budget:4})[key]?null:(key==="budget"?i>=2:i<n)?2:0;
 return {label,points,value:d[key]||"Sin respuesta"}
 });
 const min=signals.reduce((a,b)=>a+(b.points||0),0),max=min+2*signals.filter(s=>s.points===null).length;
 const band=v=>v>=8?"Caliente":v>=4?"Tibio":"Frío";
 return {min,max,signals,band:band(min)===band(max)?band(min):"Por confirmar"};
}
export function brief(d){
 const q={idea:"¿Qué te ha sorprendido al hablar con posibles clientes?",proceso:"¿Qué suele ocurrir antes y después de ese momento?",proyecto:"¿Quién espera el resultado y cómo sabrá si le sirve?",problema:"¿Cuándo no ocurre y qué cambia en esos casos?",explorar:"¿Qué diferencia notas entre un buen día y uno difícil?"};
 return {...draft(d),intent:routes[d.kind][0],question:q[d.kind],priority:"Decisión: "+d.decision,people:"¿Quién más vive esta situación y cómo la describiría?",decision:"¿Qué te gustaría conservar aunque cambiara el resultado?",support:"Quiero entender contigo qué ocurre, qué valor está en juego y qué restricciones existen antes de plantear alternativas.",outcome:"Aclarar la decisión pendiente y qué información hace falta para estudiarla.",bring:"Puedes traer un ejemplo reciente, sin datos sensibles ni nombres de terceros."};
}

export const callOffer="En 30 minutos por videollamada, revisaremos un ejemplo de tu negocio o proyecto. Te ayudaré a distinguir lo que observas de lo que aún falta entender y a elegir qué decisión conviene abordar primero. Al cerrar, acordaremos un próximo paso que puedas explicar a tu equipo o llevar a la práctica.";
export const callScope="La primera conversación es gratuita y sin compromiso. Si necesitas una hoja de ruta, una auditoría o un diagnóstico en profundidad, primero estudiaré el caso y acordaremos el alcance por separado.";

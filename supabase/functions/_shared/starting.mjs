export const profiles={
 founder:["Emprendimiento","¿Quién usa o compraría lo que ofreces?","Distinguir entre quien usa y quien paga."],
 company:["Empresa","¿Qué área se ve afectada y quién puede aprobar cambios?","Identificar quién decide y qué áreas deben participar."],
 solo:["Proyecto personal","¿A quién quieres ayudar y cuánto tiempo puedes dedicarle?","Ajustar el alcance al tiempo disponible."]
};
export const paths={
 idea:["Una idea","¿Qué necesidad observaste y cómo la resuelven hoy?","¿Qué señales de interés tienes?","Reconstruir la última vez que alguien tuvo esa necesidad.","Elegir una hipótesis y probarla con una conversación o un prototipo.",["Por explorar","Conversaciones","Prototipo","Primeras ventas"]],
 process:["Un proceso","Describe el recorrido desde el inicio hasta el resultado.","¿Dónde se pierde más tiempo o calidad?","Recorrer un caso real y ubicar esperas, retrabajos y responsables.","Medir un ciclo y probar un cambio pequeño en el punto más lento.",["Sin documentar","Documentado","En uso","En mejora"]],
 project:["Un proyecto","¿Cuál es el próximo entregable y de qué depende?","¿Qué hito está en riesgo?","Separar alcance, dependencias y decisiones pendientes.","Acordar el próximo entregable, su responsable y un criterio de aceptación.",["Definición","Planificación","Ejecución","Cierre"]],
 problem:["Un problema","¿Qué pasó la última vez y a quién afectó?","¿Qué has intentado y qué ocurrió?","Separar los hechos de las hipótesis sobre la causa.","Escoger una causa comprobable y definir una prueba de bajo riesgo.",["Caso aislado","Recurrente","En investigación","Solución en prueba"]]
};
export const intents={
 validate:["Validar una decisión","¿Qué alternativa estás considerando?","Comparar alternativas. ¿Qué evidencia cambiaría la decisión?"],
 plan:["Organizar próximos pasos","¿Qué recursos o limitaciones debemos considerar?","Ordenar acciones por impacto, esfuerzo y dependencia."],
 unblock:["Resolver un bloqueo","¿Qué te impide avanzar ahora mismo?","Identificar la decisión mínima que permitiría retomar el trabajo."],
 improve:["Mejorar resultados","¿Cómo mides el resultado actual?","Comparar el valor actual con la meta y elegir un indicador."]
};
export function questions(d){
 return [
 [["profile","¿Desde dónde nos escribes?",profiles],["kind","¿Qué quieres trabajar?",paths]],
 [["stage","¿En qué punto estás?",Object.fromEntries((paths[d.kind]?.[5]||[]).map(x=>[x,[x]]))],["context",profiles[d.profile]?.[1]],["case",paths[d.kind]?.[1]]],
 [["intent","¿Qué te gustaría conseguir?",intents],["detail",paths[d.kind]?.[2]],["focus",intents[d.intent]?.[1]],["goal","¿Qué resultado concreto esperas y para cuándo?"]],
 [["name","Tu nombre"],["email","Tu correo de contacto"]]
 ];
}
export function validate(d){
 if(!d||typeof d!=="object"||d.consent!==true)return false;
 if(d.extra!==undefined&&(typeof d.extra!=="string"||d.extra.length>600))return false;
 if((d.urgency!==undefined&&!["Alta","Baja"].includes(d.urgency))||(d.impact!==undefined&&!["Alto","Bajo"].includes(d.impact)))return false;
 for(const [key,label,options] of questions(d).flat()){
  const v=d[key];
  if(!label||typeof v!=="string"||!v.trim()||v.length>(key==="name"?80:key==="email"?254:600))return false;
  if(options&&!Object.hasOwn(options,v))return false;
  if(["email","name"].includes(key)&&/[\r\n]/.test(v))return false;
 }
 return /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(d.email);
}

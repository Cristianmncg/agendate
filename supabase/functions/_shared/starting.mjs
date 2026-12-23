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
 if((d.urgency!==undefined&&!["Alta","Baja"].includes(d.urgency))||(d.impact!==undefined&&!["Alto","Bajo"].includes(d.impact)))return false;
 for(const [key,label,options] of questions(d).flat()){
  const v=d[key];
  if(!label||typeof v!=="string"||!v.trim()||v.length>(key==="name"?80:key==="email"?254:600))return false;
  if(options&&!Object.hasOwn(options,v))return false;
  if(["email","name"].includes(key)&&/[\r\n]/.test(v))return false;
 }
 return /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(d.email);
}
export function roadmap(d){
 const path=paths[d.kind];
 return [
 ["00–05 min · Acordar el resultado","Confirmar la meta «"+d.goal+"». "+profiles[d.profile][2]],
 ["05–15 min · Entender el caso",path[3]+" Profundizar en «"+d.detail+"»."],
 ["15–25 min · Decidir",intents[d.intent][2]+" Considerar «"+d.focus+"»."],
 ["25–30 min · Cerrar",path[4]+" Definir quién lo hará, fecha de revisión y evidencia de avance."]
 ];
}
export function priority(d){
 if(!d.urgency||!d.impact)return "Por definir en la entrevista";
 return d.urgency==="Alta"?(d.impact==="Alto"?"Intervenir primero":"Resolver o delegar pronto"):(d.impact==="Alto"?"Planificar con responsables":"Observar y revisar");
}
export function report(d){
 if(!validate(d))throw Error("Invalid form");
 return ["PUNTO DE PARTIDA · "+paths[d.kind][0]+" · "+d.stage,d.name+" · "+d.email,
 "PRIORIDAD SUGERIDA · "+priority(d)+" · Urgencia: "+(d.urgency||"sin indicar")+" · Impacto: "+(d.impact||"sin indicar"),
 "GUÍA DE ENTREVISTA · 30 MINUTOS",...roadmap(d).map(([t,p])=>t+"\n"+p),
 "RESPUESTAS DEL VISITANTE · Información declarada, sin verificar",
 ...questions(d).slice(0,3).flat().map(([key,label,opts])=>label+"\n"+(opts?opts[d[key]][0]:d[key])),
 "Autorizó el envío y contacto para preparar la conversación."].join("\n\n");
}

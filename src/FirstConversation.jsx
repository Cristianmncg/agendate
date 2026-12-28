import React,{useState} from "react";
import "./conversation.css";

const examples=[
 ["problema","Me preguntan el precio y desaparecen","¿Tendré que cobrar menos?","Antes de tocar el precio, revisemos la última conversación. ¿Qué quería resolver esa persona? ¿Qué sabía de tu oferta cuando le diste la cifra?","Podríamos probar otra forma de explicar qué incluye tu oferta y comparar cuántas personas dan el siguiente paso sin bajar el precio."],
 ["idea","A todos les gusta mi idea, pero nadie se decide","¿Vale la pena invertir en esto?","Pensemos en la última vez que alguien tuvo el problema que quieres resolver. ¿Cómo salió del paso? ¿Qué le costó hacerlo así?","Podríamos ofrecer una versión sencilla a tres personas y observar quién se compromete a probarla antes de construirla completa."],
 ["proceso","Vendo más y me queda lo mismo","¿Me conviene aceptar más pedidos?","Tomemos dos pedidos recientes. ¿Cuánto quedó de cada uno después de materiales, entregas y comisiones? ¿Cuántas horas te llevó atenderlos?","Podríamos comparar cuánto te deja cada pedido por hora de trabajo y elegir cuál conviene impulsar."],
 ["explorar","Sé que algo no funciona, pero no sé qué","¿Por dónde empiezo?","Cuéntame un momento de esta semana en que algo salió distinto de lo que esperabas. Reconstruyamos qué pasó y qué parte sí puedes cambiar.","Podríamos elegir una tarea que se repite, registrar cuándo se atasca y comprobar si cambiar un solo paso te ahorra tiempo."]
];

export default function FirstConversation(){
 const [active,select]=useState(0);
 const [kind,,question,approach,trial]=examples[active];
 return <section className="firstTalk" id="primera-conversacion" tabIndex={-1} aria-labelledby="talkTitle">
 <h2 id="talkTitle">¿Qué te está pasando?</h2>
 <div className="talkGrid"><div role="group" aria-label="Elige una situación para ver cómo la abordaríamos">
 {examples.map(([key,label],i)=><button key={key} aria-pressed={i===active} aria-controls="talkExample" onClick={()=>select(i)}><span>{label}</span><span aria-hidden="true">{active===i?"●":"→"}</span></button>)}
 </div><article id="talkExample" aria-live="polite" aria-atomic="true"><small>ASÍ LO TRABAJARÍAMOS · EJEMPLO</small><h3>{question}</h3><p>{approach}</p><p>{trial}</p>
 <a href={"/punto-de-partida?reto="+kind}>Preparar mi caso ↗</a><p>Si compartes tu caso, lo leo y te respondo en un máximo de tres días hábiles.</p></article></div>
 <div className="talkInvite"><div><h3>¿Lo revisamos juntos?</h3><p>Trae un ejemplo de lo que intentaste y qué pasó. En la primera videollamada elegimos qué probar, cómo medirlo y cuándo revisar si funcionó.</p><strong>30 minutos · Sin costo ni compromiso</strong></div><a href="/agenda">Elegir un horario ↗</a></div>
 </section>
}

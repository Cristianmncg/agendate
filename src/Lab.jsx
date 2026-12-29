import {Cash,DecisionPair} from "./ValueSuite";
import {Finance} from "./Finance.jsx";
import React,{useState} from "react";
import {Contribution} from "./Contribution";
import "./lab.css";

const prompts=[
 "¿Qué tarea te toca repetir y qué información te habría evitado hacerla dos veces?",
 "¿Cuándo fue la última vez que alguien pagó por resolver el problema que te interesa?",
 "¿Qué prometes al vender y en qué momento comprueba el cliente si cumpliste?",
 "Si mañana recibieras el doble de pedidos, ¿qué se atascaría primero?",
 "¿Qué actividad dejarías de hacer durante una semana para ver si alguien la extraña?",
 "¿Qué pregunta te hacen siempre antes de comprar? ¿Cómo la responderías con una demostración?",
 "¿Qué costo descubriste después de entregar tu primer pedido?",
 "¿Qué decisión cambiaste al escuchar a alguien que prefirió otra alternativa?"
];
export function Weekly({link=false}){
 const week=Math.floor((Date.now()-Date.UTC(2024,0,1,5))/604800000);
 return <aside className="weeklyValue"><small>Pregunta de la semana</small><h2>{prompts[week%prompts.length]}</h2>
 {link?<a href="/comunidad">Responder en Comunidad →</a>:<p>Comparte tu experiencia en el formulario. Puedes empezar con «Esta semana me pasó…».</p>}</aside>
}
const routes={
 idea:{label:"Tengo una idea",goal:"¿Quién tiene este problema hoy?",intro:"Elige a alguien que haya vivido el problema. Esta semana vas a reconstruir cómo lo resolvió antes de ofrecerle tu idea.",reading:2,steps:[
 "Describe una situación concreta. Cambia «personas ocupadas» por «quien sale de turno y encuentra la cafetería cerrada».",
 "Encuentra a tres personas que hayan pasado por esa situación recientemente.",
 "Pregunta a la primera qué hizo la última vez. Anota sus palabras sin presentar tu solución.",
 "Habla con las otras dos. ¿Cuánto tiempo o dinero les costó resolverlo?",
 "Compara las tres historias. Señala qué se repite y qué contradice tu idea.",
 "Propón una prueba pequeña, como reservar un almuerzo para el siguiente turno. Registra la respuesta.",
 "Decide si vas a probar, cambiar de público o investigar más. Escribe la evidencia que te llevó a elegir."
 ]},
 negocio:{label:"Ya tengo un negocio",goal:"¿En qué paso se pierde valor?",intro:"Sigue un pedido desde la primera conversación hasta la entrega. El reto es encontrar un cambio que puedas comprobar con el siguiente pedido.",reading:1,steps:[
 "Elige cinco pedidos recientes del mismo tipo. Anota qué prometiste y cuándo.",
 "Traza el recorrido de uno de ellos. Incluye las esperas entre personas.",
 "Marca los pasos que hubo que repetir en cada pedido y cuenta los minutos.",
 "Pregunta a quien recibió el trabajo qué dato faltó la primera vez.",
 "Prueba un ajuste en el siguiente pedido. Por ejemplo, confirma las medidas antes de cotizar.",
 "Compara el tiempo repetido con el promedio inicial. Revisa también si cumpliste la entrega.",
 "Decide si mantienes el ajuste. Si solo pudiste probarlo una vez, fija la fecha de la próxima revisión."
 ]}
};
const terms=[
 ["Propuesta de valor","El cambio que alguien espera al elegirte. En una lavandería cerca del aeropuerto puede ser recuperar la ropa antes del vuelo."],
 ["Cuello de botella","El paso que limita lo que puedes entregar. Si preparas 30 cajas por hora y solo puedes sellar 12, empieza por el sellado."],
 ["Margen de contribución","Lo que deja una venta para cubrir costos fijos y después generar utilidad. Si cobras $40.000 y el costo variable es $24.000, quedan $16.000."],
 ["Indicador de cumplimiento","La proporción de compromisos que cumpliste según lo acordado. Si entregaste a tiempo 9 de 12 pedidos, cumpliste el 75 %."],
 ["Costo de oportunidad","El valor de la mejor alternativa que descartas. Si usas el horno para una tanda extra, ¿qué otro pedido tendrías que aplazar?"]
];
function Challenge({route}){
 const key="gc-reto-1-"+route;
 const [mask,set]=useState(()=>{try{return Number(localStorage.getItem(key))&127}catch{return 0}});
 const [saved,save]=useState(true);
 const done=routes[route].steps.filter((_,i)=>mask&(1<<i)).length;
 function update(next){set(next);try{localStorage.setItem(key,next);save(true)}catch{save(false)}}
 return <section className="valueSteps"><small>Reto de siete días · {done} de 7</small>
 <progress value={done} max="7" aria-label="Días completados"/>
 {routes[route].steps.map((step,i)=><label key={i}><input type="checkbox" checked={!!(mask&(1<<i))} onChange={()=>update(mask^(1<<i))}/><b>Día {i+1}</b><span>{step}</span></label>)}
 <p role="status">{done===7?"Reto completo. Lleva tus conclusiones a Punto de partida.":saved?"Tus marcas se guardan en este navegador.":"El progreso solo estará disponible mientras sigas aquí."}</p>
 {done===7&&<button onClick={()=>update(0)}>Repetir el reto</button>}</section>
}
export function Lab({items,Tiles}){
 React.useEffect(()=>{if(location.hash==="#simulador")document.getElementById("simulador")?.scrollIntoView()},[]);
 const route=new URLSearchParams(location.search).get("ruta")==="negocio"?"negocio":"idea";
 const path=routes[route];
 const reading=items.find(x=>x.id==="c9a80402-d024-4828-8569-f0827843420"+path.reading);
 return <div className="studio valueLab">
 <small>Gestiona con Cristian / Herramientas</small><h1>Laboratorio de valor</h1>
 <nav aria-label="Elige tu ruta">{Object.entries(routes).map(([k,r])=><a key={k} aria-current={route===k?"page":undefined} href={"/laboratorio?ruta="+k}>{r.label}</a>)}</nav>
 <a href="#simulador">Explorar calculadoras de inversión, precios, costos y ventas ↓</a><div className="valueSpread"><div><h2>{path.goal}</h2><p>{path.intro}</p>
 {reading&&<p><a href={"/blog?item="+reading.id}>Lectura inicial · {reading.title} ↗</a></p>}
 <a href="/punto-de-partida">Preparar mi entrevista en Punto de partida →</a></div>
 <Challenge key={route} route={route}/></div>
 <a href="/observatorio">Observatorio del valor →</a><Finance/><Cash/><DecisionPair/><h2>Prueba tus números</h2><p>Simula un cambio de precio, volumen o costo por pedido. Compara cuánto queda para cubrir los gastos fijos.</p>
 <Contribution/>
 <a href="/recursos">Ver las guías y recursos →</a>
 <h2>Biblioteca de conceptos</h2>
 {terms.map(([name,example])=><details key={name}><summary>{name}</summary><p>{example}</p></details>)}
 {["Bitácora de Cristian","Radiografía de negocios"].map(category=>{
 const posts=items.filter(i=>i.kind==="post"&&i.category===category);
 return posts.length?<section key={category}><h2>{category}</h2><Tiles items={posts}/></section>:null
 })}
 <Weekly link/></div>
}
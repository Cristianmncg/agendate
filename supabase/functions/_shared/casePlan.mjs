import {paths,profiles,intents} from "./starting.mjs";
const lenses={
 idea:["¿Qué necesidad te hizo pensar en esta idea?","¿Qué descubriste al hablar con posibles clientes que no esperabas?","¿Qué parte de la experiencia sigue sin estar clara?","¿Qué pasó después de la primera compra?"],
 process:["¿Cómo se hace el trabajo cuando hay una excepción?","¿En qué coincide lo escrito con lo que sucede en la práctica?","¿Qué ocurre antes y después del punto que te preocupa?","¿Quién ha notado el cambio y cómo lo describe?"],
 project:["¿Qué tendría que cambiar para que valga la pena hacerlo?","¿Qué depende de decisiones que no controlas?","¿Qué ha cambiado desde que acordaron el alcance?","¿Qué ocurrió cuando entregaron el resultado?"],
 problem:["¿Qué fue distinto ese día?","¿En qué circunstancias no ocurre el problema?","¿Qué explicaciones siguen abiertas?","¿Qué más cambió mientras probabas la solución?"]
};
const support={
 idea:"Quiero entender qué esperan tus clientes y qué puedes ofrecerles de forma sostenible. Revisaremos dónde coinciden esas dos cosas y qué falta saber.",
 process:"Quiero recorrer contigo un caso real, desde la solicitud hasta la entrega. Así podremos distinguir lo que vive el cliente de lo que ocurre dentro del equipo.",
 project:"Revisaremos qué espera recibir cada parte y qué compromisos ya existen. Eso nos permitirá aclarar qué decisiones siguen abiertas.",
 problem:"Quiero escuchar cómo se manifiesta el problema y cuándo no ocurre. Revisaremos contigo qué sabemos y qué explicaciones aún habría que contrastar."
};
export function casePlan(d){
 const question=lenses[d.kind][paths[d.kind][5].indexOf(d.stage)];
 const people={company:"¿Quién vive esta situación de otra manera dentro o fuera del equipo?",founder:"¿Qué diría alguien que consideró tu oferta y eligió otra opción?",solo:"¿Qué necesitas preservar en tu forma de trabajar?"}[d.profile];
 const decision={validate:"¿Qué información te haría cambiar de opinión?",plan:"¿Qué compromiso previo condiciona tus próximos pasos?",unblock:"¿Qué decisión no puedes tomar todavía y de quién depende?",improve:"¿Qué sería importante conservar aunque mejore el resultado?"}[d.intent];
 const priority="Urgencia: "+(d.urgency||"sin precisar")+"   /   Impacto: "+(d.impact||"sin precisar");
 return {question,people,decision,priority,profile:profiles[d.profile][0],stage:d.stage,goal:d.goal,story:d.case,intent:intents[d.intent][0],support:support[d.kind],
 outcome:"Acordar qué decisión necesitas tomar y qué información nos falta antes de plantear opciones.",
 bring:"Si lo tienes a mano, trae un ejemplo que muestre lo que pasó. Puedes omitir nombres y datos confidenciales."};
}

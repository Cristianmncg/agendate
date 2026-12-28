import {paths,profiles,intents,priority} from "./starting.mjs";
const cases={
 idea:[
 ["¿Qué problema merece una solución?","Habla con alguien que haya vivido el problema. Pídele que te cuente la última vez que ocurrió y qué hizo para resolverlo.","Tiempo o dinero que ya dedica a resolverlo.","Si no recuerda un caso reciente, busca otro perfil antes de diseñar el producto."],
 ["¿Interés o intención de compra?","Vuelve a dos personas que mostraron interés. Hazles una propuesta concreta y pídeles una fecha para probarla.","Personas que acuerdan una prueba frente a las que solo dicen que les gusta.","Si nadie elige una fecha, pregunta qué les impide probarla."],
 ["¿El prototipo resuelve la tarea?","Pide a una persona que complete la tarea principal sin explicarle cómo. Anota el primer punto en que necesita ayuda.","Tareas completadas sin ayuda y punto de abandono.","Si varias personas se detienen en el mismo punto, corrígelo antes de añadir funciones."],
 ["¿Qué hace que alguien vuelva?","Compara una compra repetida con una venta que no se repitió. Pregunta qué pasó después de usar la oferta.","Recompras entre quienes ya tuvieron ocasión de volver.","Si compran por motivos distintos, separa los perfiles antes de cambiar el precio."]],
 process:[
 ["¿Dónde se detiene el trabajo?","Reconstruye un pedido terminado. Anota cada entrega, quién la recibió y cuánto tardó en retomarla.","Tiempo en espera frente a tiempo de trabajo.","Si la espera es mayor, revisa la entrega entre personas antes de exigir más velocidad."],
 ["¿Se sigue el proceso diseñado?","Compara el procedimiento escrito con el último caso real. Marca la primera diferencia y pregunta por qué ocurrió.","Pasos omitidos, repetidos o añadidos.","Si el desvío evita un error, revisa la regla antes de eliminarlo."],
 ["¿Dónde se repite el trabajo?","Toma los últimos cinco casos. Marca cuáles volvieron a una etapa anterior y qué información faltaba.","Casos devueltos sobre el total revisado.","Si se repite el mismo motivo, prueba una verificación justo antes de esa entrega."],
 ["¿La mejora llega al cliente?","Compara casos similares antes y después del cambio. Mide desde la solicitud hasta la entrega final.","Tiempo total de entrega y número de errores.","Si una etapa mejora y el tiempo total no cambia, revisa dónde se acumuló la espera."]],
 project:[
 ["¿Qué cuenta como terminado?","Escribe un ejemplo de la entrega mínima y otro que quedaría fuera. Contrástalos con quien recibe el trabajo.","Criterios de aceptación acordados y pendientes.","Si hay desacuerdo, resuelve primero el criterio que más cambia el alcance."],
 ["¿Qué dependencia mueve la fecha?","Parte de la fecha de entrega y retrocede hasta la primera tarea que necesita una decisión externa.","Días disponibles entre aprobación y entrega.","Si no hay margen, negocia el alcance antes de comprometer la fecha."],
 ["¿Qué impide entregar el siguiente hito?","Elige la tarea detenida que bloquea a más personas. Escribe qué decisión falta y quién puede tomarla.","Días de bloqueo y tareas que dependen de esa decisión.","Si el responsable no puede decidir a tiempo, plantea una entrega parcial verificable."],
 ["¿Se está usando lo que entregaste?","Pide al destinatario que muestre qué hace ahora de forma distinta con la entrega.","Personas que usan el resultado en una tarea real.","Si está entregado pero no se usa, identifica la primera barrera de adopción."]],
 problem:[
 ["¿Qué cambió cuando ocurrió el fallo?","Compara el caso afectado con otro que salió bien. Señala la primera diferencia observable.","Punto en que los dos casos empiezan a diferir.","Si solo tienes un ejemplo, documenta el siguiente antes de cambiar todo el proceso."],
 ["¿Qué tienen en común los fallos?","Clasifica los últimos casos por canal, momento o tipo de cliente. Incluye los que salieron bien.","Fallos por cada diez casos de cada grupo.","Si un grupo concentra más fallos en proporción, empieza la investigación allí."],
 ["¿Qué evidencia descartaría la causa?","Escribe la causa que sospechas y busca un caso en que esa condición estuvo presente sin provocar el fallo.","Casos que contradicen la explicación inicial.","Si encuentras una excepción, identifica qué protegió a ese caso."],
 ["¿La solución reduce el problema?","Compara dos grupos similares con y sin el cambio. Anota también cualquier efecto indeseado.","Frecuencia del fallo y coste de aplicar el cambio.","Si el fallo baja pero el coste aumenta, compara el ahorro con ese coste antes de ampliar la prueba."]]
};
const support={
 idea:"Te ayudaré a distinguir qué valora tu cliente y qué parte de tu oferta conviene probar antes de invertir más.",
 process:"Reconstruiremos el recorrido de una solicitud para ubicar dónde se pierde tiempo y qué cambio probar sin trasladar el problema a otro equipo.",
 project:"Aclararemos qué entrega tiene valor para quien la recibe y qué decisión puede desbloquearla.",
 problem:"Contrastaremos tu explicación con un caso que salió bien para separar una causa probable de un síntoma."
};
const outcome={validate:"Una comparación de las opciones y el criterio para elegir entre ellas.",plan:"Un orden de trabajo con una primera acción, un responsable y una fecha de revisión.",unblock:"Una decisión concreta, quién puede tomarla y qué información necesita.",improve:"Un indicador de partida, una meta y una prueba para saber si el cambio funciona."};
export function casePlan(d){
 const [question,action,metric,rule]=cases[d.kind][paths[d.kind][5].indexOf(d.stage)];
 const pacing=d.urgency==="Alta"?(d.impact==="Alto"?"Prioriza una prueba pequeña hoy. Antes de ampliarla, contrasta su efecto.":"Acota la tarea y decide quién puede resolverla esta semana."):(d.impact==="Alto"?"Reserva tiempo para reunir evidencia antes de comprometer recursos.":"Registra el próximo caso y revisa si el problema se repite.");
 const bring={company:"Trae un ejemplo sin datos personales y confirma quién puede aprobar un cambio.",founder:"Trae la última conversación con un posible cliente. Distingue quién usa la oferta y quién paga.",solo:"Trae una muestra de tu trabajo y el tiempo real que puedes dedicarle esta semana."}[d.profile];
 return {question,action,metric,rule,pacing,bring,support:d.kind==="idea"&&d.stage==="Primeras ventas"?"Compararemos los motivos de la primera compra y de la recompra para decidir si conviene ajustar la oferta, el precio o el seguimiento.":support[d.kind],outcome:outcome[d.intent],profile:profiles[d.profile][0],stage:d.stage,goal:d.goal,focus:d.focus,intent:intents[d.intent]?.[0]||"",priority:priority(d)};
}

import {calculators} from "./calculators.mjs";
export const origin="https://gestiona.cristianmncg.tech";
export const pages={
 "":["Gestiona con Cristian | Estrategia y mercadeo con Cristian Cortes","¿Qué decisiones generan más valor? Cristian Cortes te ayuda a identificar qué empezar, mejorar o dejar de hacer en tu negocio o proyecto."],
 "punto-de-partida":["Punto de partida para tu negocio o proyecto","Cuéntame qué quieres resolver y prepara un resumen de tu caso para nuestra primera conversación."],
 agenda:["Agenda una conversación con Cristian Cortes","Reserva una videollamada inicial de 30 minutos sin costo para revisar tu reto y acordar un próximo paso."],
 eventos:["Próximos eventos e inscripciones","Consulta fechas, disponibilidad e inscripciones de los encuentros que organizo, apoyo o alojo en esta plataforma."],
 historico:["Histórico de eventos","Explora encuentros anteriores y consulta la información publicada sobre cada evento."],
 blog:["Blog de estrategia, gestión y mercadeo","Lee artículos de Cristian Cortes sobre cómo mejorar procesos, tomar decisiones de precios y crear valor para tus clientes."],
 recursos:["Recursos para negocios y proyectos","Encuentra herramientas y materiales descargables para analizar tu negocio y llevar tus ideas a la práctica."],
 laboratorio:["Calculadoras de rentabilidad, precios y punto de equilibrio","Calcula el retorno de inversión (ROI), el costo marginal y el punto de equilibrio. Compara escenarios de ventas y precios en el Laboratorio de valor."],
 observatorio:["Observatorio del valor","Explora conceptos de gestión y casos de negocio para reconocer dónde se crea y dónde se pierde valor."],
 comunidad:["Comunidad de Gestiona con Cristian","Conoce las preguntas de la comunidad y comparte experiencias sobre los retos de dirigir un negocio o liderar un proyecto."],
 trayectoria:["Cristian Cortes | Perfil y trayectoria profesional","Conoce a Cristian Cortes, su recorrido profesional y su enfoque de gestión del valor, estrategia y mercadeo."],
 proyectos:["Proyectos de Cristian Cortes","Conoce las iniciativas en las que trabajo, el problema que aborda cada una y sus avances."],
 opiniones:["Opiniones y experiencias","Lee las experiencias que han compartido quienes han trabajado con Cristian Cortes."],
 aula:["Aula virtual de gestión y estrategia","Explora las rutas de aprendizaje y los cursos disponibles para aplicar conceptos de gestión en tu proyecto."]
};
for(const c of calculators)pages[c.path.slice(1)]=[c.title,c.description];
export const pageTitle=slug=>pages[slug][0]+(slug?" | Gestiona con Cristian":"");

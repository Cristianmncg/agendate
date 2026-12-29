import "./chapters.css";
import {History,MailOpen,Bell,ArrowRight} from "lucide-react";
import Illustration from "./Illustration";
import React from "react";
import {ArrowUpRight,Bookmark,CalendarDays,FolderOpen,GraduationCap,BookOpen,MessageCircle,BriefcaseBusiness,Quote,Ticket,Compass,UserRound,Clock,ShieldCheck} from "lucide-react";

const pages={
 tickets:["Eventos","Recuperar","mi boleto","Consulta tu QR y descarga una copia de tu entrada.",Ticket,"#ffae72"],
 courses:["Aprender","Aula","virtual","Avanza lección a lección y retoma tus cursos donde los dejaste.",GraduationCap,"#c0b2ff"],
 blog:["Leer","El","blog","Ideas, experiencias y decisiones detrás de la gestión de proyectos.",BookOpen,"#ffd48c"],
 resources:["Descargar","Biblioteca de","recursos","Encuentra guías, plantillas y materiales para usar en tus proyectos.",FolderOpen,"#a1dbc4"],
 community:["Participar","En","comunidad","Lee las preguntas, comparte la tuya y consulta las respuestas del equipo.",MessageCircle,"#ffc0a9"],
 projects:["Conocer","Mis","proyectos","Explora en qué estoy trabajando y en qué etapa está cada iniciativa.",BriefcaseBusiness,"#a1dbc4"],
 reviews:["Conocer","Voces de","clientes","Experiencias de personas y equipos que han trabajado conmigo.",Quote,"#ffd48c"],
 events:["Participar","Próximos","eventos","Consulta fechas, disponibilidad e inscripciones para nuestros encuentros.",Ticket,"#ffae72"],
 archive:["Recordar","Eventos","anteriores","Vuelve a los encuentros publicados y consulta sus memorias.",Ticket,"#c0b2ff"],
 form:["Agenda","Responder una","invitación","Selecciona el asunto que recibiste y comparte tu disponibilidad.",CalendarDays,"#ffb987"],
 book:["Reservar","Reunión","individual","Elige una fecha disponible para conversar conmigo.",Clock,"#a1dbc4"],
 start:["Preparar","Punto de","partida","Organiza tu caso antes de compartir tus datos.",Compass,"#ffd48c"],
 member:["Tu cuenta","Mi","espacio","Consulta tus reservas, entradas, certificados y contenidos guardados.",UserRound,"#c0b2ff"],
 dashboard:["Acceso privado","Área de","gestión","Inicia sesión con la cuenta de tu equipo.",ShieldCheck,"#ffb987"],
 privacy:["Información","Tu","privacidad","Conoce qué datos utilizamos y cómo solicitar cambios.",ShieldCheck,"#a1dbc4"]
};
const routes=[
 [["book","Reservar reunión"],["form","Responder invitación"],["start","Preparar entrevista"]],
 [["events","Próximos"],["archive","Histórico"],["tickets","Recuperar boleto"],["member","Mis entradas","entradas"]],
 [["courses","Cursos"],["resources","Recursos"],["blog","Artículos"],["member","Guardados","guardados"]],
 [["projects","Proyectos"],["reviews","Opiniones"],["community","Comunidad"]]
];
export function PageIntro({view,panel,role}){
 if(panel||role==="challenge"||!pages[view])return null;
 const [section,title,italic,description,Icon,accent]=pages[view];
 const group=view==="member"?null:routes.find(items=>items.some(([key])=>key===view));
 const detail=new URLSearchParams(location.search).has("slot")||new URLSearchParams(location.search).has("topic")||new URLSearchParams(location.search).has("item")||new URLSearchParams(location.search).has("event");
 return <div data-chapter={view} className="pageIntro" style={{"--accentArt":accent}}>
 {!detail&&<div className="introPanel"><div><div className="trail"><a href="/">Inicio</a> / {section}</div>
 <h1>{title} <em>{italic}</em></h1><p>{description}</p></div>
 <Illustration view={view}/></div>}
 {group&&!detail&&<nav className="subPages" aria-label={"Secciones de "+section}>{group.map(([key,label,tab])=>{
 const Badge=tab==="guardados"?Bookmark:tab?Ticket:key==="archive"?History:key==="events"?CalendarDays:key==="form"?MailOpen:pages[key][4];
 return <a key={key} href={"?view="+key+(tab?"&tab="+tab:"")} aria-current={key===view?"page":undefined}><Badge size={17} aria-hidden="true"/>{label}{tab&&<ArrowUpRight size={13} aria-hidden="true"/>}</a>
 })}</nav>}
 </div>
}
const empty={
 course:["Todavía no hay cursos publicados","Puedes proponer un tema para la primera lección.","Proponer un tema","community","course","Crear curso"],
 resource:["La biblioteca aún no tiene archivos","Cuéntame qué plantilla o guía te ayudaría en tu trabajo.","Pedir un recurso","community","resource","Subir recurso"],
 post:["Aún no hay artículos publicados","¿Sobre qué tema te gustaría leer?","Sugerir un tema","community","articles","Escribir artículo"],
 quote:["Aún no hay opiniones publicadas","Mientras tanto, puedes explorar mis proyectos.","Ver proyectos","projects","quote","Añadir opinión"],
 project:["Aún no hay proyectos publicados","Si tienes una idea en mente, podemos trabajarla en una entrevista.","Preparar entrevista","start","project","Crear proyecto"]
};
export function EmptyLibrary({kind,role}){
 const [title,text,action,target,panel,label]=empty[kind];
 const edit=role==="owner"||(kind==="post"&&role==="blog");
 return <section className="emptyLibrary"><div><h2>{title}</h2><p>{text}</p></div>
 <a className="pill" href={"?view="+(edit?panel+"&new=1":target)}>{edit?label:action} <ArrowUpRight size={18}/></a></section>
}
export function TileMeta({item}){
 if(item.kind==="course"){const n=(item.body||"").split(/\r?\n---\r?\n/).length;return <span><GraduationCap size={16}/> {n} {n===1?"lección":"lecciones"}</span>}
 if(item.kind==="post")return <span><Clock size={15}/> {Math.max(1,Math.ceil((item.body||"").split(/\s+/).length/210))} min de lectura</span>;
 if(item.kind==="resource")return <span><FolderOpen size={15}/> {item.file_name?.split(".").pop().toUpperCase()||"Enlace"}</span>
 return null;
}

export function ChapterRest({kind,children}){
 const [open,toggle]=React.useState(false);
 const [Icon,title,copy,url,label]={
 events:[CalendarDays,"Nuevas fechas por anunciar","Puedes recibir un correo cuando publique el próximo encuentro.","/historico","Ver eventos anteriores"],
 archive:[History,"El histórico aún está vacío","Aquí encontrarás los encuentros que comparta después de cada evento.","/eventos","Consultar próximos eventos"],
 form:[MailOpen,"Sin invitaciones abiertas","Si recibiste una invitación, abre el enlace del mensaje para consultar su estado. También puedes reservar una reunión individual.","/agenda","Reservar una reunión"]
 }[kind];
 return <section className="chapterRest">
 <div className="chapterRow"><div className="chapterMark"><Icon size={30} strokeWidth={1.6}/></div>
 <div><h2>{title}</h2><p>{copy}</p></div>
 <div className="chapterLinks">
 {children&&<button aria-expanded={open} aria-controls="event-alerts" onClick={()=>toggle(!open)}><Bell size={17}/>{open?"Cerrar formulario":"Avisarme por correo"}</button>}
 <a href={url}>{label} <ArrowRight size={16}/></a></div></div>
 {children&&<div id="event-alerts" hidden={!open}>{open&&children}</div>}
 </section>
}

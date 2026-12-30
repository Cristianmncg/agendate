import React,{useEffect,useRef,useState} from "react";
import {X,ArrowUpRight,ChevronRight,Compass,CalendarDays,Home,BookOpen,UserRound,Menu,Plus,LayoutDashboard,PanelLeft,Search,Ticket,Download} from "lucide-react";
import {address} from "./Explore";

export function Sheet({title,close,children,side=false}){
 const ref=useRef(null);
 useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[]);
 return <dialog className={"gcSheet"+(side?" gcSide":"")} ref={ref} aria-label={title} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
 <div><div className="sheetTitle"><strong>{title}</strong><button type="button" aria-label="Cerrar" onClick={close}><X size={20}/></button></div>{children}</div></dialog>
}
export function ProfileSheet({label,children}){
 const [active,set]=useState(false);
 return <><button className="gcContactRow" onClick={()=>set(true)}><UserRound size={18}/><span>{label}</span><ChevronRight size={18}/></button>
 {active&&<Sheet title="Ficha de contacto" side close={()=>set(false)}><div className="gcRecord">{children}</div></Sheet>}</>
}
const tips={
 slots:"Abre un horario y comparte su enlace. En Por confirmar puedes revisar los datos, ajustar la hora y enviar el enlace privado.",
 agenda:"Crea un asunto para consultar disponibilidad a varias personas. Revisa las respuestas antes de fijar la hora.",
 planner:"Consulta las actividades del equipo y comprueba los cruces de horario antes de abrir nuevas citas.",
 articles:"Abre un borrador para revisar la portada y el texto. Puedes programarlo o publicarlo al terminar.",
 contacts:"Busca a una persona por nombre o correo. Abre su ficha para consultar reuniones, tomar notas y fijar un seguimiento.",
 "manage-events":"Revisa la fecha, el aforo y el organizador antes de compartir la inscripción.",
 dashboard:"Empieza por tu jornada de hoy. En Avisos encontrarás enlaces directos a las tareas de tu equipo."
};
function Guide({panel,group,create,close}){
 const [step,go]=useState(0);
 const steps=[
 [Compass,group?.[2][panel]||"Tu espacio",tips[panel]||"Esta vista pertenece a "+group?.[0]+". Las pestañas superiores te llevan a las demás herramientas de esta sección."],
 [LayoutDashboard,"Organiza tu jornada","Abre Panel general para consultar las actividades de hoy. En Avisos, toca un pendiente para ir a la sección correspondiente."],
 [Search,"Ve directo a una herramienta","Pulsa la lupa o usa Ctrl + K (⌘ K en Mac). Busca por nombre. El menú de Gestión solo incluye las secciones disponibles para tu equipo."],
 ...(create.length?[[Plus,"Crea desde cualquier sección","Pulsa Crear y selecciona el tipo de contenido. El formulario se abrirá en su sección."]]:[]),
 [PanelLeft,"Haz espacio para trabajar","En escritorio, pliega la barra lateral con el icono del panel. En móvil, abre Más para encontrar todas tus secciones y volver a esta guía."]
 ];
 const [Icon,title,text]=steps[step];
 return <Sheet title="Guía de Gestión" close={close}><section className="gcGuide" aria-live="polite">
 <Icon size={38}/><small>{step+1} / {steps.length}</small><h2>{title}</h2><p>{text}</p><progress value={step+1} max={steps.length}/>
 <div>{step>0&&<button onClick={()=>go(step-1)}>Anterior</button>}<button onClick={()=>step===steps.length-1?close():go(step+1)}>{step===steps.length-1?"Terminar":"Siguiente"} <ChevronRight size={16}/></button></div></section></Sheet>
}
export function Experience({panel,view,groups,group,create,publicGroups,titles,navigate,mode,setMode}){
 const [install,prompt]=useState(null);
 useEffect(()=>{const save=e=>{e.preventDefault();prompt(e)};window.addEventListener("beforeinstallprompt",save);return()=>window.removeEventListener("beforeinstallprompt",save)},[]);
 const close=()=>setMode("");
 const allowed=k=>groups.some(g=>Object.hasOwn(g[2],k));
 const actions=panel?[
 ["dashboard","Panel",LayoutDashboard],...(allowed("slots")?[["slots","Reservas",CalendarDays]]:allowed("manage-events")?[["manage-events","Eventos",Ticket]]:[["articles","Blog",BookOpen]]),
 create.length?["create","Crear",Plus]:["home","Sitio",Home],
 allowed("planner")?["planner","Calendario",CalendarDays]:["member","Mi espacio",UserRound],["menu","Más",Menu]
 ]:[["home","Inicio",Home],["book","Agenda",CalendarDays],["events","Eventos",Ticket],["member","Mi espacio",UserRound],["menu","Más",Menu]];
 const visit=k=>{close();if(view!==k||location.search)navigate(k);else window.scrollTo(0,0)};
 const links=(items)=>Object.entries(items).map(([k,label])=><a key={k} href={k==="home"?"/":address(k)} aria-current={view===k?"page":undefined} onClick={e=>{if(k!=="lab"&&!e.metaKey&&!e.ctrlKey){e.preventDefault();visit(k)}}}>{label}<ArrowUpRight size={15}/></a>);
 return <>
 <nav className="gcDock" aria-label="Accesos móviles">{actions.map(([k,title,Icon])=><button key={k} aria-current={k===view?"page":undefined} onClick={()=>["menu","create"].includes(k)?setMode(k):visit(k)}><Icon size={20}/>{title}</button>)}</nav>
 {mode==="guide"&&panel&&<Guide {...{panel,group,create,close}}/>}
 {mode==="create"&&panel&&<Sheet title="Crear en Gestión" close={close}><div className="gcChoices">{create.map(([k,v])=><a key={k} href={"/?view="+k+"&new=1"}><Plus size={17}/>{v}</a>)}</div></Sheet>}
 {mode==="menu"&&<Sheet title={panel?"Menú de Gestión":"Explorar"} close={close}>
 <div className="gcChoices">{panel?<><button onClick={()=>setMode("guide")}><Compass size={17}/>Guía</button>{links({home:"Ver sitio",member:"Mi espacio"})}</>:links({lab:"Calculadoras",dashboard:"Gestión",start:"Punto de partida",community:"Comunidad"})}</div>
 {(panel?groups.map(([name,,items])=>[name,items]):publicGroups.map(([name,keys])=>[name,Object.fromEntries(keys.map(k=>[k,titles[k]]))])).map(([name,items])=><section key={name}><h3>{name}</h3><div className="gcChoices">{links(items)}</div></section>)}
 <div className="gcChoices">{install?<button onClick={async()=>{await install.prompt();prompt(null)}}><Download size={18}/>Instalar aplicación</button>:<details><summary>Añadir al inicio</summary><p>En Safari, abre Compartir y elige «Añadir a pantalla de inicio». En Chrome, busca «Instalar aplicación» o «Añadir a pantalla de inicio» en el menú.</p></details>}</div>
 </Sheet>}
 </>
}
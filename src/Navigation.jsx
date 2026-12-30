import {calculatorIndex} from "./calculators.mjs";
import {pages,pageTitle} from "./seo.mjs";
import {Experience} from "./Experience";
import {PanelLeft,Compass,Plus} from "lucide-react";
import {Finder,paths,address} from "./Explore";
import {Inbox} from "./Management";
import {useEffect,useState} from "react";
import {CalendarDays, CalendarCheck, Home, ShieldCheck, LogOut, Users, Layers, LayoutDashboard, Sun, Moon, Menu, UserRound, Settings, X} from "lucide-react";
import "./navigation.css";

export const teamRoles = Object.entries({
  agenda:"Agenda · edición",agenda_viewer:"Agenda · lectura",
  events:"Eventos · edición",events_viewer:"Eventos · lectura",
  blog:"Blog · edición",blog_viewer:"Blog · lectura",viewer:"Lectura general",owner:"Administración general"
}).map(([value,label])=>({value,label}));

function sections(role){
  const both = ["owner","viewer"].includes(role);
  const groups = role && teamRoles.some(t=>t.value===role)?[["Resumen",LayoutDashboard,{dashboard:"Mi oficina",...((both||role.startsWith("events")||role.startsWith("agenda"))&&{planner:"Calendario"})}]]:[];
  if(role==="owner")groups.push(["Consultoría",Compass,{consulting:"Tablero y expedientes"}]);
  if(both || ["agenda","agenda_viewer"].includes(role))
    groups.push(["Agenda",CalendarDays,{agenda:"Reuniones y asuntos",slots:"Reservas",history:"Historial"}]);
  if(both || ["events","events_viewer"].includes(role)){
    const edit = ["owner","events"].includes(role);
    groups.push(["Eventos",CalendarCheck,{"manage-events":"Programación",...(edit && {checkin:"Control QR"}),"manage-history":"Histórico",analytics:"Estadísticas",awards:"Certificados y encuestas",...(edit && {site:"Portada y boletín"})}]);
  }
  if(both||["blog","blog_viewer"].includes(role))groups.push(["Blog",Layers,{articles:"Artículos",...(["owner","blog"].includes(role)&&{comments:"Comentarios"})}]);
  if(role==="owner")groups.push(["Redes sociales",Layers,{instagram:"Instagram"}],["Portada",Layers,{carousel:"Gestor de carrusel"}],["Mi marca",Home,{profile:"Quién soy",milestone:"Trayectoria",project:"Proyectos",quote:"Opiniones"}],["Aprendizaje",Layers,{media:"Archivos",resource:"Recursos",course:"Aula virtual",moderation:"Comunidad"}]);
  if(role==="owner") groups.push(["Comunicación",Users,{contacts:"Contactos",campaigns:"Campañas"}],["Sistema",Settings,{rights:"Privacidad y bajas",retention:"Conservación y seguridad",admins:"Cuentas y permisos",settings:"Personalización",activity:"Actividad y copias",health:"Estado del sistema"}]);
  return groups;
}

export function resolvePanel(view,role){
  const routes=sections(role).flatMap(group=>Object.keys(group[2]));
  return view==="dashboard" ? routes[0] : routes.includes(view) ? view : null;
}

export function readRoute(){
  const q=new URLSearchParams(location.search);
  return {view:location.pathname.replace(/\/$/,"")==="/punto-de-partida/gracias"?"start":q.has("event") ? "events" : q.has("topic")?"form":q.get("view") || (calculatorIndex(location.pathname)>=0?"lab":null) || Object.keys(paths).find(v=>"/"+paths[v]===location.pathname.replace(/\/$/,"")) || (location.pathname==="/"||location.pathname==="/index.html"?"home":"missing"),focusEventId:q.get("event"),topic:q.get("topic"),item:q.get("item")};
}

export function useNavigation(){
  const [route,setRoute]=useState(readRoute);
  useEffect(()=>{
    const sync=()=>setRoute(readRoute());
    window.addEventListener("popstate",sync);
    return ()=>window.removeEventListener("popstate",sync);
  },[]);
  function navigate(view,id){
    const url=new URL(location.href);
    url.pathname="/";url.search="";
    url.hash="";
    if(paths[view])url.pathname=address(view);else if(view!=="home") url.searchParams.set("view",view);
    if(id) url.searchParams.set("event",id);
    if(url.href!==location.href) history.pushState(null,"",url);
    setRoute(readRoute());
    window.scrollTo(0,0);
  }
  return [route,navigate];
}

export function Navigation({view,navigate,adminRole,isAdmin,handleSignOut,panel}){
 const groups=sections(adminRole);
 const create=Object.entries({agenda:"Asunto","manage-events":"Evento",slots:"Horario",articles:"Artículo",project:"Proyecto",milestone:"Hito de trayectoria",resource:"Recurso",course:"Curso"}).filter(([key])=>!adminRole?.endsWith("viewer")&&groups.some(g=>key in g[2]));
 const [query,filter]=useState("");
 const [open,toggle]=useState(false),[dark,theme]=useState(()=>localStorage.getItem("gc-theme")==="dark");
 useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";localStorage.setItem("gc-theme",dark?"dark":"light")},[dark]);
 useEffect(()=>{toggle(false);filter("");if(!new URLSearchParams(location.search).has("item")&&!new URLSearchParams(location.search).has("event"))document.title=Object.hasOwn(pages,location.pathname.slice(1))&&!location.search.includes("view=")?pageTitle(location.pathname.slice(1)):(titles[view]||groups.flatMap(g=>Object.entries(g[2])).find(([k])=>k===view)?.[1]||"Inicio")+" · Gestiona con Cristian"},[view]);
 const link=(key,label,Icon,current=false)=><a key={key} href={key==="home"?"/":address(key)} aria-current={current?"page":undefined}
 onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();toggle(false);navigate(key)}}}>{Icon&&<Icon size={16}/>}{label}</a>;
 const Brand=<button className="brand" onClick={()=>navigate("home")}><span className="brand-icon">Gc</span><span>Gestiona con Cristian</span></button>;
 const currentGroup=groups.find(g=>Object.hasOwn(g[2],panel));
 const publicGroups=[["Agenda",["book","form","start"]],["Eventos",["events","archive","tickets"]],["Aprender",["observatory","courses","resources","blog"]],["Sobre mí",["career","projects","reviews"]]];
 const [fly,expand]=useState(null);
 useEffect(()=>{const dismiss=e=>{if(e.key==="Escape"||e.type==="pointerdown"&&!e.target.closest(".siteNav,.rail,.mobileMenu")){expand(null);toggle(false)}};document.addEventListener("keydown",dismiss);document.addEventListener("pointerdown",dismiss);return()=>{document.removeEventListener("keydown",dismiss);document.removeEventListener("pointerdown",dismiss)}},[]);
 useEffect(()=>expand(null),[view]);
 const tools=<><Finder groups={panel?groups:[]}/><button onClick={()=>theme(!dark)} aria-label={dark?"Modo claro":"Modo oscuro"}>{dark?<Sun size={17}/>:<Moon size={17}/>}</button>
 {isAdmin&&<button title="Cerrar sesión" aria-label="Cerrar sesión" onClick={handleSignOut}><LogOut size={17}/></button>}</>;
 const [mode,setMode]=useState(""),[compact,fold]=useState(()=>localStorage.getItem("gc-compact")==="1");
 useEffect(()=>{setMode("")},[view]);
 const experience=<Experience {...{panel,view,groups,create,publicGroups,titles,navigate,mode,setMode}} group={currentGroup}/>;
 if(panel)return <>{experience}<header className="workspace hk" data-compact={compact}>
 <div className="topline"><button className="mobileMenu" aria-expanded={mode==="menu"} onClick={()=>setMode("menu")}>{open?<X/>:<Menu/>} Gestión</button>
 <div className="hkPath"><button className="gcFold" aria-label={compact?"Mostrar barra lateral":"Plegar barra lateral"} aria-expanded={!compact} onClick={()=>{localStorage.setItem("gc-compact",compact?"0":"1");fold(!compact)}}><PanelLeft size={19}/></button>{link("home","Ver sitio",Home)}{currentGroup&&<span>{currentGroup[0]} / <strong>{currentGroup[2][panel]}</strong></span>}</div><div className="account"><Inbox role={adminRole}/><button className="gcHelp" title="Guía de esta sección" onClick={()=>setMode("guide")}><Compass size={17}/> Guía</button>{create.length>0&&<button className="gcCreate" onClick={()=>setMode("create")}><Plus size={16}/>Crear</button>}{link("member","Mi espacio",UserRound)}{tools}</div></div>
 {currentGroup&&Object.keys(currentGroup[2]).length>1&&<nav className="hkPages" aria-label="En esta sección">{Object.entries(currentGroup[2]).map(([key,label])=>link(key,label,null,panel===key))}</nav>}
 <aside className={open?"rail opened":"rail"}>{Brand}<small>{teamRoles.find(r=>r.value===adminRole)?.label}</small>
 <input type="search" className="hkSearch" placeholder="Filtrar secciones" aria-label="Buscar en Gestión" value={query} onChange={e=>filter(e.target.value)}/>
 {groups.map(([label,Icon,items])=>[label,Icon,Object.fromEntries(Object.entries(items).filter(([k,v])=>(label+" "+v).toLowerCase().includes(query.toLowerCase())))]).filter(g=>Object.keys(g[2]).length).map(([label,Icon,items])=><nav key={label} aria-label={label}><b><Icon size={15}/>{label}</b>
 {Object.entries(items).map(([key,title])=>link(key,title,null,panel===key))}</nav>)}
 <small>Ctrl + K · Buscar en el sitio</small>{link("member","Seguridad y perfil",ShieldCheck)}</aside></header></>;
 return <>{experience}<header className="workspace siteNav"><div className="topline">{Brand}
 <button className="mobileToggle" aria-expanded={mode==="menu"} aria-haspopup="dialog" onClick={()=>setMode("menu")}>{open?<X/>:<Menu/>} Menú</button>
 <nav id="publicNav" className={open?"isOpen":""} aria-label="Sitio público" onClick={e=>{if(e.target.closest("a"))expand(null)}}>
 {link("home","Inicio",null,view==="home")}
 <a href="/laboratorio" aria-current={view==="lab"?"page":undefined}>Calculadoras</a>
 {publicGroups.map(([label,keys])=><div key={label} className="navGroup" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))expand(v=>v===label?null:v)}}>
 {open?<strong>{label}</strong>:<button aria-expanded={fly===label} className={keys.includes(view)?"selected":""} onClick={()=>expand(fly===label?null:label)}>{label}<span aria-hidden="true">⌄</span></button>}
 {(open||fly===label)&&<div className="navList">{keys.map(k=>link(k,titles[k],null,view===k))}</div>}</div>)}
 {link("community","Comunidad",null,view==="community")}
 </nav>
 <div className="account">{link("member","Mi espacio",UserRound,view==="member")}
 {link("dashboard","Gestión",ShieldCheck,view==="dashboard")}{tools}</div></div></header></>
}
const titles={observatory:"Observatorio del valor",tickets:"Recuperar mi boleto",lab:"Calculadoras",career:"Trayectoria",missing:"Página no encontrada",planner:"Calendario",dashboard:"Gestión",start:"Punto de partida",home:"Inicio",form:"Responder invitación",events:"Eventos",blog:"Blog",resources:"Recursos",courses:"Aula virtual",community:"Comunidad",member:"Mi espacio",archive:"Histórico",projects:"Proyectos",reviews:"Opiniones",book:"Reservar reunión",certificate:"Verificar certificado",privacy:"Privacidad"};

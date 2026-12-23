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
  const groups = role && teamRoles.some(t=>t.value===role)?[["Resumen",LayoutDashboard,{dashboard:"Panel general"}]]:[];
  if(both || ["agenda","agenda_viewer"].includes(role))
    groups.push(["Agenda",CalendarDays,{agenda:"Reuniones y asuntos",slots:"Reservas",history:"Historial"}]);
  if(both || ["events","events_viewer"].includes(role)){
    const edit = ["owner","events"].includes(role);
    groups.push(["Eventos",CalendarCheck,{"manage-events":"Programación",...(edit && {checkin:"Control QR"}),"manage-history":"Histórico",analytics:"Estadísticas",awards:"Certificados y encuestas",...(edit && {site:"Portada y boletín"})}]);
  }
  if(both||["blog","blog_viewer"].includes(role))groups.push(["Blog",Layers,{articles:"Artículos",...(["owner","blog"].includes(role)&&{comments:"Comentarios"})}]);
  if(role==="owner")groups.push(["Marca",Home,{profile:"Portada",project:"Proyectos",quote:"Opiniones",resource:"Recursos",course:"Aula virtual",moderation:"Comunidad"}]);
  if(role==="owner") groups.push(["Comunicación",Users,{contacts:"Contactos",campaigns:"Campañas"}],["Sistema",Settings,{admins:"Cuentas y permisos",settings:"Personalización",activity:"Actividad y copias",health:"Estado del sistema"}]);
  return groups;
}

export function resolvePanel(view,role){
  const routes=sections(role).flatMap(group=>Object.keys(group[2]));
  return view==="dashboard" ? routes[0] : routes.includes(view) ? view : null;
}

function readRoute(){
  const q=new URLSearchParams(location.search);
  return {view:q.has("event") ? "events" : q.get("view") || "home",focusEventId:q.get("event")};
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
    url.search="";
    url.hash="";
    if(view!=="home") url.searchParams.set("view",view);
    if(id) url.searchParams.set("event",id);
    if(url.href!==location.href) history.pushState(null,"",url);
    setRoute(readRoute());
    window.scrollTo(0,0);
  }
  return [route,navigate];
}

export function Navigation({view,navigate,adminRole,isAdmin,handleSignOut,panel}){
 const groups=sections(adminRole);
 const create=Object.entries({agenda:"Asunto","manage-events":"Evento",slots:"Horario",articles:"Artículo",project:"Proyecto",resource:"Recurso",course:"Curso"}).filter(([key])=>!adminRole?.endsWith("viewer")&&groups.some(g=>key in g[2]));
 const [query,filter]=useState("");
 const [open,toggle]=useState(false),[dark,theme]=useState(()=>localStorage.getItem("gc-theme")==="dark");
 useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";localStorage.setItem("gc-theme",dark?"dark":"light")},[dark]);
 useEffect(()=>{toggle(false);filter("");document.title=(titles[view]||groups.flatMap(g=>Object.entries(g[2])).find(([k])=>k===view)?.[1]||"Inicio")+" · Gestiona con Cristian"},[view]);
 const link=(key,label,Icon,current=false)=><a key={key} href={key==="home"?"/":"?view="+key} aria-current={current?"page":undefined}
 onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();toggle(false);navigate(key)}}}>{Icon&&<Icon size={16}/>}{label}</a>;
 const Brand=<button className="brand" onClick={()=>navigate("home")}><span className="brand-icon">Gc</span><span>Gestiona con Cristian</span></button>;
 const tools=<><button onClick={()=>theme(!dark)} aria-label={dark?"Modo claro":"Modo oscuro"}>{dark?<Sun size={17}/>:<Moon size={17}/>}</button>
 {isAdmin&&<button title="Cerrar sesión" aria-label="Cerrar sesión" onClick={handleSignOut}><LogOut size={17}/></button>}</>;
 if(panel)return <header className="workspace hk">
 <div className="topline"><button className="mobileMenu" aria-expanded={open} onClick={()=>toggle(!open)}>{open?<X/>:<Menu/>} Gestión</button>
 {link("home","Ver sitio",Home)}<div className="account"><Inbox role={adminRole}/>{create.length>0&&<details className="hkDrop"><summary>+ Crear</summary><div>{create.map(([key,label])=><a key={key} href={"?view="+key+"&new=1"}>{label}</a>)}</div></details>}{link("member","Mi espacio",UserRound)}{tools}</div></div>
 <aside className={open?"rail opened":"rail"}>{Brand}<small>{teamRoles.find(r=>r.value===adminRole)?.label}</small>
 <input type="search" className="hkSearch" placeholder="Buscar en Gestión" aria-label="Buscar en Gestión" value={query} onChange={e=>filter(e.target.value)}/>
 {groups.map(([label,Icon,items])=>[label,Icon,Object.fromEntries(Object.entries(items).filter(([k,v])=>(label+" "+v).toLowerCase().includes(query.toLowerCase())))]).filter(g=>Object.keys(g[2]).length).map(([label,Icon,items])=><nav key={label} aria-label={label}><b><Icon size={15}/>{label}</b>
 {Object.entries(items).map(([key,title])=>link(key,title,null,panel===key))}</nav>)}
 {link("member","Seguridad y perfil",ShieldCheck)}</aside></header>;
 return <header className="workspace"><div className="topline">{Brand}
 <nav aria-label="Sitio público">{["home","start","form","events","blog","resources","courses","community"].map(k=>link(k,titles[k],null,view===k))}</nav>
 <div className="account">{link("member","Mi espacio",UserRound,view==="member")}
 {link("dashboard","Gestión",ShieldCheck,view==="dashboard")}{tools}</div></div></header>
}
const titles={dashboard:"Gestión",start:"Punto de partida",home:"Inicio",form:"Agenda",events:"Eventos",blog:"Blog",resources:"Recursos",courses:"Aula",community:"Comunidad",member:"Mi espacio",archive:"Histórico",projects:"Proyectos",reviews:"Opiniones",book:"Reservar",certificate:"Verificar certificado",privacy:"Privacidad"};

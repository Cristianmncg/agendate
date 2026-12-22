import {useEffect,useState} from "react";
import {CalendarDays, CalendarCheck, Home, ShieldCheck, LogOut, Users, ArrowUpRight} from "lucide-react";
import "./navigation.css";

export const teamRoles = Object.entries({
  agenda:"Agenda · edición",agenda_viewer:"Agenda · lectura",
  events:"Eventos · edición",events_viewer:"Eventos · lectura",
  viewer:"Ambos · lectura",owner:"Administración general"
}).map(([value,label])=>({value,label}));

function sections(role){
  const both = ["owner","viewer"].includes(role);
  const groups = [];
  if(both || ["agenda","agenda_viewer"].includes(role))
    groups.push(["Agenda",CalendarDays,{agenda:"Reuniones y asuntos",history:"Historial"}]);
  if(both || ["events","events_viewer"].includes(role)){
    const edit = ["owner","events"].includes(role);
    groups.push(["Eventos",CalendarCheck,{"manage-events":"Programación",...(edit && {checkin:"Control QR"}),analytics:"Estadísticas",...(edit && {site:"Portada y boletín"})}]);
  }
  if(role==="owner") groups.push(["Equipo",Users,{admins:"Cuentas y permisos"}]);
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
  const active=groups.find(g=>panel in g[2]);
  const managing=!["home","form","events"].includes(view);
  const link=(key,label,Icon,current)=>(
    <a key={key} href={key==="home"?"./":"?view="+key} aria-current={current?"page":undefined}
      onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate(key)}}}>
      {Icon && <Icon size={17}/>}{label}
    </a>
  );
  return <header className="workspace">
    <div className="topline">
      <button className="brand" onClick={()=>navigate("home")}><CalendarCheck size={25}/>Agéndate</button>
      <nav aria-label="Sitio público">
        {link("home","Inicio",Home,view==="home")}
        {link("form","Agenda",CalendarDays,view==="form")}
        {link("events","Eventos",CalendarCheck,view==="events")}
      </nav>
      <div className="account">
        {link("dashboard",isAdmin?"Mi panel":"Administrar",ShieldCheck,managing)}
        {isAdmin && <button aria-label="Cerrar sesión" title="Cerrar sesión" onClick={handleSignOut}><LogOut size={17}/></button>}
      </div>
    </div>
    {active && <div className="control">
      <div className="switcher">
        <nav aria-label="Equipos">{groups.map(([title,Icon,items])=>link(Object.keys(items)[0],title,Icon,title===active[0]))}</nav>
        <small>{teamRoles.find(r=>r.value===adminRole)?.label}</small>
      </div>
      <nav aria-label={"Secciones de "+active[0]}>{Object.entries(active[2]).map(([key,title])=>link(key,title,null,key===panel))}</nav>
    </div>}
    {view==="home" && <div className="welcome">
      <div><small>AGENDA COMPARTIDA</small><h1>¿Qué quieres organizar?</h1></div>
      <a href="?view=form"><CalendarDays/><span>Coordinar una reunión<small>Indica tu disponibilidad</small></span><ArrowUpRight size={18}/></a>
      <a href="?view=events"><CalendarCheck/><span>Explorar eventos<small>Consulta fechas e inscríbete</small></span><ArrowUpRight size={18}/></a>
    </div>}
  </header>;
}

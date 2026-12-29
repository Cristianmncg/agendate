import {Lightbulb,Workflow,Flag,Search,Compass,ChevronDown,Check} from "lucide-react";
import React,{useRef,useId,useEffect,useState} from "react";
import {routes} from "../supabase/functions/_shared/intake.mjs";

const details={
 idea:[Lightbulb,"Quiero saber si vale la pena probarla."],
 proceso:[Workflow,"Quiero mejorar cómo hacemos las cosas."],
 proyecto:[Flag,"Necesito ordenar los próximos pasos."],
 problema:[Search,"Quiero entender qué está fallando."],
 explorar:[Compass,"Necesito ayuda para definir mi reto."]
};
export default function Challenge({kind,choose}){
 const trigger=useRef(null),panel=useRef(null),id=useId();
 const [open,setOpen]=useState(false);
 const Icon=details[kind]?.[0]||Compass;
 useEffect(()=>{
  const el=panel.current;
  function place(){
   const r=trigger.current.getBoundingClientRect();
   const w=Math.min(innerWidth-32,Math.max(365,r.width));
   const h=Math.min(innerHeight-32,el.scrollHeight+2);
   const above=r.top>innerHeight-r.bottom;
   const y=above?r.top-h-9:r.bottom+9;
   Object.assign(el.style,{width:w+"px",left:Math.max(12,Math.min(innerWidth-w-20,r.left))+"px",top:Math.max(12,Math.min(innerHeight-h-16,y))+"px"});
  }
  function toggle(e){
   const shown=e.newState==="open";
   setOpen(shown);
   if(shown){place();place();(el.querySelector("input:checked")||el.querySelector("input"))?.focus({preventScroll:true})}
  }
  el.addEventListener("toggle",toggle);
  const sync=()=>{if(el.matches(":popover-open"))place()};
  window.addEventListener("resize",sync);
  window.addEventListener("scroll",sync,true);
  return ()=>{el.removeEventListener("toggle",toggle);window.removeEventListener("resize",sync);window.removeEventListener("scroll",sync,true)};
 },[]);
 function finish(){panel.current.hidePopover();trigger.current.focus({preventScroll:true})}
 return <>
 <button type="button" id="vistaKind" ref={trigger} className="gcPick" popovertarget={id} aria-expanded={open} aria-label={"Qué quieres trabajar · "+(routes[kind]?.[0]||"Elige tu reto")}>
 {kind&&<Icon size={18}/>}<span>{routes[kind]?.[0]||"Elige tu reto"}</span><ChevronDown size={18}/></button>
 <div ref={panel} id={id} popover="auto" className="gcChoices" role="radiogroup" aria-label="Elige tu reto" onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();finish()}if(e.key==="Tab")panel.current.hidePopover()}}>
 {Object.entries(routes).map(([key,[name]])=>{
 const [Symbol,hint]=details[key];
 return <label key={key}><input type="radio" name={id} value={key} checked={kind===key} onChange={()=>choose(key)} onClick={e=>{if(e.detail>0||e.nativeEvent.pointerType)finish()}}/>
 <i><Symbol size={19}/></i><span><b>{name}</b><sub>{hint}</sub></span>{kind===key&&<Check size={18}/>}</label>
 })}
 </div></>
}


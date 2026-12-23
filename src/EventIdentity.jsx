import React from "react";
import {affiliations,credits,phase} from "../supabase/functions/_shared/credit.mjs";
export function Signature({event}){
 const [title,detail]=credits(event.fields_config);
 return title?<div className="eventSignature"><b>{title}</b>{detail&&<span>{detail}</span>}</div>:null
}
export function ParticipationFields({value,onChange}){
 const {type,owner,roles,stream,broadcast}=value;
 const update=patch=>onChange({...value,...patch});
 return <fieldset className="eventOwner"><legend>Identidad del evento</legend>
 <label>¿De quién es el evento?<select value={type} onChange={e=>update({type:e.target.value})}>
 <option value="">Sin atribución de marca</option><option value="host">Externo · solo alojamiento e inscripciones</option>
 <option value="partner">Externo · participo en el evento</option><option value="own">De Gestiona con Cristian</option></select></label>
 {["partner","host"].includes(type)&&<label>Persona, entidad o marca responsable<input value={owner} onChange={e=>update({owner:e.target.value})} maxLength={100} placeholder="Nombre público del anfitrión"/></label>}
 {type==="partner"&&<div>Mi participación{Object.entries(affiliations).map(([k,v])=><label key={k}><input type="checkbox" checked={roles.includes(k)} onChange={e=>update({roles:e.target.checked?[...roles,k]:roles.filter(x=>x!==k)})}/> {v}</label>)}</div>}
 {type&&<Signature event={{fields_config:{participation:value}}}/>}
 <label>Transmisión pública (opcional)<input type="url" value={stream} onChange={e=>update({stream:e.target.value})} placeholder="https://…"/></label>
 <small>Usa un enlace público. La dirección se guarda en la ficha pública. Nunca pegues un acceso privado.</small>
 <label><input type="checkbox" checked={broadcast} onChange={e=>update({broadcast:e.target.checked})}/> Confirmar que la transmisión está en vivo</label>
 <small>Solo se muestra el botón durante el horario del evento y con la transmisión confirmada. Desmarca si termina antes.</small>
 </fieldset>
}
export function Timing({event,period,time,compact=false}){
 const {start,end}=period;
 const state=phase(start,end,time);
 const mins=Math.ceil(Math.max(0,+start-time)/60000);
 const part=event.fields_config?.participation;
 const live=state==="now"&&part?.broadcast&&/^https:\/\/[^\s]+$/i.test(part.stream);
 return <div className="eventTiming" data-state={state}><strong>{state==="now"?live?"● En vivo":"● En curso según el horario":state==="past"?"Finalizado":"En "+(mins>=1440?Math.floor(mins/1440)+" d ":"")+Math.floor(mins%1440/60)+" h "+mins%60+" min"}</strong>
 {state==="now"&&<><progress aria-label="Tiempo transcurrido" max={+end- +start} value={time- +start}/><span>Hasta las {end.toLocaleTimeString("es-CO",{hour:"2-digit",minute:"2-digit"})} · hora local</span></>}
 {live&&!compact&&<a href={part.stream} target="_blank" rel="noopener noreferrer">Ver transmisión ↗</a>}</div>
}
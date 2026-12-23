export const affiliations={organize:"Organización",manage:"Gestión",support:"Apoyo",sponsor:"Patrocinio"};
export function credits(fc={}){
 const x=fc?.participation;
 if(!x)return [];
 const owner=String(x.owner||"").trim();
 if(x.type==="own")return ["Un evento de Gestiona con Cristian"];
 if(x.type==="host")return ["Evento de "+owner,"Gestiona con Cristian solo ofrece la plataforma de inscripción."];
 if(x.type==="partner")return ["Evento de "+owner,"Gestiona con Cristian · "+Object.keys(affiliations).filter(k=>x.roles?.includes(k)).map(k=>affiliations[k]).join(" y ")];
 return [];
}
export function phase(start,end,time){
 return time<+start?"future":time<+end?"now":"past";
}
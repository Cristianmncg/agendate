import assert from "node:assert/strict";
import {profiles,paths,intents,report,validate,questions,roadmap} from "../supabase/functions/_shared/starting.mjs";
let n=0;
for(const profile of Object.keys(profiles))for(const kind of Object.keys(paths))for(const stage of paths[kind][5])for(const intent of Object.keys(intents)){
 const d={profile,kind,stage,intent,context:"Equipo",case:"Ejemplo",detail:"Caso",focus:"Decisión",goal:"Meta",name:"Prueba",email:"test@example.org",consent:true};
 assert.ok(validate(d));assert.ok(report(d).includes(d.email));assert.equal(roadmap(d).length,4);
 for(const [key] of questions(d).flat())assert.ok(!validate({...d,[key]:""}));
 for(const input of [{consent:false},{intent:"otro"},{kind:"__proto__"},{email:"a@a.org,b@b.com"},{stage:"otro"},{case:"x".repeat(601)}])assert.ok(!validate({...d,...input}));
 n++;
}
console.log(n,"rutas verificadas");

import assert from "node:assert/strict";
import {transform} from "esbuild";
import {readFileSync} from "node:fs";
import * as mail from "../supabase/functions/_shared/mail.mjs";
const src=readFileSync("supabase/functions/member-tools/index.ts","utf8").replace(/^import .*$/gm,"");
let serve,request,delivery,accepted=true;
const db={auth:{getUser:()=>({data:{user:{id:"person",email:"person@example.org",email_confirmed_at:"yes"}}})},
 rpc:(name,args)=>{request={name,args};return {error:args.target==="bad"?{message:"Datos incompletos"}:null}},
 from(){return this},select(){return this},eq(){return this},single:()=>({data:{office_hours:{label:"A & B",starts:"2035-01-01T15:00:00Z",minutes:30}}})};
new Function("Deno","createClient","fetch",...Object.keys(mail),(await transform(src,{loader:"ts"})).code)(
 {env:{get:()=>"test"},serve:f=>serve=f},()=>db,async(url,opts)=>{delivery=JSON.parse(opts.body);return {ok:accepted}},...Object.values(mail));
const call=(action,id)=>serve(new Request("https://example.org",{method:"POST",headers:{authorization:"Bearer test"},body:JSON.stringify({action,id,destination:"later",consent:true,answers:{goal:"privado"}})}));
assert.equal((await call("reserve","bad")).status,400);
assert.equal(delivery,undefined);
assert.ok((await (await call("reserve","valid")).json()).sent);
assert.equal(request.name,"reserve_with_details");
assert.equal(request.args.consent,true);
assert.deepEqual(delivery.to,["person@example.org"]);
assert.match(delivery.html,/A &amp; B/);
assert.doesNotMatch(delivery.html,/privado/);
accepted=false;
assert.equal((await (await call("move","valid")).json()).sent,false);
assert.equal(request.name,"move_booking");
assert.equal(request.args.new_slot,"later");
console.log("Comprobante de reserva y cambio de horario verificados sin envíos.");

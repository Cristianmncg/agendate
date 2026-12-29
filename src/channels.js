import {analytics} from "./Privacy";
import {supabase as db} from "./lib/supabaseClient";
export async function stage(name){
 if(!analytics())return;
 try{
 const channel=sessionStorage.getItem("gc-channel");
 if(!channel||sessionStorage.getItem("gc-channel-"+channel+"-"+name))return;
 sessionStorage.setItem("gc-channel-"+channel+"-"+name,"1");
 const {error}=await db.rpc("channel_count",{source:channel,stage:name});
 if(error)sessionStorage.removeItem("gc-channel-"+channel+"-"+name);
 }catch{}
}
export function trackChannel(){
 if(!analytics())return;
 const v=new URLSearchParams(location.search).get("utm_source");
 if(["instagram","facebook","linkedin","whatsapp","boletin","impreso"].includes(v)){
 const variant=new URLSearchParams(location.search).get("utm_content");
 try{sessionStorage.setItem("gc-channel",v+(["a","b"].includes(variant)?"-"+variant:""));stage("arrive")}catch{}
 }
}

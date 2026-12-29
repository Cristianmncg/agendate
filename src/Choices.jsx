import React,{useEffect,useState} from "react";
import {supabase as db} from "./lib/supabaseClient";

export function useChoices(section,validate){
 const [state,set]=useState({items:[],busy:true});
 useEffect(()=>{
  let alive=true,seq=0;
  const {data}=db.auth.onAuthStateChange((event,session)=>{
   if(!["INITIAL_SESSION","SIGNED_IN","SIGNED_OUT"].includes(event))return;
   const member=session?.user.id,id=++seq;
   if(!member){
    let items=[];
    try{items=JSON.parse(localStorage.getItem("guest-"+section)||"[]").filter(validate)}catch{items=[]}
    set({items,busy:false});return;
   }
   set({busy:true,items:[],member});
   Promise.resolve().then(async()=>{
    const r=await db.from("personal_choices").select("items").eq("member",member).eq("section",section).maybeSingle();
    if(alive&&id===seq)set({member,items:(r.data?.items||[]).filter(validate),busy:!!r.error,error:r.error?"No se pudieron leer tus preferencias. Recarga para reintentar.":""});
   });
  });
  return()=>{alive=false;data.subscription.unsubscribe()}
 },[section]);
 async function save(items){
  if(state.busy)return;
  const {member}=state;
  set({...state,busy:true,error:""});
  try{
   if(member){
    const {error}=await db.from("personal_choices").upsert({member,section,items});
    if(error)throw error;
   }else localStorage.setItem("guest-"+section,JSON.stringify(items));
   set(s=>s.member===member?{member,items,busy:false}:s);
  }catch{set(s=>s.member===member?{...state,error:"No se guardó el cambio. Vuelve a intentarlo."}:s)}
 }
 return [state.items,save,state];
}
export function ChoiceStatus({state}){
 return <small role="status">{state.error||(state.busy?"Sincronizando…":state.member?"Guardado en tu cuenta.":"Solo en este navegador como visitante.")}</small>
}

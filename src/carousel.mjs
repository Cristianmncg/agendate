export const defaults={mode:"mixed",seconds:8,cards:[]};
export function safeLink(link){
 if(typeof link!=="string"||/[\s\\]/.test(link))return false;
 try{
 const url=new URL(link,"https://local.invalid");
 return (/^\/(?!\/)/.test(link)||/^https:\/\//i.test(link))&&url.protocol==="https:"&&!url.username&&!url.password;
 }catch{return false}
}
export const imgur=url=>!url||/^https:\/\/i\.imgur\.com\/[a-z0-9]{1,80}\.(jpe?g|png|webp|avif|gif)$/i.test(url);
export function arrange(source,config,now=Date.now()){
 const rules=new Map(config.cards.map(c=>[c.key,c]));
 const active=c=>!c.hidden&&(!c.from||Date.parse(c.from)<=now)&&(!c.until||Date.parse(c.until)>now);
 const available=new Map(source.map(x=>[x.key,x]));
 const list=[],seen=new Set();
 function add(key){
  const rule=rules.get(key)||{};
  const item=available.get(key)||(key.startsWith("custom:")&&rule);
  if(!item||!active(rule)||seen.has(key)||!safeLink(item.href))return;
  seen.add(key);
  list.push({...item,image:imgur(rule.image)&&rule.image||item.image});
 }
 if(config.mode!=="auto")for(const c of config.cards)if(c.selected)add(c.key);
 if(config.mode!=="manual")source.forEach(x=>add(x.key));
 const pin=list.findIndex(x=>x.key===config.pin);
 if(pin>0)list.unshift(...list.splice(pin,1));
 return list;
}

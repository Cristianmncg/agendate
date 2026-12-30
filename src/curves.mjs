export function balance(price,cost,fixed,volume,limit){
 const margin=price-cost;
 const crossing=margin>0?fixed/margin:fixed===0?0:null;
 const end=limit??Math.max(1,Math.ceil(Math.max(volume,crossing??0)*1.2));
 const at=q=>[q*price,fixed+q*cost];
 return {end,at,crossing:crossing!==null&&crossing<=end?crossing:null};
}
export function accumulated([initial,rate,...flows]){
 const result=[[-initial,-initial]];
 flows.forEach((f,i)=>result.push([result[i][0]+f,result[i][1]+f/(1+rate/100)**(i+1)]));
 return result;
}

const money=(name,value)=>[name,value,"COP"];
const percent=(name,a,b)=>[name,b?100*a/b:null,"%"];
const ratio=(name,a,b)=>[name,b?a/b:null,"veces"];
const units=(name,value)=>[name,value,0,1000000,true];
const rate=(name,value)=>[name,value,0,100];
const signed=(name,value)=>[name,value,-1e12];
export function investment([cost,discount,...flows]){
 const npv=r=>flows.reduce((sum,x,i)=>sum+x/(1+r)**(i+1),-cost);
 let irr=null,payback=null,balance=-cost;
 if(flows.every(x=>x>=0)&&flows.some(x=>x>0)){
  let lo=-1,hi=1;
  while(npv(hi)>0)hi*=2;
  for(let i=0;i<120;i++){
   const mid=(lo+hi)/2;
   if(npv(mid)>0)lo=mid;else hi=mid;
  }
  irr=(lo+hi)/2;
 }
 flows.forEach((x,i)=>{
  if(payback===null&&balance<0&&balance+x>=0)payback=i-balance/x;
  balance+=x;
 });
 return [money("VAN",npv(discount/100)),["TIR anual",irr===null?"Sin TIR convencional":irr*100,"%"],["Recuperación simple",payback??"Fuera del horizonte","años"],money("Saldo acumulado sin descuento",balance)];
}
const scenarios=["Pesimista","Conservador","Optimista"];
export const tools=[
 {name:"Costo marginal",title:"¿Cuánto cuesta aceptar otro pedido?",
 note:"Al superar la capacidad, el costo de ampliar el turno se paga una vez y el costo extra por unidad aplica solo al excedente. Se vende todo el lote adicional al mismo precio.",
 fields:[units("Producción actual",95),units("Pedido adicional",10),units("Capacidad normal",100),["Costo por unidad",18000],["Extra por unidad excedente",4000],["Ampliar el turno",100000],["Precio por unidad adicional",26000]],
 check:([,q])=>!q&&"Indica al menos una unidad adicional.",
 run:([n,q,limit,c,extra,step,p])=>{
  const cost=x=>x*c+Math.max(0,x-limit)*extra+(x>limit?step:0);
  const delta=cost(n+q)-cost(n);
  return [money("Costo de la siguiente unidad",cost(n+1)-cost(n)),money("Costo adicional del lote",delta),money("Costo incremental medio por unidad",delta/q),money("Ingreso adicional",p*q),money("Resultado adicional",p*q-delta),["Unidades adicionales fuera de capacidad",Math.max(0,n+q-Math.max(n,limit))]];
 }},
 {name:"Elasticidad",title:"¿Cómo respondió la demanda al precio?",
 note:"Método del punto medio, con signo. Una magnitud superior a 1 indica demanda elástica. Compara periodos similares. Dos observaciones por sí solas no demuestran causalidad.",
 fields:[["Precio inicial",50000],["Nuevo precio",55000],units("Unidades iniciales",100),units("Unidades finales",85)],
 check:([p,r,q,s])=>(p===r||!q&&!s)&&"Usa precios distintos y al menos una cantidad positiva.",
 run:([p,r,q,s])=>{
  const a=2*(r-p)/(r+p),b=2*(s-q)/(s+q);
  return [["Elasticidad precio-demanda",b/a],percent("Variación del precio",a,1),percent("Variación de cantidad",b,1),money("Cambio en los ingresos",r*s-p*q)];
 }},
 {name:"VAN y TIR",title:"¿Qué valen hoy cinco años de flujos?",
 note:"Inversión inicial en el año cero. Flujos netos al cierre de cada año para VAN y TIR. La recuperación simple supone flujos uniformes dentro del año y muestra el primer cruce. Solo se calcula TIR con entradas posteriores no negativas y alguna positiva.",
 fields:[["Inversión inicial",10000000],["Descuento anual (%)",12,0,1000],...[2,3,3,4,5].map((v,i)=>signed("Flujo neto · año "+(i+1),v*1e6))],
 check:([i])=>!i&&"La inversión inicial debe ser positiva.",run:investment},
 {name:"EBITDA, ROA y ROE",title:"¿Qué rendimiento generan tus recursos?",
 note:"Usa un mismo periodo. El EBITDA suma depreciación y amortización al resultado operativo (EBIT). ROA y ROE usan utilidad neta sobre activos y patrimonio promedio, respectivamente. Se omite el ROE si el patrimonio promedio no es positivo.",
 fields:[signed("Resultado operativo (EBIT)",8000000),["Depreciación",1200000],["Amortización",300000],signed("Utilidad neta",5000000),["Activos promedio",50000000],signed("Patrimonio promedio",25000000)],
 run:([ebit,d,a,n,assets,equity])=>[money("EBITDA",ebit+d+a),percent("ROA",n,assets),percent("ROE",n,equity>0?equity:0)]},
 {name:"LTV y CAC",title:"¿Cuánto aporta un cliente durante su permanencia?",
 note:"Estimación sin descuento con ingreso mensual, margen bruto y tasa de bajas constantes. Divide el aporte mensual por la tasa de bajas y el gasto de captación por los clientes adquiridos en el mismo periodo.",
 fields:[["Ingreso mensual por cliente",50000],rate("Margen bruto (%)",60),rate("Bajas mensuales (%)",5),["Gasto de captación",3000000],units("Clientes nuevos",30)],
 run:([price,margin,churn,spend,n])=>{
  const ltv=churn?price*margin/churn:null,cac=n?spend/n:null;
  return [money("LTV sobre margen bruto",ltv),money("CAC",cac),ratio("LTV / CAC",ltv,cac&&ltv!==null?cac:0),money("Aporte tras captación",ltv===null||cac===null?null:ltv-cac)];
 }},
 {name:"Freemium",title:"¿Cuántos usuarios de pago sostienen el plan gratuito?",
 note:"Proyección mensual. Un usuario de pago deja el plan gratuito. Se redondea el número de suscriptores al entero más cercano. El umbral supone una base de usuarios constante.",
 fields:[units("Usuarios totales",2000),rate("Conversión a pago (%)",5),["Cuota mensual",30000],["Costo por usuario gratuito",500],["Costo por usuario de pago",4000],["Gastos fijos",1000000]],
 run:([n,r,p,f,c,k])=>{
  const paid=Math.round(n*r/100),gain=p-c+f,total=k+n*f;
  const min=total===0?0:gain>0?Math.ceil(total/gain):Infinity;
  return [["Usuarios gratuitos",n-paid],["Usuarios de pago",paid],money("Ingreso mensual recurrente",paid*p),money("Resultado mensual",paid*gain-total),["Usuarios de pago para cubrir costos",min>n?"Fuera de la base actual":min]];
 }},
 {name:"Escenarios",title:"¿Qué cambia si vendes más o menos?",
 note:"Tres proyecciones mensuales independientes. Ajusta precio, cantidad y costo variable unitario por escenario. Los gastos fijos son comunes. Se vende toda la producción.",
 fields:[["Gastos fijos",2000000],...scenarios.flatMap((s,i)=>[units(s+" · unidades",[70,100,130][i]),[s+" · precio",[46000,50000,52000][i]],[s+" · costo unitario",[31000,28000,27000][i]]])],
 run:([fixed,...values])=>scenarios.flatMap((s,i)=>{
  const [q,p,c]=values.slice(i*3,i*3+3),profit=q*(p-c)-fixed;
  return [money(s+" · ventas",q*p),money(s+" · resultado",profit),percent(s+" · margen",profit,q*p)];
 })}
];

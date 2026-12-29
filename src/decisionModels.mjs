export const topics=[
 ["Oferta","¿Qué tendría que ver alguien para elegirte?","Una diseñadora recibe solicitudes de cotización, pero casi nadie responde a su propuesta. Antes de bajar el precio, revisa tres conversaciones recientes. ¿Qué necesitaba entregar cada cliente y qué parte de la propuesta le ayudaba a conseguirlo?","Prueba dos versiones de la misma oferta. En una muestra primero el entregable y en la otra un ejemplo del resultado. Cuenta cuántas personas piden el siguiente paso y registra sus dudas.","idea"],
 ["Operación","¿En qué momento se pierde una semana?","Un equipo entrega tarde aunque cada tarea se hace a tiempo. En un pedido de siete días, dos se dedican a producir y cinco a esperar aprobaciones. Acelerar la producción puede tener poco efecto si nadie sabe quién debe aprobar.","Durante cinco pedidos registra cuándo se solicita y cuándo llega cada aprobación. Prueba asignar una persona responsable y compara las horas de espera.","proceso"],
 ["Precios","¿Cuándo deja menos dinero un pedido más grande?","Una tienda vende diez unidades a $30.000 cada una y gasta $18.000 por unidad. Quedan $120.000 antes de costos fijos. Con un descuento del 20 % y quince unidades quedan $90.000. El pedido creció, pero dejó $30.000 menos.","Calcula cuántas unidades tendrías que vender con el descuento para igualar la contribución anterior. En este ejemplo son veinte, siempre que el costo unitario se mantenga.","problema"]
];
export function simulate(x){
 const [price,cost,units,capacity,fixed,cash,delay,alternative]=x;
 if(x.length!==8||x.some(v=>!Number.isFinite(v)||v<0)||!price||delay>100||![units,capacity].every(Number.isInteger))return null;
 const sold=Math.min(units,capacity),margin=sold*(price-cost)-fixed;
 const flows=[1,2,3,4,5,6].map(m=>cash+margin*m-sold*price*delay/100);
 const scenarios=[-10,0,10].map(change=>{
 const p=price*(100+change)/100;
 return {change,profit:sold*(p-cost)-fixed,needed:p>cost?Math.ceil((fixed+alternative)/(p-cost)):null}
 });
 return {sold,margin,flows,scenarios,gap:margin-alternative};
}
export function compare(a,b){
 return [a,b].map(x=>x.reduce((sum,v,i)=>sum+v*[4,3,2,1][i],0)/10);
}


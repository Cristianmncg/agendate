export const example={price:60000,discount:10,cost:24000,fixed:1800000,marketing:300000,leads:500,clients:80,orders:2,base:100,lost:10,rate:15,capital:5000000,collected:80};
export function model(d,type){
 const sub=type===1,fee=type===2;
 const customers=d.clients+(sub?d.base-d.lost:0);
 const n=customers*(sub?1:d.orders);
 const gross=d.price*(fee?d.rate/100:1);
 const price=Math.round(gross*(100-d.discount)*100)/10000;
 const unit=price-d.cost;
 const revenue=price*n,variable=d.cost*n,fixed=d.fixed+d.marketing;
 const profit=unit*n-fixed,receipts=revenue*d.collected/100;
 const flow=receipts-variable-fixed;
 const cash=d.capital+flow;
 const target=amount=>amount<=0?0:unit<=0?null:Math.ceil(Math.round(amount*10000)/Math.round(unit*10000));
 return {customers,n,price,unit,revenue,variable,fixed,profit,receipts,flow,cash,
 due:revenue-receipts,equity:d.capital+profit,even:target(fixed),
 match:target((gross-d.cost)*n),floor:n?d.cost+fixed/n:null};
}
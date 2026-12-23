import assert from 'node:assert/strict';
import {model,example} from '../src/finance.mjs';
const sale=model(example,0);
assert.equal(sale.even,70);
assert.equal(sale.match,192);
assert.equal(sale.profit,2700000);
assert.equal(model(example,1).customers,170);
assert.equal(model(example,2).price,8100);
assert.equal(model(example,2).even,null);
assert.equal(model({...example,clients:0},0).floor,null);
assert.ok(model({...example,capital:0,collected:0},0).cash<0);
for(let type=0;type<3;type++)for(let discount=0;discount<=100;discount++){
 const m=model({...example,discount,price:68301},type);
 assert.ok(Math.abs(m.cash+m.due-m.equity)<0.00001);
 if(m.even!==null)assert.ok(m.unit*m.even>=m.fixed-0.00001&&m.unit*(m.even-1)<m.fixed);
}
console.log("303 escenarios y casos límite verificados");
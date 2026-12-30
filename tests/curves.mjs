import assert from 'node:assert/strict';
import {balance,accumulated} from '../src/curves.mjs';
import {model,example} from '../src/finance.mjs';
for(const type of [0,1,2]){
 for(const cost of [0,24000,54000,80000]){
  const m=model({...example,cost},type);
  const line=balance(m.price,cost,m.fixed,m.n);
  const [income,expenses]=line.at(m.n);
  assert.equal(income-expenses,m.profit);
  if(m.unit>0){
   const [a,b]=line.at(line.crossing);
   assert.ok(Math.abs(a-b)<1e-6);
   assert.equal(Math.ceil(line.crossing),m.even);
  }else assert.equal(line.crossing,null);
 }
}
assert.equal(balance(9,4,550,20,100).crossing,null);
assert.equal(balance(9,4,0,0).crossing,0);
assert.deepEqual(accumulated([100,0,30,80]),[[-100,-100],[-70,-70],[10,10]]);
assert.ok(Math.abs(accumulated([100,10,110])[1][1])<1e-8);
console.log("Cruces, límites y flujos descontados verificados");

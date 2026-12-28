import assert from "node:assert/strict";
import {jsPDF} from "jspdf";
import {reading,valuePdf} from "../src/valueMap.mjs";
const scores=[[4,2,3,3,2,2],[4,4,4,3,3,3]];
assert.match(reading(scores),/Comunicación.*\+2/);
assert.match(reading([...scores].reverse()),/retroceso/);
assert.throws(()=>valuePdf(jsPDF,{scores:[[],[]]}));
for(const pair of [scores,[[],scores[1]],[scores[0],[]]]){
 const doc=valuePdf(jsPDF,{scores:pair,notes:"PRIVATE-NOTE",assessment:"PRIVATE-NOTE"});
 assert.ok(!doc.output().includes("PRIVATE-NOTE"));
 assert.equal(doc.getNumberOfPages(),1);
}
const big=valuePdf(jsPDF,{scores,mapTitle:"W".repeat(80),mapIntro:"M".repeat(180),mapConclusion:"A".repeat(440),mapDecision:"M".repeat(260),opps:Array(5).fill({text:"W".repeat(80),impact:"Alto",effort:"Bajo"})});
assert.ok(big.getNumberOfPages()>1);
console.log("Mapa, lectura comparativa, privacidad y paginación correctos");

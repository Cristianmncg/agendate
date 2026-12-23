export function workbook(X,rows){
 rows=rows.flatMap(row=>row.length===1&&row[0].length>82?row[0].match(/.{1,82}(?:\s|$)/g).map(s=>[s.trim()]):[row]);
 const book=X.utils.book_new(),sheet=X.utils.aoa_to_sheet(rows);
 sheet["!merges"]=rows.flatMap((row,r)=>row.length===1?[{s:{r,c:0},e:{r,c:2}}]:[]);
 sheet["!cols"]=[{wch:50},{wch:36},{wch:14}];
 X.utils.book_append_sheet(book,sheet,"Análisis");
 return book;
}
export function pdfReport(PDF,rows){
 const doc=new PDF();
 doc.setFillColor(25,24,22);doc.rect(0,0,210,32,"F");
 doc.setTextColor(255,148,55);doc.setFontSize(12);doc.text("Gestiona con Cristian    /    Laboratorio de valor",15,13);
 doc.setTextColor(255);doc.setFontSize(16);doc.text(rows[0][0],15,24);
 let y=43;
 for(const [label,v,u] of rows.slice(1)){
  const header=v===undefined;
  doc.setFontSize(header?12:10);doc.setTextColor(32);
  const lines=doc.splitTextToSize(label,header?180:105);
  const value=typeof v==="number"?v.toLocaleString("es-CO",{maximumFractionDigits:4}):v;
  const right=header?[]:doc.splitTextToSize([value,u].filter(Boolean).join(" "),68);
  const height=Math.max(lines.length,right.length)*5+5;
  if(y+height>282){doc.addPage();y=18}
  if(header){doc.setFillColor(255,226,199);doc.rect(13,y-5,184,height-1,"F")}
  doc.text(lines,16,y);
  if(right.length)doc.text(right,194,y,{align:"right"});
  y+=height;
 }
 return doc;
}
export async function download(format,rows){
 if(format==="PDF"){
  const {jsPDF}=await import("jspdf");
  pdfReport(jsPDF,rows).save("laboratorio.pdf");
 }else{
  const X=await import("xlsx");
  X.writeFile(workbook(X,rows),"laboratorio.xlsx");
 }
}
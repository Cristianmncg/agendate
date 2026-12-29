import fs from 'node:fs';
import {recover} from './archive.mjs';
const [, ,archive,key,dest]=process.argv;
if(!archive||!key)throw Error('Indica archivo .age, identidad.agekey y, opcionalmente, destino privado');
const bytes=await recover(fs.readFileSync(archive),key);
if(bytes.subarray(0,5).toString()==='PGDMP')console.log('Archivo PostgreSQL verificado. Usa pg_restore en un servidor aislado.');
else console.log('Copia lógica JSON verificada. Tablas:',Object.keys(JSON.parse(bytes).tables).length);
if(dest)fs.writeFileSync(dest,bytes,{flag:'wx',mode:0o600});

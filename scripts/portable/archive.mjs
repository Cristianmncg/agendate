import fs from 'node:fs';
import {Encrypter,Decrypter} from 'age-encryption';
import {createHash} from 'node:crypto';
export async function encrypt(bytes){
 const encoder=new Encrypter();
 encoder.addRecipient(fs.readFileSync(new URL('./recipient.txt',import.meta.url),'utf8').trim());
 return Buffer.from(await encoder.encrypt(bytes));
}
export async function recover(bytes,keyPath){
 const decoder=new Decrypter();
 decoder.addIdentity(fs.readFileSync(keyPath,'utf8').trim());
 return Buffer.from(await decoder.decrypt(bytes));
}
export function tier(date){
 if(date.getUTCDate()===1)return 'monthly';
 return date.getUTCDay()===0?'weekly':'daily';
}
export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

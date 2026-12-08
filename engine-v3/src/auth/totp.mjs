// Kody z aplikacji uwierzytelniającej (RFC 6238: SHA-1, 6 cyfr, okno 30 s).
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newTotpSecret=()=>[...randomBytes(32)].map(b=>alphabet[b&31]).join('');
function decode(secret){
 let bits='';for(const char of secret)bits+=alphabet.indexOf(char).toString(2).padStart(5,'0');
 return Buffer.from(bits.match(/.{8}/g).map(byte=>parseInt(byte,2)));
}
export function totpCode(secret,step){
 const message=Buffer.alloc(8);message.writeBigUInt64BE(BigInt(step));
 const hash=createHmac('sha1',decode(secret)).update(message).digest();
 return String((hash.readUInt32BE(hash[19]&15)&0x7fffffff)%1e6).padStart(6,'0');
}
// Zwraca numer okna pasującego kodu (z tolerancją jednego na zegar telefonu) albo null.
export function matchTotp(secret,code,now=Date.now()){
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return null;
 const current=Math.floor(now/30000);
 return [current-1,current,current+1].find(step=>timingSafeEqual(Buffer.from(totpCode(secret,step)),Buffer.from(code)))??null;
}

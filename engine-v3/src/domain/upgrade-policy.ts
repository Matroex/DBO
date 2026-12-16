const blocked=new Set(['chi','symbol','znak','stroj','stroj treningowy','esencja','scouter','tytul']);
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function standardUpgradeAllowed(slot:string,name='',extra:readonly string[]=[]):boolean{
 if(extra.some(value=>normalize(value)===normalize(slot)))return false;
 const normalizedName=normalize(name);
 return !blocked.has(normalize(slot))&&![...blocked].some(category=>normalizedName===category||normalizedName.startsWith(category+' '));
}

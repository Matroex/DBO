// Pamięć zapytań odczytu w obrębie jednej transakcji (np. jednego rozliczenia walki).
// Rozliczenie 1000 zdarzeń robiło ok. 10 000 zapytań, bo każde zabicie od nowa czytało te same reguły,
// przeciwnika i statystyki gracza. Zapis do tabeli unieważnia wszystkie odczyty, które z niej korzystały.
// shortcut: rozpoznaje tabele po FROM/JOIN, więc zapytania z przecinkiem po FROM nie są pamiętane; objęty tylko jeden klient.
const volatile=/\bfor\s+(?:update|share|no\s+key\s+update)\b|\bnextval\b|\brandom\s*\(|\bnow\s*\(|clock_timestamp|current_timestamp|statement_timestamp|transaction_timestamp|pg_advisory/i;
const tablesOf=sql=>[...sql.matchAll(/\b(?:from|join)\s+([a-z_][a-z0-9_]*)/gi)].map(m=>m[1].toLowerCase());
const writeTarget=sql=>/^\s*(?:insert\s+into|update|delete\s+from|lock\s+table(?:\s+only)?)\s+([a-z_][a-z0-9_]*)/i.exec(sql)?.[1]?.toLowerCase()??null;
export function memoizeReads(client){
 const cache=new Map();
 const forget=table=>{for(const [key,entry] of cache)if(!table||entry.tables.includes(table))cache.delete(key);};
 return new Proxy(client,{get(target,prop){
  if(prop!=='query'){const value=target[prop];return typeof value==='function'?value.bind(target):value;}
  return (text,values,...rest)=>{
   if(typeof text!=='string'||rest.length||(values!==undefined&&!Array.isArray(values))){forget();return target.query(text,values,...rest);}
   if(/^\s*select\b/i.test(text)){
    const tables=tablesOf(text);
    if(!tables.length||volatile.test(text)||/\bfrom\s+[a-z_][a-z0-9_.]*(?:\s+(?:as\s+)?[a-z_][a-z0-9_]*)?\s*,/i.test(text))return target.query(text,values);
    const key=text+'\0'+JSON.stringify(values??[]),hit=cache.get(key);
    if(hit)return Promise.resolve(structuredClone(hit.result));
    return target.query(text,values).then(result=>{cache.set(key,{tables,result:structuredClone({rows:result.rows,rowCount:result.rowCount,command:result.command})});return result;});
   }
   if(/^\s*(?:begin|commit|savepoint|release|set\b|show\b)/i.test(text))return target.query(text,values);
   const table=writeTarget(text);
   // Nieznany zapis (np. WITH ... INSERT) unieważnia wszystko; sam zapis zawsze idzie do bazy.
   forget(table);
   return target.query(text,values);
  };
 }});
}

// PostgreSQL układał plan każdego zapytania od nowa (pod obciążeniem dłużej niż samo wykonanie).
// Nazwane zapytanie jest planowane raz na połączenie. Limit nazw chroni pamięć przed zapytaniami składanymi w locie.
export function namedQuery(query,limit=500){
 const names=new Map();
 return function(text,values,...rest){
  if(typeof text==='string'&&Array.isArray(values)&&values.length){
   let name=names.get(text);
   if(!name&&names.size<limit){name='q'+names.size;names.set(text,name);}
   if(name)return query.call(this,{name,text,values},...rest);
  }
  return query.call(this,text,values,...rest);
 };
}
export function prepareStatements(pool){
 const names=new WeakSet();
 let named=null;
 pool.on('connect',client=>{
  if(names.has(client))return;
  names.add(client);
  // Wspólny słownik nazw: ta sama treść ma tę samą nazwę na każdym połączeniu.
  named??=namedQuery(client.query);
  client.query=named;
 });
}

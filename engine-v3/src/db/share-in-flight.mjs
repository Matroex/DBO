// Równoległe wywołania dla tej samej puli dzielą jedno trwające sprawdzenie. Nic nie zostaje po jego
// zakończeniu, więc następne wywołanie pyta bazę od nowa.
export function shareInFlight(check){
 const running=new WeakMap();
 return pool=>{
  if(!pool)return check(pool);
  let result=running.get(pool);
  if(!result)running.set(pool,result=check(pool).finally(()=>running.delete(pool)));
  return result;
 };
}

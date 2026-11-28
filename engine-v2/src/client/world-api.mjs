// Browser-compatible transport; deliberately not attached to the legacy UI.
export function createWorldApi({baseUrl='',getToken,fetchImpl=globalThis.fetch}){
 const id=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 async function call(characterId,action,payload){
  if(!id.test(characterId))throw Error('invalid_character');
  const token=await getToken();if(!token)throw Error('unauthorized');
  const path='/api/v1/characters/'+characterId+'/world-battle'+(action?'/'+action:'');
  const res=await fetchImpl(baseUrl.replace(/\/$/,'')+path,{method:action?'POST':'GET',headers:{Authorization:'Bearer '+token,...(action?{'Content-Type':'application/json'}:{})},...(action?{body:JSON.stringify(payload)}:{}),cache:'no-store'});
  const data=await res.json();
  if(!res.ok){const e=Error(data.error??'world_request_failed');e.status=res.status;throw e;}
  return data;
 }
 return {status:id=>call(id),start:(id,encounterId)=>call(id,'start',{encounterId}),settle:(id,battleId)=>call(id,'settle',{battleId}),stop:(id,battleId)=>call(id,'stop',{battleId}),claim:(id,battleId,sell=[])=>call(id,'claim',{battleId,sell})};
}

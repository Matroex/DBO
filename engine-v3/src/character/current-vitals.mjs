function check(h){for(const k of ['hp','ki','maxHp','maxKi'])if(!Number.isFinite(h[k])||h[k]<0)throw Error('Invalid current vitals');}
export async function restoreVitals(c,id,h){
 check(h);
 const row=(await c.query('SELECT hp,ki FROM character_current_vitals WHERE character_id=$1',[id])).rows[0];
 if(row){
  const savedHp=Number(row.hp);
  h.hp=savedHp===0?h.maxHp:Math.min(h.maxHp,savedHp);
  h.ki=Math.min(h.maxKi,Number(row.ki));
  check(h);
 }
}
// onlyChanged: te same HP/KI nie tworzą nowej wersji wiersza. updated_at zostaje wtedy stare, a od niego liczy się regeneracja poza walką, więc wolno to tylko w trwającej walce.
export async function saveVitals(c,id,h,{onlyChanged=false}={}){
 check(h);
 await c.query('INSERT INTO character_current_vitals(character_id,hp,ki) VALUES($1,$2,$3) ON CONFLICT(character_id) DO UPDATE SET hp=excluded.hp,ki=excluded.ki,updated_at=now() WHERE NOT $4 OR character_current_vitals.hp<>excluded.hp OR character_current_vitals.ki<>excluded.ki',[id,Math.min(h.hp,h.maxHp),Math.min(h.ki,h.maxKi),onlyChanged]);
}

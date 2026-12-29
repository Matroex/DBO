// Tytuły administracji nadaje wyłącznie Twórca (rola admin): tytuł trafia do postaci, rola do jej konta.
// Zeno = rola gm (narzędzia GM bez panelu twórcy), Bóg Światów i Bóg Zniszczenia = rola moderator (tylko czat).
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const staffTitles=Object.freeze({
 zeno:Object.freeze({id:'title-zeno',role:'gm'}),
 'bog-swiatow':Object.freeze({id:'title-bog-swiatow',role:'moderator'}),
 'bog-zniszczenia':Object.freeze({id:'title-bog-zniszczenia',role:'moderator'})
});
const titleIds=Object.values(staffTitles).map(t=>t.id);
// [T-003] Sprite GM na mapie: tytuł Zeno albo Twórcy. Rola też, bo tytuł można odblokować z samego przedmiotu.
export const devilFormId='gm:devil-form';
const lookFrom=id=>`FROM character_titles gt JOIN characters gc ON gc.id=gt.character_id JOIN account_roles gr ON gr.account_id=gc.account_id AND gr.role IN ('gm','admin') WHERE gt.character_id=${id} AND gt.title_id IN ('title-zeno','title-tworca')`;
// Podzapytanie: null = zwykły wygląd, false = sprite GM, true = włączona Devil form.
export const devilFormSql=characterId=>`(SELECT bool_or(gt.devil_form) ${lookFrom(characterId)})`;
export async function setDevilForm(c,characterId,on){
 const {rowCount}=await c.query(`UPDATE character_titles SET devil_form=$2 WHERE title_id IN ('title-zeno','title-tworca') AND character_id=(SELECT gt.character_id ${lookFrom('$1')} LIMIT 1)`,[characterId,on]);
 if(!rowCount)throw Error('technique_locked');
}
export async function setStaffTitle(pool,actorId,{characterId,title}){
 if(typeof characterId!=='string'||!uuid.test(characterId)||!(title===null||Object.hasOwn(staffTitles,title)))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const mine=(await c.query('SELECT role FROM account_roles WHERE account_id=$1',[actorId])).rows.map(r=>r.role);
  if(!mine.includes('admin'))throw Error('forbidden');
  const {rows:[target]}=await c.query('SELECT id,name,account_id FROM characters WHERE id=$1 AND account_id IS NOT NULL FOR UPDATE',[characterId]);
  if(!target)throw Error('not_found');
  const theirs=(await c.query('SELECT role FROM account_roles WHERE account_id=$1',[target.account_id])).rows.map(r=>r.role);
  // Twórcy (rola admin) nie da się zmienić z poziomu gry, także sobie.
  if(theirs.includes('admin'))throw Error('forbidden');
  // Konto ma najwyżej jeden tytuł administracji: poprzedni schodzi razem z rolą.
  await c.query('DELETE FROM character_titles WHERE title_id=ANY($1) AND character_id IN (SELECT id FROM characters WHERE account_id=$2)',[titleIds,target.account_id]);
  await c.query("DELETE FROM account_roles WHERE account_id=$1 AND role IN ('gm','moderator')",[target.account_id]);
  if(title!==null){
   const {id,role}=staffTitles[title];
   await c.query('INSERT INTO account_roles(account_id,role) VALUES($1,$2)',[target.account_id,role]);
   await c.query('INSERT INTO character_titles(character_id,title_id,active) VALUES($1,$2,NOT EXISTS(SELECT 1 FROM character_titles WHERE character_id=$1 AND active))',[target.id,id]);
  }
  await c.query('INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,$2,$3,$4::jsonb)',[actorId,'staff_title',target.id,JSON.stringify({title})]);
  await c.query('COMMIT');
  return {characterId:target.id,name:target.name,title};
 }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
}
export function staffTitleHandler(auth,pool){
 return async(req,path)=>{
  if(path!=='/api/v1/gm/staff-title')return null;
  if(req.method!=='POST')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  if(!account.roles?.includes('admin'))return {status:403,body:{error:'forbidden'}};
  let input;
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['characterId','title'].includes(k)))throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:await setStaffTitle(pool,account.id,input)};}
  catch(error){
   const status={invalid_request:400,forbidden:403,not_found:404}[error.message];
   if(!status)throw error;
   return {status,body:{error:error.message}};
  }
 };
}

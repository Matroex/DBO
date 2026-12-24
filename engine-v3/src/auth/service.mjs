import {hashPassword,verifyPassword,newSession,sessionHash} from './credentials.mjs';
import {matchTotp} from './totp.mjs';
export class AuthService {
 constructor(pool,{mailer=null}={}){this.pool=pool;this.mailer=mailer;}
 async register(login,password,{terms=null}={}){
  if(typeof login!=='string'||! /^[a-zA-Z0-9_]{3,32}$/.test(login))throw Error('Invalid login');
  const hash=await hashPassword(password);
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN');
   const {rows:[account]}=await db.query('INSERT INTO accounts(login,password_hash,terms_version,terms_accepted_at) VALUES($1,$2,$3::text,CASE WHEN $3::text IS NULL THEN NULL ELSE now() END) RETURNING id,login',[login,hash,terms]);
   await db.query("INSERT INTO account_roles(account_id,role) VALUES($1,'player')",[account.id]);
   await db.query('COMMIT');return account;
  }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
 }
 // Sesja gry wygasa po godzinie bez akcji gracza; narzędzia (kreator, kowal) zachowują 24 h.
 async login(login,password,{game=false,code=''}={}){
  if(typeof login!=='string'||login.length>64||typeof password!=='string'||Buffer.byteLength(password)>256)return null;
  const {rows:[account]}=await this.pool.query('SELECT id,password_hash,totp_secret FROM accounts WHERE lower(login)=lower($1)',[login]);
  const dummy='scrypt-v1:'+'0'.repeat(32)+':'+'0'.repeat(128);
  const valid=await verifyPassword(password,account?.password_hash??dummy);
  if(!account||!valid)return null;
  // O kod pytamy dopiero po poprawnym haśle.
  let step=null;
  if(account.totp_secret){
   if(!code)throw Error('totp_required');
   step=matchTotp(account.totp_secret,code);
   if(step===null)throw Error('invalid_code');
  }
  const {token,hash}=newSession();
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN');
   // Hasło mogło się zmienić między sprawdzeniem a blokadą (reset): wtedy nie wydajemy sesji.
   const {rows:[current]}=await db.query('SELECT password_hash,totp_secret,banned_at FROM accounts WHERE id=$1 FOR UPDATE',[account.id]);
   if(current?.password_hash!==account.password_hash||current.totp_secret!==account.totp_secret){await db.query('ROLLBACK');return null;}
   if(current.banned_at)throw Error('account_banned');
   // Każdy kod działa tylko raz.
   if(step!==null&&!(await db.query('UPDATE accounts SET totp_last_step=$2 WHERE id=$1 AND (totp_last_step IS NULL OR totp_last_step<$2)',[account.id,step])).rowCount)throw Error('invalid_code');
   await db.query('DELETE FROM sessions WHERE account_id=$1 AND expires_at<=now()',[account.id]);
   await db.query("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+$3::interval)",[hash,account.id,game?'1 hour':'24 hours']);
   await db.query('COMMIT');
  }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
  return token;
 }
 async authenticate(token){
  let hash;try{hash=sessionHash(token);}catch{return null;}
  const {rows:[account]}=await this.pool.query("SELECT a.id,a.login,a.email,ARRAY(SELECT role FROM account_roles WHERE account_id=a.id ORDER BY role) AS roles FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=$1 AND s.expires_at>now() AND a.banned_at IS NULL",[hash]);
  return account??null;
 }
 // Przedłuża tylko żywą sesję i nigdy jej nie skraca.
 async touch(token){
  let hash;try{hash=sessionHash(token);}catch{return false;}
  const {rowCount}=await this.pool.query("UPDATE sessions SET expires_at=GREATEST(expires_at,now()+interval '1 hour') WHERE token_hash=$1 AND expires_at>now()",[hash]);
  return rowCount>0;
 }
 async logout(token){
  let hash;try{hash=sessionHash(token);}catch{return;}
  await this.pool.query('DELETE FROM sessions WHERE token_hash=$1',[hash]);
 }
 // Transakcja z blokadą konta, żeby zmiany hasła, e-maila i linków nie mijały się nawzajem.
 async locked(accountId,work){
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN');
   const {rows:[account]}=await db.query('SELECT password_hash FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
   const result=account?await work(db,account):null;
   await db.query('COMMIT');return result;
  }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
 }
 async passwordHashFor(accountId,password){
  const {rows:[account]}=await this.pool.query('SELECT password_hash FROM accounts WHERE id=$1',[accountId]);
  return account&&await verifyPassword(password,account.password_hash)?account.password_hash:null;
 }
 // Nowe hasło wylogowuje pozostałe urządzenia i unieważnia wysłane linki.
 async changePassword(accountId,token,current,password){
  const old=await this.passwordHashFor(accountId,current);
  if(!old)return false;
  const hash=await hashPassword(password),keep=sessionHash(token);
  return this.locked(accountId,async(db,account)=>{
   if(account.password_hash!==old)return false;
   await db.query('UPDATE accounts SET password_hash=$2 WHERE id=$1',[accountId,hash]);
   await db.query('DELETE FROM sessions WHERE account_id=$1 AND token_hash<>$2',[accountId,keep]);
   await db.query('DELETE FROM account_tokens WHERE account_id=$1',[accountId]);
   return true;
  });
 }
 // Najwyżej jeden link danego rodzaju na 2 minuty, żeby nikt nie zasypał cudzej skrzynki.
 async sendLink(accountId,email,purpose,reserve=()=>()=>{}){
  const {token,hash}=newSession();
  /** @type {(()=>void)|undefined} */
  let free;
  try{
   const created=await this.locked(accountId,async db=>{
    const recent=await db.query("SELECT 1 FROM account_tokens WHERE account_id=$1 AND purpose=$2 AND created_at>now()-interval '2 minutes'",[accountId,purpose]);
    if(recent.rowCount)return false;
    // Miejsce w limicie wysyłek: dopiero gdy mail ma wyjść i przed usunięciem starego linku.
    free=reserve();
    await db.query('DELETE FROM account_tokens WHERE account_id=$1 AND purpose=$2',[accountId,purpose]);
    await db.query('INSERT INTO account_tokens(token_hash,account_id,purpose,email,expires_at) VALUES($1,$2,$3,$4,now()+$5::interval)',[hash,accountId,purpose,email,purpose==='reset_password'?'30 minutes':'24 hours']);
    return true;
   });
   if(!created)return false;
   try{await this.mailer(purpose,email,token);}
   catch(e){await this.pool.query('DELETE FROM account_tokens WHERE token_hash=$1',[hash]);throw Error('mail_failed',{cause:e});}
   return true;
  }finally{free?.();}
 }
 // Zwraca false, gdy hasło jest złe; adres zapisze dopiero kliknięcie linku.
 async changeEmail(accountId,password,email,send=(...link)=>this.sendLink(...link)){
  if(!await this.passwordHashFor(accountId,password))return false;
  await send(accountId,email,'verify_email');
  return true;
 }
 async forgotPassword(email){
  const {rows:[account]}=await this.pool.query('SELECT id,email FROM accounts WHERE lower(email)=lower($1)',[email]);
  if(account)await this.sendLink(account.id,account.email,'reset_password');
 }
 async useLink(token,purpose,work){
  let hash;try{hash=sessionHash(token);}catch{return false;}
  const {rows:[link]}=await this.pool.query('SELECT account_id FROM account_tokens WHERE token_hash=$1 AND purpose=$2 AND expires_at>now()',[hash,purpose]);
  if(!link)return false;
  return Boolean(await this.locked(link.account_id,async db=>{
   const {rows:[used]}=await db.query('DELETE FROM account_tokens WHERE token_hash=$1 AND purpose=$2 AND expires_at>now() RETURNING email',[hash,purpose]);
   if(!used)return false;
   await work(db,link.account_id,used.email);
   return true;
  }));
 }
 async verifyEmail(token){
  return this.useLink(token,'verify_email',async(db,accountId,email)=>{
   await db.query('UPDATE accounts SET email=$2 WHERE id=$1',[accountId,email]);
   // Linki resetu wysłane na poprzedni adres przestają działać.
   await db.query("DELETE FROM account_tokens WHERE account_id=$1 AND purpose='reset_password'",[accountId]);
  });
 }
 async resetPassword(token,password){
  const hash=await hashPassword(password);
  return this.useLink(token,'reset_password',async(db,accountId)=>{
   await db.query('UPDATE accounts SET password_hash=$2 WHERE id=$1',[accountId,hash]);
   await db.query('DELETE FROM sessions WHERE account_id=$1',[accountId]);
   await db.query('DELETE FROM account_tokens WHERE account_id=$1',[accountId]);
  });
 }
}

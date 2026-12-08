// Włącza albo wyłącza drugi składnik logowania. Uruchamiane tylko na serwerze, nie przez grę.
import {createInterface} from 'node:readline/promises';
import pg from 'pg';
import {newTotpSecret,matchTotp} from '../src/auth/totp.mjs';
const [login,flag]=process.argv.slice(2);
if(!login||flag&&flag!=='--off'||!process.env.DATABASE_URL&&!process.env.PGHOST)throw Error('Usage: node tools/admin-totp.mjs <existing-login> [--off] with database environment');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 const {rows:[account]}=await pool.query('SELECT id FROM accounts WHERE lower(login)=lower($1)',[login]);
 if(!account)throw Error('Account not found');
 let secret=null,step=null;
 if(!flag){
  secret=newTotpSecret();
  console.log('W aplikacji uwierzytelniającej wybierz „Wpisz klucz” (typ: oparty na czasie) i przepisz:\n\n  Konto: DBOidle '+login+'\n  Klucz: '+secret.match(/.{4}/g).join(' ')+'\n\nKlucza nikomu nie wysyłaj.');
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  const code=await prompt.question('Kod z aplikacji: ');prompt.close();
  step=matchTotp(secret,code.replaceAll(' ',''));
  // Zapis dopiero po poprawnym kodzie, żeby literówka w kluczu nie zablokowała konta.
  if(step===null)throw Error('Kod się nie zgadza; niczego nie zmieniono');
 }
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('UPDATE accounts SET totp_secret=$2,totp_last_step=$3 WHERE id=$1',[account.id,secret,step]);
  await c.query('DELETE FROM sessions WHERE account_id=$1',[account.id]);
  await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,$2,($1::uuid)::text,'{\"source\":\"operator-cli\"}'::jsonb)",[account.id,secret?'local_totp_enabled':'local_totp_disabled']);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 console.log(secret?'Włączone. Sesje tego konta zostały wylogowane.':'Wyłączone. Sesje tego konta zostały wylogowane.');
}finally{await pool.end();}

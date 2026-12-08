// Nadaje albo odbiera rolę gm. GM moderuje czat, ale też rozdaje przedmioty, statystyki i pocztę.
import pg from 'pg';
const [login,flag]=process.argv.slice(2);
if(!login||flag&&flag!=='--off'||!process.env.DATABASE_URL&&!process.env.PGHOST)throw Error('Usage: node tools/grant-gm.mjs <existing-login> [--off] with database environment');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
const c=await pool.connect();
try{
 await c.query('BEGIN');
 const {rows:[a]}=await c.query('SELECT id FROM accounts WHERE lower(login)=lower($1) FOR UPDATE',[login]);
 if(!a)throw Error('Account not found');
 const changed=await c.query(flag?"DELETE FROM account_roles WHERE account_id=$1 AND role='gm'":"INSERT INTO account_roles(account_id,role) VALUES($1,'gm') ON CONFLICT DO NOTHING",[a.id]);
 if(changed.rowCount)await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,$2,($1::uuid)::text,'{\"source\":\"operator-cli\"}'::jsonb)",[a.id,flag?'local_gm_revoked':'local_gm_granted']);
 await c.query('COMMIT');console.log(!changed.rowCount?'Nic do zmiany':flag?'Rola gm odebrana':'Rola gm nadana');
}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}

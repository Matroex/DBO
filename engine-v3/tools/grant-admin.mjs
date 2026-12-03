import pg from 'pg';
const login=process.argv[2];
if(!login||!process.env.DATABASE_URL&&!process.env.PGHOST)throw Error('Usage: node tools/grant-admin.mjs <existing-login> with database environment');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
const c=await pool.connect();
try{
 await c.query('BEGIN');
 const {rows:[a]}=await c.query('SELECT id FROM accounts WHERE lower(login)=lower($1) FOR UPDATE',[login]);
 if(!a)throw Error('Account not found');
 const added=await c.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin') ON CONFLICT DO NOTHING",[a.id]);
 if(added.rowCount)await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'local_admin_bootstrap',($1::uuid)::text,'{\"source\":\"operator-cli\"}'::jsonb)",[a.id]);
 await c.query('COMMIT');console.log(added.rowCount?'Administrator role granted':'Already administrator');
}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}

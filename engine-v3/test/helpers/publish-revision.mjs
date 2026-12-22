// Test files share one database and run in parallel: the swap must be one transaction,
// otherwise other files see a moment with no published revision.
export async function publishRevision(pool,from,to){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[from]);
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[to]);
  await c.query('COMMIT');
 }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
}

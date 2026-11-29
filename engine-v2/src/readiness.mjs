import {readdir} from 'node:fs/promises';
export async function databaseReady(pool){
 if(!pool)return false;
 try{
  const files=(await readdir(new URL('../migrations/',import.meta.url))).filter(name=>/^\d{3}_[a-z0-9_]+\.sql$/.test(name));
  if(!files.length||new Set(files.map(name=>name.slice(0,3))).size!==files.length)return false;
  const versions=files.map(name=>name.slice(0,-4));
  const {rows}=await pool.query('SELECT version FROM schema_migrations WHERE version=ANY($1::text[])',[versions]);
  const applied=new Set(rows.map(row=>row.version));
  return versions.every(version=>applied.has(version));
 }catch{return false;}
}

import {readdir} from 'node:fs/promises';
import {boundedQuery} from './db/bounded-query.mjs';
import {shareInFlight} from './db/share-in-flight.mjs';
// Pliki migracji nie zmieniają się w trakcie działania procesu, więc katalog czytamy raz. Nieudany odczyt powtarzamy.
let installed=null;
const installedVersions=()=>installed??=readdir(new URL('../migrations/',import.meta.url)).then(names=>{
 const files=names.filter(name=>/^\d{3}_[a-z0-9_]+\.sql$/.test(name));
 if(!files.length||new Set(files.map(name=>name.slice(0,3))).size!==files.length)throw Error('Invalid migration files');
 return files.map(name=>name.slice(0,-4));
}).catch(error=>{installed=null;throw error;});
export const databaseReady=shareInFlight(async pool=>{
 if(!pool)return false;
 try{
  const versions=await installedVersions();
  const {rows}=await boundedQuery(pool).query('SELECT version FROM schema_migrations');
  const applied=new Set(rows.map(row=>row.version));
  return applied.size===versions.length&&versions.every(version=>applied.has(version));
 }catch{return false;}
});

import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {importLegacyAccount} from './import-legacy-test-account.mjs';

const args=process.argv.slice(2);
const apply=args[0]==='--apply';
const [file,legacyLogin,accountId]=apply?args.slice(1):args;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
if(args.length!==(apply?4:3)||!file||file.startsWith('-')||!legacyLogin||!uuid.test(accountId??'')||!process.env.DATABASE_URL){
 throw Error('Usage: node tools/import-legacy-account.mjs [--apply] export.json legacy-login target-account-uuid (set DATABASE_URL)');
}
const url=new URL(process.env.DATABASE_URL);
const targetDatabase=decodeURIComponent(url.pathname.slice(1));
if(!['postgres:','postgresql:'].includes(url.protocol)||!targetDatabase||targetDatabase.includes('/'))throw Error('DATABASE_URL must name the target PostgreSQL database');
const bundle=JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:5000});
try{
 const result=await importLegacyAccount(pool,{bundle,legacyLogin,accountId},{targetDatabase,dryRun:!apply});
 console.log(JSON.stringify({mode:apply?'applied':'dry_run',...result}));
}finally{await pool.end();}

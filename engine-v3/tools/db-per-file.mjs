// Preloaded by test-db.mjs: each test file gets its own copy of the migrated template database,
// so data, published content and locks of one file never reach another. docs/adr/0006-baza-na-plik-testowy.md
import {basename} from 'node:path';
import pg from 'pg';

// NODE_TEST_CONTEXT is set only in the process of a single test file, not in the runner.
if(process.env.NODE_TEST_CONTEXT&&process.env.DATABASE_URL?.endsWith('/dbo_template')){
 const url=new URL(process.env.DATABASE_URL);
 const name=basename(process.argv[1],'.mjs').toLowerCase().replace(/[^a-z0-9]+/g,'_').slice(0,63);
 url.pathname='/postgres';
 const admin=new pg.Client({connectionString:url.href});
 await admin.connect();
 try{await admin.query(`CREATE DATABASE ${name} TEMPLATE dbo_template`);}finally{await admin.end();}
 url.pathname='/'+name;
 process.env.DATABASE_URL=url.href;
}

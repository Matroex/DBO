// Which tests need a database. test-db.mjs runs all of them except those that need the workflow's own stack.
import {readdirSync,readFileSync} from 'node:fs';

// They need databases with fixed names, a dump or a browser: .github/workflows/engine-v3-db.yml runs them one by one.
export const ownStack=['backup-restore-db.integration.mjs','legacy-import-db.integration.mjs','online-process-db.integration.mjs','starter-journey-db.integration.mjs'];

const tests=new URL('../test/',import.meta.url);
export const databaseTests=()=>readdirSync(tests).filter(name=>name.endsWith('.integration.mjs')
 ||(name.endsWith('.test.mjs')&&readFileSync(new URL(name,tests),'utf8').includes('DATABASE_URL')));

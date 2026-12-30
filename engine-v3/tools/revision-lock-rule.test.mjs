import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {ESLint} from 'eslint';

// Runs the project config, so loosening the rule in eslint.config.mjs fails here.
// With CI=true typescript-eslint would parse the file on disk instead of the probe text.
process.env.TSESTREE_SINGLE_RUN='false';
const eslint=new ESLint({cwd:fileURLToPath(new URL('..',import.meta.url))});
// One file per config block that carries the rule, and both ways of writing SQL: a string and a template.
const files=['src/content/studio-repository.mjs','src/battle/world-map-names.mjs','src/application/api.ts'];
const probes=sql=>files.flatMap(filePath=>[`\`${sql}\``,JSON.stringify(sql)].map(async text=>{
 const [result]=await eslint.lintText(`export const sql=${text};\n`,{filePath});
 assert.deepEqual(result.messages.filter(message=>message.fatal),[],filePath);
 return result.messages.some(message=>message.message.includes('FOR NO KEY UPDATE'));
}));
const check=async(sql,expected)=>assert.deepEqual(await Promise.all(probes(sql)),Array(files.length*2).fill(expected),sql);

test('a full row lock on content_revisions is rejected, also through OF and an alias',async()=>{
 for(const sql of [
  'SELECT id FROM content_revisions WHERE id=$1 FOR UPDATE',
  'SELECT r.id FROM content_revisions r WHERE r.id=$1 FOR UPDATE OF r',
  'SELECT r.id FROM content_revisions AS r JOIN characters c ON c.revision_id=r.id FOR UPDATE OF c, r',
  'SELECT id FROM content_revisions FOR UPDATE OF content_revisions',
  'select id from content_revisions where id=$1 for update',
  'SELECT id FROM content_revisions WHERE id=$1 FOR\nUPDATE',
 ])await check(sql,true);
});

test('a weaker lock and a lock on another table are allowed',async()=>{
 for(const sql of [
  'SELECT id FROM content_revisions WHERE id=$1 FOR NO KEY UPDATE',
  'SELECT r.id FROM content_revisions r FOR NO KEY UPDATE OF r',
  'SELECT i.id FROM inventory_items i JOIN content_revisions r ON r.id=i.revision_id FOR UPDATE OF i',
  'SELECT i.id FROM content_revisions r JOIN inventory_items ir ON ir.revision_id=r.id FOR UPDATE OF ir',
 ])await check(sql,false);
});

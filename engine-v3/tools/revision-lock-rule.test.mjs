import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {ESLint} from 'eslint';

// Runs the project config, so loosening the rule in eslint.config.mjs fails here.
// With CI=true typescript-eslint would parse the file on disk instead of the probe text.
process.env.TSESTREE_SINGLE_RUN='false';
const eslint=new ESLint({cwd:fileURLToPath(new URL('..',import.meta.url))});
const rejected=async sql=>(await eslint.lintText(`export const sql=\`${sql}\`;\n`,{filePath:'src/content/studio-repository.mjs'}))[0].messages.some(message=>message.message.includes('FOR NO KEY UPDATE'));

test('a full row lock on content_revisions is rejected, also through OF and an alias',async()=>{
 for(const sql of [
  'SELECT id FROM content_revisions WHERE id=$1 FOR UPDATE',
  'SELECT r.id FROM content_revisions r WHERE r.id=$1 FOR UPDATE OF r',
  'SELECT r.id FROM content_revisions AS r JOIN characters c ON c.revision_id=r.id FOR UPDATE OF c, r',
  'SELECT id FROM content_revisions FOR UPDATE OF content_revisions',
  'select id from content_revisions where id=$1 for update',
  'SELECT id FROM content_revisions WHERE id=$1 FOR\nUPDATE',
 ])assert.equal(await rejected(sql),true,sql);
});

test('a weaker lock and a lock on another table are allowed',async()=>{
 for(const sql of [
  'SELECT id FROM content_revisions WHERE id=$1 FOR NO KEY UPDATE',
  'SELECT r.id FROM content_revisions r FOR NO KEY UPDATE OF r',
  'SELECT i.id FROM inventory_items i JOIN content_revisions r ON r.id=i.revision_id FOR UPDATE OF i',
  'SELECT i.id FROM content_revisions r JOIN inventory_items ir ON ir.revision_id=r.id FOR UPDATE OF ir',
 ])assert.equal(await rejected(sql),false,sql);
});

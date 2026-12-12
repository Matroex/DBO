import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/play.html',import.meta.url),'utf8');
const code=readFileSync(new URL('../public/play.mjs',import.meta.url),'utf8');
test('every module imported by play.mjs is preloaded by play.html',()=>{
 const preloaded=new Set([...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m=>m[1]));
 const imported=[...code.matchAll(/^import\s+(?:[^'"]*?from\s+)?['"]([^'"]+)['"]/gm)].map(m=>m[1].replace(/^\.\//,'/'));
 assert.ok(preloaded.has('/play.mjs'));
 for(const module of imported)assert.ok(preloaded.has(module),module+' is not preloaded in play.html');
});

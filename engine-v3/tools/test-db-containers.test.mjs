import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {abandoned,here,owner} from './test-db-containers.mjs';

test('only a database whose own run has ended is removed',()=>{
 const ended=spawnSync(process.execPath,['-e','']).pid;
 assert.deepEqual(abandoned([
  'dead '+owner(ended),
  'mine '+owner(),
  'elsewhere otherhost:linux:'+ended,
  'unmarked ',
  'broken '+here+':x',
  ''
 ]),['dead']);
});

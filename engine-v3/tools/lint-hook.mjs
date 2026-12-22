// Claude Code PostToolUse hook: lint the edited engine file and hand errors back to the agent.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {isAbsolute,relative} from 'node:path';

let input='';
for await(const chunk of process.stdin)input+=chunk;
const file=JSON.parse(input).tool_input?.file_path??'';
const root=fileURLToPath(new URL('../',import.meta.url));
const path=relative(root,file);
const eslint=fileURLToPath(new URL('../node_modules/eslint/bin/eslint.js',import.meta.url));
// Files of another checkout are that checkout's business; without npm ci there is nothing to run.
if(!/\.(mjs|cjs|js|ts)$/.test(file)||path.startsWith('..')||isAbsolute(path)||!existsSync(eslint))process.exit(0);
const run=spawnSync(process.execPath,[eslint,'--no-warn-ignored','--pass-on-unpruned-suppressions',path],{cwd:root,encoding:'utf8'});
if(run.status){process.stderr.write(run.stdout+run.stderr);process.exit(2);}

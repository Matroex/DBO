// Claude Code PostToolUse hook: lint the edited engine file and hand errors back to the agent.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {isAbsolute,join,relative} from 'node:path';

let input='';
for await(const chunk of process.stdin)input+=chunk;
const file=JSON.parse(input).tool_input?.file_path??'';
// The file may sit in a worktree under this checkout: lint it with that worktree's own engine.
const repo=fileURLToPath(new URL('../../',import.meta.url));
const root=/^(.*[\\/]engine-v3)[\\/]/.exec(file)?.[1];
if(!/\.(mjs|cjs|js|ts)$/.test(file)||!root)process.exit(0);
const inside=relative(repo,root);
const eslint=join(root,'node_modules/eslint/bin/eslint.js');
// Other repositories are not our business.
if(inside.startsWith('..')||isAbsolute(inside))process.exit(0);
const path=relative(root,file);
if(/\.(mjs|cjs|js)$/.test(file)){
 const syntax=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
 if(syntax.status){process.stderr.write(syntax.stderr);process.exit(2);}
}
// The syntax check needs no dependencies; lint does.
if(!existsSync(eslint))process.exit(0);
const run=spawnSync(process.execPath,[eslint,'--no-warn-ignored','--pass-on-unpruned-suppressions',path],{cwd:root,encoding:'utf8'});
if(run.status){process.stderr.write(run.stdout+run.stderr);process.exit(2);}

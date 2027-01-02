import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {ESLint} from 'eslint';

// Runs the project config, so loosening the rule in eslint.config.mjs fails here.
process.env.TSESTREE_SINGLE_RUN='false';
const eslint=new ESLint({cwd:fileURLToPath(new URL('..',import.meta.url))});
const rejected=async call=>{
 const [result]=await eslint.lintText(`export const f=(step,item,level,ceiling,questUpgradeDestination,rules)=>${call};\n`,{filePath:'src/content/studio-audit.mjs'});
 assert.deepEqual(result.messages.filter(message=>message.fatal),[]);
 return result.messages.some(message=>message.message.startsWith('Pass the ceiling'));
};

test('a quest upgrade destination without the ceiling is rejected',async()=>{
 assert.equal(await rejected('questUpgradeDestination(step,item,level)'),true);
 assert.equal(await rejected('rules.questUpgradeDestination(step,item,level)'),true);
 assert.equal(await rejected('questUpgradeDestination(step,item,level,ceiling)'),false);
});

// [T-010] Zakresy czasu i szybkości minigry: serwer (studio-validators) i formularz kreatora (stepProblem).
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {blankStep,setRequirement,stepProblem} from '../public/world-editor-content.mjs';

const step=(requirement,game)=>Object.assign(setRequirement(blankStep('laguna'),requirement),{game:{seconds:60,speed:100,...game}});
const quest=s=>({id:'kaio-ranges',name:'Kaio',mapId:'laguna',steps:[s]});

test('minigame time and animal speed are limited by the server and the creator form',()=>{
 for(const requirement of ['catch-monkey','hit-grasshopper']){
  for(const game of [{seconds:10},{seconds:600},{speed:50},{speed:150}]){
   const s=step(requirement,game);
   assert.equal(stepProblem(s),null,JSON.stringify(game));
   assert.ok(validateStudioDefinition('quest',quest(s)));
  }
  for(const [game,problem] of [[{seconds:9},/czas/],[{seconds:601},/czas/],[{seconds:10.5},/czas/],[{speed:49},/szybkość/],[{speed:151},/szybkość/]]){
   const s=step(requirement,game);
   assert.match(stepProblem(s)??'',problem,JSON.stringify(game));
   assert.throws(()=>validateStudioDefinition('quest',quest(s)),JSON.stringify(game));
  }
 }
});

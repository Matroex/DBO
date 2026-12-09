import test from 'node:test';
import assert from 'node:assert/strict';
import {questGoalView,storyFightPending} from '../src/client/quest-goal.mjs';

test('a story fight shows only Fight until it is won, for every story step',()=>{
 const step={started:true,requirement:'story',counterReady:false};
 assert.equal(storyFightPending(step),true);
 assert.equal(storyFightPending({...step,counterReady:undefined}),true);
 assert.equal(storyFightPending({...step,counterReady:true}),false);
 assert.equal(storyFightPending({...step,started:false}),false);
 assert.equal(storyFightPending({...step,scriptedDefeat:true}),false);
 assert.equal(storyFightPending({...step,requirement:'kill'}),false);
 assert.equal(storyFightPending(null),false);
});

test('a victory from another quest reads like main and never shows 0/1',()=>{
 const q={id:'island-master-training',requirement:'quest-victory',counter:'0',requirementReady:true};
 assert.deepEqual(questGoalView(q),{text:'Krillin: pokonany',done:true,enemy:null});
 assert.equal(questGoalView({...q,requirementReady:false}).text,'Krillin: niepokonany');
});
test('story fights use the main wording and opponent display',()=>{
 const story=(id,stepIndex,name,counterReady=false)=>questGoalView({id,stepIndex,requirement:'story',counterReady,enemy:{name}});
 assert.deepEqual(story('central-forest-woodcutter',1,'Żołnierz Czerwonej Wstęgi'),{text:'Wymogi: Pokonaj Żołnierza Czerwonej Wstęgi (0/1)',done:false,enemy:'card'});
 assert.equal(story('high-tower-journey',5,'Generał Niebieski',true).text,'Wymagania: Pokonaj Generała Niebieskiego (1/1)');
 assert.deepEqual(story('stadium-first-tournament',1,'Giran'),{text:'Wymagania: Pokonaj Giran',done:false,enemy:'inline'});
 assert.equal(story('north-journey',8,'Strażnik bramy').text,'Wymagania: Pokonaj Strażnik bramy (0/1)');
 assert.equal(story('island-krillin',0,'Krillin').enemy,'line');
});
test('dependencies and climbs never print internal ids; other requirements are left alone',()=>{
 assert.equal(questGoalView({id:'x',requirement:'quest',requiredQuestName:'Pierwsza Podróż',requirementReady:true}).text,'Wymagania: Ukończ „Pierwsza Podróż” (1/1)');
 assert.equal(questGoalView({id:'high-tower-journey',stepIndex:10,requirement:'climb'}).text,'Wymagania: Dotrzyj na szczyt wieży (0/1)');
 assert.equal(questGoalView({id:'lagoon-training-dummies',requirement:'kill'}),null);
});

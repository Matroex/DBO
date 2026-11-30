import {legacyBeanRules} from '../../dist/domain/world-effects.js';
import {operationPattern} from '../inventory/usable-items.mjs';
export function validBattleBean(x){return !!x&&typeof x.operationId==='string'&&operationPattern.test(x.operationId)&&['red','blue','green','purple'].includes(x.color);}
const round=n=>Math.round(n*100000)/100000;
export function applyBattleBean(hero,color,at,rules=legacyBeanRules,consume){
 if(hero.hp<=0)return {applied:false,reason:'battle_finished'};
 if(color==='red'&&hero.hp>=hero.maxHp||color==='blue'&&hero.ki>=hero.maxKi)return {applied:false,reason:'bean_not_needed'};
 if(!['red','blue','green','purple'].includes(color))throw Error('invalid_request');
 if(!consume())return {applied:false,reason:'bean_unavailable'};
 if(color==='red')hero.hp=round(Math.min(hero.maxHp,hero.hp+hero.maxHp*rules.redRestorePct/100));
 if(color==='blue')hero.ki=round(Math.min(hero.maxKi,hero.ki+hero.maxKi*rules.blueRestorePct/100));
 if(color==='green')hero.greenUntil=at+rules.greenDurationMs;
 return {applied:true};
}

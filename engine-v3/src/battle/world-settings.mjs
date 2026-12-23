import {raceAllowed} from '../character/technique-catalog.mjs';
const defaults={waveEnabled:false,beans:{red:true,redAt:50,blue:true,blueAt:40,green:false,greenMinutes:10}};
export function validateWorldSettings(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['waveEnabled','beans','techniqueId'].includes(k)))throw Error('Invalid world settings');
 if(input.techniqueId!==undefined&&(typeof input.techniqueId!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(input.techniqueId)))throw Error('Invalid technique selection');
 const b=input.beans;
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!Object.hasOwn(defaults.beans,k)))throw Error('Invalid bean settings');
 if(typeof input.waveEnabled!=='boolean'||['red','blue','green'].some(k=>typeof b[k]!=='boolean'))throw Error('Invalid combat toggle');
 for(const k of ['redAt','blueAt'])if(!Number.isInteger(b[k])||b[k]<1||b[k]>100)throw Error('Invalid bean threshold');
 if(!Number.isInteger(b.greenMinutes)||b.greenMinutes<1||b.greenMinutes>120)throw Error('Invalid green bean interval');
 return {waveEnabled:input.waveEnabled,...(input.techniqueId===undefined?{}:{techniqueId:input.techniqueId}),beans:{red:b.red,redAt:b.redAt,blue:b.blue,blueAt:b.blueAt,green:b.green,greenMinutes:b.greenMinutes}};
}
// Odblokowana i dla rasy postaci (rasa techniki z opublikowanej treści).
async function canUse(c,id,techniqueId='fala_uderzeniowa'){
 const {rows:[r]}=await c.query("SELECT ch.race_id,t.from_book,d.data FROM character_techniques t JOIN characters ch ON ch.id=t.character_id LEFT JOIN content_revisions v ON v.status='published' LEFT JOIN content_definitions d ON d.revision_id=v.id AND d.kind='technique' AND d.definition_id=t.technique_id WHERE t.character_id=$1 AND t.technique_id=$2",[id,techniqueId]);
 return !!r&&(r.from_book||raceAllowed({...r.data,id:techniqueId},r.race_id));
}
export async function loadWorldSettings(c,id){
 const row=(await c.query('SELECT settings FROM character_world_settings WHERE character_id=$1',[id])).rows[0];
 const settings=row?validateWorldSettings(row.settings):structuredClone(defaults);
 if(!row||settings.waveEnabled){settings.waveEnabled=await canUse(c,id,settings.techniqueId);}
 return settings;
}
// Caller owns transaction and must authorize the character. Changes apply to next encounter.
export async function saveWorldSettings(c,id,input){
 const settings=validateWorldSettings(input);
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[id]);
 if(!lock.rowCount)throw Error('Character missing');
 if(settings.waveEnabled){if(!await canUse(c,id,settings.techniqueId))throw Error('technique_locked');}
 await c.query('INSERT INTO character_world_settings(character_id,settings) VALUES($1,$2::jsonb) ON CONFLICT(character_id) DO UPDATE SET settings=excluded.settings,updated_at=now()',[id,JSON.stringify(settings)]);
 return settings;
}

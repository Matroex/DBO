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
export async function loadWorldSettings(c,id){
 const row=(await c.query('SELECT settings FROM character_world_settings WHERE character_id=$1',[id])).rows[0];
 const settings=row?validateWorldSettings(row.settings):structuredClone(defaults);
 if(!row||settings.waveEnabled){const q=await c.query("SELECT 1 FROM character_techniques WHERE character_id=$1 AND technique_id=$2",[id,settings.techniqueId??'fala_uderzeniowa']);settings.waveEnabled=q.rowCount>0;}
 return settings;
}
// Caller owns transaction and must authorize the character. Changes apply to next encounter.
export async function saveWorldSettings(c,id,input){
 const settings=validateWorldSettings(input);
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[id]);
 if(!lock.rowCount)throw Error('Character missing');
 if(settings.waveEnabled){const q=await c.query("SELECT 1 FROM character_techniques WHERE character_id=$1 AND technique_id=$2",[id,settings.techniqueId??'fala_uderzeniowa']);if(!q.rowCount)throw Error('technique_locked');}
 await c.query('INSERT INTO character_world_settings(character_id,settings) VALUES($1,$2::jsonb) ON CONFLICT(character_id) DO UPDATE SET settings=excluded.settings,updated_at=now()',[id,JSON.stringify(settings)]);
 return settings;
}

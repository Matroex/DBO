// Internal reward operation. Caller owns transaction and authorizes the character.
export const dashboardDefaults=Object.freeze({battlePoints:'0',fame:'500',tournaments:'0',dragonBalls:'0',medals:'0',achievements:'0'});
export async function readDashboardMetrics(c,characterId){
 const {rows}=await c.query('SELECT metric,value::text FROM character_dashboard_metrics WHERE character_id=$1',[characterId]);
 return {...dashboardDefaults,...Object.fromEntries(rows.map(r=>[r.metric,r.value]))};
}
export async function changeDashboardMetric(c,{characterId,metric,delta,operationId}){
 if(!Object.hasOwn(dashboardDefaults,metric)||typeof delta!=='bigint'||delta===0n||delta.toString().replace('-','').length>40||typeof operationId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operationId))throw Error('invalid_dashboard_event');
 if(delta<0n&&metric!=='fame')throw Error('invalid_dashboard_event');
 const locked=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
 if(!locked.rowCount)throw Error('not_found');
 const {rows:[previous]}=await c.query('SELECT delta FROM character_dashboard_events WHERE character_id=$1 AND metric=$2 AND operation_id=$3',[characterId,metric,operationId]);
 const {rows:[current]}=await c.query('SELECT value FROM character_dashboard_metrics WHERE character_id=$1 AND metric=$2',[characterId,metric]);
 const value=BigInt(current?.value??dashboardDefaults[metric]);
 if(previous){if(BigInt(previous.delta)!==delta)throw Error('operation_conflict');return {value:value.toString(),replayed:true};}
 const next=value+delta;
 if((metric!=='fame'&&next<0n)||next.toString().replace('-','').length>40)throw Error('dashboard_metric_range');
 await c.query('INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,$2,$3) ON CONFLICT(character_id,metric) DO UPDATE SET value=EXCLUDED.value',[characterId,metric,next.toString()]);
 await c.query('INSERT INTO character_dashboard_events(character_id,metric,operation_id,delta) VALUES($1,$2,$3,$4)',[characterId,metric,operationId,delta.toString()]);
 return {value:next.toString(),replayed:false};
}
// Punkty walki: bez wiersza w character_dashboard_events i bez blokady postaci, którą rozliczenie walki już trzyma.
export async function addBattlePoints(c,characterId,delta){
 const {rows:[metric]}=await c.query(`INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'battlePoints',$2) ON CONFLICT(character_id,metric) DO UPDATE SET value=character_dashboard_metrics.value+EXCLUDED.value RETURNING value::text`,[characterId,delta.toString()]);
 if(metric.value.length>40)throw Error('dashboard_metric_range');
 return metric.value;
}

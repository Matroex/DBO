import {createHash} from 'node:crypto';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Caller owns transaction and has already verified the current GM role.
export async function beginGmReceipt(c,actorId,operationId,action,payload){
 if(operationId===undefined)return null;
 if(typeof operationId!=='string'||!uuid.test(operationId))throw Error('invalid_request');
 const key='gm:'+operationId.toLowerCase();
 const hash=createHash('sha256').update(JSON.stringify([action,payload])).digest('hex');
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[actorId+':'+key]);
 const {rows:[previous]}=await c.query('SELECT request_hash,response FROM idempotency_keys WHERE account_id=$1 AND key=$2',[actorId,key]);
 if(previous&&previous.request_hash!==hash)throw Error('operation_conflict');
 return {key,hash,previous:previous?.response};
}
export async function saveGmReceipt(c,actorId,receipt,response){
 if(receipt)await c.query('INSERT INTO idempotency_keys(account_id,key,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',[actorId,receipt.key,receipt.hash,JSON.stringify(response)]);
}

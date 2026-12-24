import {cardsView,changeCards} from './cards.mjs';

const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/cards$/i;
const errors={not_found:404,cards_disabled:409,card_unavailable:409,starter_claimed:409,starter_unavailable:409,deck_invalid:409,deck_limit:409,'Insufficient funds':409,item_operation_conflict:409,invalid_request:400};

async function readInput(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error('invalid_request');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>8192)throw Error('invalid_request');chunks.push(chunk);}
 let input;try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('invalid_request');}
 const keys={holo:['action','cardId','operationId'],destroy:['action','cardId','operationId','holo','quantity'],
  starter:['action'],saveDeck:['action','deckId','name','cards'],deleteDeck:['action','deckId']}[input?.action];
 if(!keys||Object.keys(input).length!==keys.length||!keys.every(k=>Object.hasOwn(input,k)))throw Error('invalid_request');
 if(keys.includes('cardId')&&(typeof input.cardId!=='string'||input.cardId.length>64))throw Error('invalid_request');
 if(keys.includes('deckId')&&!(typeof input.deckId==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(input.deckId)))throw Error('invalid_request');
 if(input.action==='saveDeck'){
  input.name=typeof input.name==='string'?input.name.trim():'';
  const {cards}=input;
  if(!input.name||input.name.length>30||input.name.includes('\0')||!cards||typeof cards!=='object'||Array.isArray(cards)||!Object.values(cards).every(n=>Number.isSafeInteger(n)&&n>=1))throw Error('invalid_request');
 }
 if(input.action==='destroy'&&(typeof input.holo!=='boolean'||!Number.isSafeInteger(input.quantity)||input.quantity<1||input.quantity>100000))throw Error('invalid_request');
 return input;
}

export function cardsHandler(auth,pool){
 return async(req,path)=>{
  const id=pattern.exec(path)?.[1];if(!id)return null;
  if(req.method!=='GET'&&req.method!=='POST')return {status:405,headers:{Allow:'GET, POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  let c;
  try{
   const input=req.method==='POST'?await readInput(req):null;
   c=await pool.connect();
   await c.query(input?'BEGIN':'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const receipt=input?await changeCards(c,account.id,id,input):null;
   const body=await cardsView(c,account.id,id);
   await c.query('COMMIT');
   return {status:200,body:{...body,...receipt&&{receipt}}};
  }catch(error){
   await c?.query('ROLLBACK');
   if(Object.hasOwn(errors,error.message))return {status:errors[error.message],body:{error:error.message}};
   throw error;
  }finally{c?.release();}
 };
}

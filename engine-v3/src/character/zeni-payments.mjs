// [T-002] Zakup Zeni za pieniądze przez Stripe Checkout. Gra nie widzi danych kart.
// Walutę dopisuje wyłącznie webhook z poprawnym podpisem; adres powrotu niczego nie zmienia.
import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
import {published} from './shop.mjs';
import {windowCounter,termsVersion} from '../auth/http.mjs';
import {emptyZeniRules,validateZeniRules,zeniRuleId} from '../content/zeni-pack-rules.mjs';

const stripeApi='https://api.stripe.com/v1/checkout/sessions',stripeVersion='2026-12-16.endive';
export const signatureToleranceSeconds=300;
// Stripe przyjmuje od 30 minut; minuta zapasu na różnicę zegarów.
const sessionSeconds=31*60;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Klucze i adres gry z ustawień serwera. Bez kompletu sklep nie pokazuje płatności.
export function stripeSettings(env={}){
 const key=env.STRIPE_SECRET_KEY?.trim(),secret=env.STRIPE_WEBHOOK_SECRET?.trim();
 const base=(env.DBO_PUBLIC_URL||(env.DBO_PUBLIC_HOST?'https://'+env.DBO_PUBLIC_HOST:env.DBO_LOCAL_DOCKER==='1'?'http://localhost:3000':'')).replace(/\/$/,'');
 // Na serwerze klucz testowy sprzedaje tylko adminom: karta testowa dawałaby każdemu darmowe Zeni.
 const adminOnly=env.DBO_LOCAL_DOCKER!=='1'&&!/^(sk|rk)_live_/.test(key??'');
 return key&&secret&&base?{key,secret,base,adminOnly}:null;
}

export function verifySignature(raw,header,secret,now=Date.now()){
 const parts=String(header??'').split(',').map(p=>p.split('='));
 const time=parts.find(([k])=>k==='t')?.[1];
 if(!/^\d{1,12}$/.test(time??'')||Math.abs(now/1000-Number(time))>signatureToleranceSeconds)return false;
 const expected=createHmac('sha256',secret).update(time+'.').update(raw).digest();
 return parts.some(([k,v])=>k==='v1'&&/^[0-9a-f]{64}$/.test(v??'')&&timingSafeEqual(Buffer.from(v,'hex'),expected));
}

const orderRows=`SELECT o.id,o.zeni,o.amount,o.status,o.created_at,o.paid_at,c.name AS character,a.login,
  coalesce((SELECT sum(r.amount) FROM payment_reversals r WHERE r.payment_intent=o.stripe_payment_intent AND r.kind='refund' AND r.status NOT IN ('failed','canceled')),0)::int AS refunded,
  (SELECT r.status FROM payment_reversals r WHERE r.payment_intent=o.stripe_payment_intent AND r.kind='dispute' ORDER BY r.event_created DESC LIMIT 1) AS dispute
 FROM payment_orders o JOIN characters c ON c.id=o.character_id JOIN accounts a ON a.id=o.account_id`;
// Porzucone wejścia na stronę płatności (status „created”) nie są zakupami.
const visible=" (o.status<>'created' OR o.paid_at IS NOT NULL)";

export class ZeniPaymentService{
 constructor(pool,{settings=/** @type {any} */(null),fetchImpl=fetch,log=console.error}={}){
  this.pool=pool;this.settings=settings;this.fetch=fetchImpl;this.log=log;
  // shortcut: licznik w pamięci jednego procesu; wystarczy, dopóki serwer gry jest jeden.
  this.starts=windowCounter(600000);
 }
 async rules(){
  const {rows:[row]}=await this.pool.query(published+"d.kind='combat_rules' AND d.definition_id=$1",[zeniRuleId]);
  return validateZeniRules(row?.data??emptyZeniRules());
 }
 async onSale(account){
  if(!this.settings||this.settings.adminOnly&&!account.roles?.includes('admin'))return [];
  const rules=await this.rules();
  return rules.enabled?rules.packs:[];
 }
 async character(accountId,characterId){
  const {rows:[row]}=await this.pool.query('SELECT name FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL AND packed_box IS NULL',[characterId,accountId]);
  if(!row)throw Error('not_found');
  return row.name;
 }
 async read(account,characterId){
  const accountId=account.id,character=await this.character(accountId,characterId),packs=await this.onSale(account);
  const {rows}=await this.pool.query(orderRows+' WHERE o.account_id=$1 AND'+visible+' ORDER BY o.created_at DESC LIMIT 100',[accountId]);
  return {available:packs.length>0,packs,character,orders:rows.map(({login,...order})=>order)};
 }
 // Blokady trzymają usunięcie i pakowanie postaci, aż zamówienie będzie widoczne. Konto przed postacią, jak w usuwaniu.
 async createOrder(id,accountId,characterId,pack){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   await c.query('SELECT 1 FROM accounts WHERE id=$1 FOR KEY SHARE',[accountId]);
   const live=await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL AND packed_box IS NULL FOR SHARE',[characterId,accountId]);
   if(!live.rowCount)throw Error('not_found');
   await c.query('INSERT INTO payment_orders(id,account_id,character_id,pack_id,zeni,amount,terms_version) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,accountId,characterId,pack.id,pack.zeni,pack.price,termsVersion]);
   await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async checkout(account,characterId,{packId,expectedPrice,consent}){
  const accountId=account.id;
  if(consent!==true)throw Error('consent_required');
  const packs=await this.onSale(account);
  if(!packs.length)throw Error('payments_unavailable');
  const pack=packs.find(p=>p.id===packId);
  if(!pack)throw Error('pack_unavailable');
  if(pack.price!==expectedPrice)throw Error('price_changed');
  await this.character(accountId,characterId);
  if(this.starts.add(accountId)>10)throw Error('payment_limit');
  const id=randomUUID();
  await this.createOrder(id,accountId,characterId,pack);
  const {base,key}=this.settings;
  const form=new URLSearchParams({mode:'payment',locale:'pl',client_reference_id:id,
   success_url:base+'/play?platnosc=ok',cancel_url:base+'/play?platnosc=anulowana',
   'line_items[0][quantity]':'1',expires_at:String(Math.floor(Date.now()/1000)+sessionSeconds),'line_items[0][price_data][currency]':'pln',
   'line_items[0][price_data][unit_amount]':String(pack.price),
   'line_items[0][price_data][product_data][name]':pack.zeni+' Zeni — DBOidle',
   'metadata[order_id]':id,'payment_intent_data[metadata][order_id]':id});
  // Metod płatności celowo nie wybieramy: wynikają z ustawień konta Stripe.
  let session;
  try{
   const response=await this.fetch(stripeApi,{method:'POST',signal:AbortSignal.timeout(10000),body:form.toString(),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/x-www-form-urlencoded','Stripe-Version':stripeVersion,'Idempotency-Key':id}});
   session=await response.json();
   if(!response.ok||typeof session.id!=='string'||!session.url?.startsWith('https://'))throw Error([response.status,session.error?.type,session.error?.code,session.error?.param].filter(Boolean).join(' '));
  }catch(error){
   // Tylko status i kod błędu: komunikaty i nagłówki mogą zawierać fragment klucza.
   this.log('Stripe checkout failed: '+(error.name==='Error'?error.message:error.name));
   // Gracz nie dostał adresu płatności, więc to zamówienie nie może blokować postaci.
   await this.pool.query("UPDATE payment_orders SET status='failed' WHERE id=$1",[id]);
   throw Error('payment_provider_failed',{cause:error});
  }
  await this.pool.query('UPDATE payment_orders SET stripe_session_id=$2 WHERE id=$1',[id,session.id]);
  return {url:session.url};
 }
 // Działa także po wyłączeniu sprzedaży: kto już zapłacił, dostaje swoje Zeni.
 async webhook(event){
  const object=event?.data?.object;
  if(!object||typeof event.type!=='string')return;
  if(/^refund\.|^charge\.dispute\./.test(event.type))return this.reversal(event,object);
  if(event.type.startsWith('checkout.session.'))return this.session(event.type.slice(17),object);
 }
 async reversal(event,object){
  if(typeof object.id!=='string'||!Number.isSafeInteger(object.amount)||typeof object.status!=='string'||!Number.isSafeInteger(event.created))return;
  await this.pool.query(`INSERT INTO payment_reversals(stripe_id,kind,payment_intent,amount,status,event_created) VALUES($1,$2,$3,$4,$5,$6)
   ON CONFLICT(stripe_id) DO UPDATE SET payment_intent=coalesce(EXCLUDED.payment_intent,payment_reversals.payment_intent),amount=EXCLUDED.amount,status=EXCLUDED.status,event_created=EXCLUDED.event_created,updated_at=now()
   WHERE EXCLUDED.event_created>=payment_reversals.event_created`,
   [object.id,event.type.startsWith('refund.')?'refund':'dispute',typeof object.payment_intent==='string'?object.payment_intent:null,object.amount,object.status,event.created]);
 }
 async session(type,session){
  if(!['completed','async_payment_succeeded','async_payment_failed','expired'].includes(type))return;
  const orderId=session.metadata?.order_id;
  // Sesje bez naszego zamówienia (inne użycie tego samego konta Stripe) pomijamy.
  if(typeof orderId!=='string'||!uuid.test(orderId))return;
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[found]}=await c.query('SELECT character_id FROM payment_orders WHERE id=$1',[orderId]);
   let delivered=true;
   if(found){
    // Ta sama kolejność blokad co w Sklepie Premium (postać, potem portfel), inaczej zakleszczenie.
    await c.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[found.character_id]);
    const {rows:[order]}=await c.query('SELECT * FROM payment_orders WHERE id=$1 FOR UPDATE',[orderId]);
    if(order.stripe_session_id===session.id)delivered=await this.settle(c,order,type,session);
    else this.log('Stripe webhook: session does not match order '+orderId);
   }else this.log('Stripe webhook: unknown order '+orderId);
   await c.query('COMMIT');
   return delivered;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 // Postać zamówienia, a gdy już jej nie ma na koncie (spóźniony webhook), inna żywa postać płacącego.
 async recipient(c,order){
  const {rows:[row]}=await c.query(`SELECT id FROM characters WHERE account_id=$2 AND deleted_at IS NULL AND packed_box IS NULL
    ORDER BY id<>$1,slot LIMIT 1 FOR UPDATE`,[order.character_id,order.account_id]);
  return row?.id;
 }
 async settle(c,order,type,session){
  // Opłacone zostaje opłacone: powtórka nie może dopisać Zeni drugi raz innej postaci.
  if(order.status==='paid')return true;
  const set=async status=>{await c.query('UPDATE payment_orders SET status=$2 WHERE id=$1',[order.id,status]);return true;};
  if(type==='expired')return set('expired');
  if(type==='async_payment_failed')return set('failed');
  if(session.mode!=='payment'||session.currency!==order.currency||session.amount_total!==order.amount){
   this.log('Stripe webhook: amount or currency mismatch for order '+order.id);
   return set('mismatch');
  }
  if(session.payment_status!=='paid')return set('pending');
  // Dokładnie raz: operationId = id zamówienia, więc powtórka trafia na istniejący wpis w wallet_ledger.
  const characterId=await this.recipient(c,order),intent=typeof session.payment_intent==='string'?session.payment_intent:null;
  if(!characterId){
   // Zostaje w historii płatności jako opłacone i niedostarczone; odpowiedź 503 każe Stripe ponowić.
   this.log('Stripe webhook: no character for paid order '+order.id);
   await c.query("UPDATE payment_orders SET status='pending',paid_at=coalesce(paid_at,now()),stripe_payment_intent=$2 WHERE id=$1",[order.id,intent]);
   return false;
  }
  if(characterId!==order.character_id)this.log('Stripe webhook: character gone, order '+order.id+' credited to '+characterId);
  await changeWallet(c,{characterId,currencyId:'zeni',delta:BigInt(order.zeni),operationId:order.id,reason:'stripe:zeni'});
  await c.query("UPDATE payment_orders SET status='paid',paid_at=coalesce(paid_at,now()),stripe_payment_intent=$2 WHERE id=$1",[order.id,intent]);
  return true;
 }
 async adminHistory(){
  const {rows:orders}=await this.pool.query(orderRows+' WHERE'+visible+' ORDER BY o.created_at DESC LIMIT 200');
  const {rows:unmatched}=await this.pool.query(`SELECT r.stripe_id,r.kind,r.payment_intent,r.amount,r.status,r.updated_at FROM payment_reversals r
   WHERE NOT EXISTS(SELECT 1 FROM payment_orders o WHERE o.stripe_payment_intent=r.payment_intent) ORDER BY r.updated_at DESC LIMIT 100`);
  return {orders,unmatched};
 }
}

const errors=['consent_required','payments_unavailable','pack_unavailable','price_changed','payment_limit'];
async function rawBody(req,limit){
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>limit)return null;chunks.push(chunk);}
 return Buffer.concat(chunks);
}
export function paymentHandler(auth,service){
 const route=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/payments(\/checkout)?$/i;
 const reply=(status,body)=>({status,body});
 const only=method=>({...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}});
 return async(req,path)=>{
  if(path==='/api/v1/stripe/webhook'){
   if(req.method!=='POST')return only('POST');
   if(!service.settings)return reply(404,{error:'not_found'});
   const raw=await rawBody(req,512*1024);
   if(!raw||!verifySignature(raw,req.headers['stripe-signature'],service.settings.secret))return reply(400,{error:'invalid_signature'});
   let event;try{event=JSON.parse(raw.toString('utf8'));}catch{return reply(400,{error:'invalid_request'});}
   // Błąd bazy daje 500 i Stripe ponowi zdarzenie.
   return await service.webhook(event)===false?reply(503,{error:'undelivered'}):reply(200,{received:true});
  }
  const admin=path==='/api/v1/gm/payments',m=route.exec(path);
  if(!admin&&!m)return null;
  const characterId=m?.[1]??'',buying=Boolean(m?.[2]),method=buying?'POST':'GET';
  if(req.method!==method)return only(method);
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  if(admin)return account.roles?.includes('admin')?reply(200,await service.adminHistory()):reply(403,{error:'forbidden'});
  let input;
  if(buying)try{input=JSON.parse(String(await rawBody(req,4096)));
   if(typeof input?.packId!=='string'||!Number.isSafeInteger(input.expectedPrice))throw Error();
  }catch{return reply(400,{error:'invalid_request'});}
  try{return reply(200,buying?await service.checkout(account,characterId,input):await service.read(account,characterId));}
  catch(e){
   if(e.message==='not_found')return reply(404,{error:'not_found'});
   if(e.message==='payment_provider_failed')return reply(502,{error:e.message});
   if(errors.includes(e.message))return reply(409,{error:e.message});
   throw e;
  }
 };
}

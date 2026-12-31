import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {createHmac,randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {PremiumShopService} from '../src/character/premium-shop.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {packBlockers} from '../src/character/character-box.mjs';
import {makeServer} from '../src/server.mjs';

const env={STRIPE_SECRET_KEY:'sk_live_fake',STRIPE_WEBHOOK_SECRET:'whsec_fake',DBO_PUBLIC_HOST:'gra.example'};

// Jak publikacja w kreatorze: nowa rewizja z przełączoną sprzedażą.
const setSale=async(pool,enabled)=>{
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows:[old]}=await c.query("SELECT id FROM content_revisions WHERE status='published' FOR UPDATE");
  const {rows:[next]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old.id]);
  await c.query(`INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,
    CASE WHEN definition_id='zeni_packs' THEN jsonb_set(data,'{enabled}',to_jsonb($3::boolean)) ELSE data END FROM content_definitions WHERE revision_id=$2`,[next.id,old.id,enabled]);
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[old.id]);
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[next.id]);
  await c.query('COMMIT');
 }finally{c.release();}
};

test('zeni payments: only a signed, matching webhook grants Zeni, exactly once',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:20});
 const calls=[];let stripeDown=false;
 const fetchImpl=async(url,options)=>{
  calls.push({url,options,form:new URLSearchParams(options.body)});
  if(stripeDown)return new Response(JSON.stringify({error:{type:'api_error',message:'sk_live_fake'}}),{status:500});
  return new Response(JSON.stringify({id:'cs_test_'+randomUUID(),url:'https://checkout.stripe.com/c/pay/x'}),{status:200});
 };
 const servers=[];
 const listen=async payments=>{const server=makeServer({pool,payments}).listen(0,'127.0.0.1');servers.push(server);await new Promise(r=>server.once('listening',r));return 'http://127.0.0.1:'+server.address().port;};
 try{
  const base=await listen({env,fetchImpl}),noKeys=await listen({env:{},fetchImpl});
  const auth=new AuthService(pool),login='pay_'+randomUUID().slice(0,8);
  const {id:account}=await auth.register(login,'test-password');
  const token=await auth.login(login,'test-password');
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[{id}]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,30,0,$3) RETURNING id",[account,'Pay '+randomUUID().slice(0,8),revision.id]);
  const call=async(path,body,server=base,bearer=token)=>{
   const response=await fetch(server+'/api/v1'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   return {status:response.status,body:await response.json()};
  };
  const root='/characters/'+id+'/payments';
  const buy=(extra={},server=base)=>call(root+'/checkout',{packId:'zeni-maly',expectedPrice:1000,consent:true,...extra},server);
  const zeni=async()=>Number((await pool.query("SELECT coalesce(sum(balance),0) AS n FROM wallets WHERE character_id=$1 AND currency_id='zeni'",[id])).rows[0].n);
  const orders=async()=>(await pool.query('SELECT * FROM payment_orders WHERE character_id=$1 ORDER BY created_at',[id])).rows;
  // Domyślnie wyłączone: brak płatności w sklepie i żadnego wywołania Stripe.
  const off=(await call(root)).body;
  assert.deepEqual([off.available,off.packs,off.orders],[false,[],[]]);
  assert.equal((await buy()).body.error,'payments_unavailable');
  await setSale(pool,true);
  // Włączone, ale bez kluczy: to samo, a webhook nie istnieje.
  assert.equal((await call(root,undefined,noKeys)).body.available,false);
  assert.equal((await buy({},noKeys)).body.error,'payments_unavailable');
  assert.equal(calls.length,0);
  assert.equal((await orders()).length,0);

  assert.equal((await buy({consent:false})).body.error,'consent_required');
  assert.equal((await buy({expectedPrice:1})).body.error,'price_changed');
  assert.equal((await buy({packId:'nope'})).body.error,'pack_unavailable');
  assert.equal(calls.length,0);
  stripeDown=true;
  const failed=await buy();
  assert.equal(failed.status,502);assert.ok(!JSON.stringify(failed.body).includes('sk_live'));
  stripeDown=false;

  // Cenę i liczbę Zeni bierze serwer z pakietu; dodatkowe pola klienta nic nie znaczą.
  assert.equal((await buy({zeni:999999,amount:1})).status,200);
  const sent=calls.at(-1);
  assert.equal(sent.form.get('line_items[0][price_data][unit_amount]'),'1000');
  assert.equal(sent.form.get('line_items[0][price_data][currency]'),'pln');
  // Metody płatności z ustawień konta Stripe, nie z gry.
  assert.ok(![...sent.form.keys()].some(k=>k.includes('payment_method')));
  assert.equal(sent.form.get('success_url'),'https://gra.example/play?platnosc=ok');
  const order=(await orders()).at(-1);
  assert.equal(sent.options.headers['Idempotency-Key'],order.id);
  assert.equal(order.zeni,75);assert.ok(order.consent_at);

  const session={id:order.stripe_session_id,mode:'payment',currency:'pln',amount_total:1000,payment_status:'paid',payment_intent:'pi_1',metadata:{order_id:order.id}};
  const send=async(type,object,{secret=env.STRIPE_WEBHOOK_SECRET,age=0,server=base,created=1,signature}={})=>{
   const body=JSON.stringify({id:'evt_'+randomUUID(),type,created,data:{object}}),t=Math.floor(Date.now()/1000)-age;
   const response=await fetch(server+'/api/v1/stripe/webhook',{method:'POST',body,
    headers:{'Stripe-Signature':signature??`t=${t},v1=${createHmac('sha256',secret).update(t+'.'+body).digest('hex')}`}});
   return response.status;
  };
  const completed='checkout.session.completed';

  // Samo wejście na adres powrotu niczego nie daje.
  assert.equal((await fetch(base+'/play?platnosc=ok&session_id='+session.id)).status,200);
  await call(root);
  // Zły, stary i brakujący podpis, brak kluczy.
  assert.equal(await send(completed,session,{secret:'whsec_wrong'}),400);
  assert.equal(await send(completed,session,{age:400}),400);
  assert.equal(await send(completed,session,{signature:''}),400);
  assert.equal(await send(completed,session,{server:noKeys}),404);
  assert.equal(await zeni(),0);
  assert.equal((await orders()).at(-1).status,'created');
  // Zła kwota, waluta, cudza sesja, nieopłacona.
  assert.equal(await send(completed,{...session,amount_total:999}),200);
  assert.equal((await orders()).at(-1).status,'mismatch');
  assert.equal(await send(completed,{...session,currency:'eur'}),200);
  assert.equal(await send(completed,{...session,id:'cs_other'}),200);
  assert.equal(await send(completed,{...session,payment_status:'unpaid'}),200);
  assert.equal((await orders()).at(-1).status,'pending');
  assert.equal(await zeni(),0);

  // Zwrot przed potwierdzeniem zamówienia też się zapisuje.
  assert.equal(await send('refund.created',{id:'re_1',payment_intent:'pi_1',amount:400,status:'succeeded'},{created:20}),200);

  // Sprzedaż wyłączona po rozpoczęciu płatności: opłacone i tak dochodzi, raz mimo 8 równoległych powtórek
  // i zakupu w Sklepie Premium blokującego tę samą postać i portfel.
  await setSale(pool,false);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'zeni',1000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=1000",[id]);
  const shop=new PremiumShopService(pool);
  // Webhook czeka na postać, zanim dotknie portfela (kolejność jak w Sklepie Premium, inaczej zakleszczenie).
  const holder=await pool.connect();let first;
  try{
   await holder.query('BEGIN');
   await holder.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[id]);
   first=send(completed,session);
   for(let i=0;!(await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rowCount;i++){assert.ok(i<500,'webhook never waited');await new Promise(r=>setTimeout(r,10));}
   await holder.query("SELECT 1 FROM wallets WHERE character_id=$1 AND currency_id='zeni' FOR UPDATE NOWAIT",[id]);
   await holder.query('COMMIT');
  }finally{await holder.query('ROLLBACK');holder.release();}
  assert.equal(await first,200);
  const spend=()=>shop.buy(account,id,'own',{operationId:randomUUID(),key:'change-scroll',option:1,expectedPrice:29});
  const statuses=await Promise.all([...Array.from({length:8},()=>send('checkout.session.async_payment_succeeded',session)),...Array.from({length:4},spend).map(p=>p.then(()=>200))]);
  assert.deepEqual(new Set(statuses),new Set([200]));
  assert.equal(await zeni(),1000+75-4*29);
  const paid=(await orders()).at(-1);
  assert.equal(paid.status,'paid');
  // Spóźnione zdarzenia nie cofają opłaconego ani nie zmieniają czasu zapłaty.
  await send(completed,session);await send('checkout.session.async_payment_failed',session);await send('checkout.session.expired',session);
  await send(completed,{...session,amount_total:1});
  assert.equal(await zeni(),1000+75-4*29);
  assert.equal((await orders()).at(-1).status,'paid');
  assert.equal((await orders()).at(-1).paid_at.getTime(),paid.paid_at.getTime());

  // Spór; starsze zdarzenie nie nadpisuje nowszego.
  await send('charge.dispute.closed',{id:'dp_1',payment_intent:'pi_1',amount:1000,status:'lost'},{created:50});
  await send('charge.dispute.created',{id:'dp_1',payment_intent:'pi_1',amount:1000,status:'needs_response'},{created:40});
  await send('refund.created',{id:'re_2',payment_intent:'pi_unknown',amount:100,status:'succeeded'});
  const [mine]=(await call(root)).body.orders;
  assert.equal(mine.refunded,400);assert.equal(mine.dispute,'lost');assert.equal(mine.status,'paid');

  // Historia admina tylko dla admina; cudza postać niedostępna.
  assert.equal((await call('/gm/payments')).status,403);
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[account]);
  const admin=(await call('/gm/payments')).body;
  assert.ok(admin.orders.some(o=>o.login===login&&o.refunded===400));
  assert.ok(admin.unmatched.some(r=>r.stripe_id==='re_2'));
  const other='pay_'+randomUUID().slice(0,8);await auth.register(other,'test-password');
  assert.equal((await call(root,undefined,base,await auth.login(other,'test-password'))).status,404);

  // Limit prób płatności na konto.
  await setSale(pool,true);
  const results=[];for(let i=0;i<10;i++)results.push((await buy()).body.error);
  assert.equal(results.at(-1),'payment_limit');
 }finally{for(const server of servers)server.close();await pool.end();}
});

test('zeni payments: test key is for admins; a payment in progress keeps the character; paid Zeni are never lost',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:10});
 let stripeDown=false,form;
 const fetchImpl=async(url,options)=>{
  form=new URLSearchParams(options.body);
  return stripeDown?new Response('{}',{status:500}):new Response(JSON.stringify({id:'cs_test_'+randomUUID(),url:'https://checkout.stripe.com/c/pay/x'}),{status:200});
 };
 const testEnv={...env,STRIPE_SECRET_KEY:'sk_test_fake'};
 const server=makeServer({pool,payments:{env:testEnv,fetchImpl}}).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  await setSale(pool,true);
  const auth=new AuthService(pool),characters=new CharacterService(pool),login='pay_'+randomUUID().slice(0,8);
  const {id:account}=await auth.register(login,'test-password'),token=await auth.login(login,'test-password');
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const hero=async slot=>{
   const name='Pay '+randomUUID().slice(0,8);
   const {rows:[{id}]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',$3,30,0,$4) RETURNING id",[account,name,slot,revision.id]);
   return {id,name};
  };
  const first=await hero(0);
  const call=async(id,body)=>{
   const response=await fetch(base+'/api/v1/characters/'+id+'/payments'+(body?'/checkout':''),{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
   return {status:response.status,body:await response.json()};
  };
  const buy=id=>call(id,{packId:'zeni-maly',expectedPrice:1000,consent:true});
  const orders=async()=>(await pool.query('SELECT * FROM payment_orders WHERE account_id=$1 ORDER BY created_at',[account])).rows;
  const newest=async()=>(await orders()).at(-1);
  const reread=async order=>(await orders()).find(row=>row.id===order.id);
  const send=async(type,order)=>{
   const object={id:order.stripe_session_id,mode:'payment',currency:'pln',amount_total:1000,payment_status:type.endsWith('completed')?'paid':'unpaid',payment_intent:'pi_'+order.id,metadata:{order_id:order.id}};
   const body=JSON.stringify({type,created:1,data:{object}}),t=Math.floor(Date.now()/1000);
   return (await fetch(base+'/api/v1/stripe/webhook',{method:'POST',body,headers:{'Stripe-Signature':`t=${t},v1=${createHmac('sha256',env.STRIPE_WEBHOOK_SECRET).update(t+'.'+body).digest('hex')}`}})).status;
  };
  const zeni=async id=>Number((await pool.query("SELECT coalesce(sum(balance),0) AS n FROM wallets WHERE character_id=$1 AND currency_id='zeni'",[id])).rows[0].n);
  const blocked=async id=>(await packBlockers(pool,id)).some(text=>text.startsWith('Trwa płatność'));
  const remove=who=>characters.remove(account,who.id,who.name);

  // Klucz testowy na serwerze: zwykłe konto nie widzi pakietów i nie otworzy płatności.
  assert.deepEqual([(await call(first.id)).body.available,(await call(first.id)).body.packs],[false,[]]);
  assert.equal((await buy(first.id)).body.error,'payments_unavailable');
  assert.equal(form,undefined);
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[account]);
  assert.equal((await call(first.id)).body.available,true);

  // Sesja wygasa po pół godzinie, a do tego czasu postać zostaje.
  assert.equal((await buy(first.id)).status,200);
  const life=Number(form.get('expires_at'))-Date.now()/1000;
  assert.ok(life>=30*60&&life<=32*60,'expires_at '+life);
  assert.equal(await blocked(first.id),true);
  await assert.rejects(remove(first),/payment_pending/);
  // Porzucony koszyk: zwalnia go zdarzenie „expired” albo sam czas, najpóźniej po godzinie.
  const abandoned=await newest();
  await pool.query("UPDATE payment_orders SET created_at=now()-interval '61 minutes' WHERE id=$1",[abandoned.id]);
  assert.equal(await blocked(first.id),false);
  await pool.query('UPDATE payment_orders SET created_at=now() WHERE id=$1',[abandoned.id]);
  assert.equal(await send('checkout.session.expired',abandoned),200);
  assert.equal(await blocked(first.id),false);
  // Przelew w drodze blokuje bez limitu czasu; nieudany zwalnia.
  assert.equal((await buy(first.id)).status,200);
  const slow=await newest();
  assert.equal(await send('checkout.session.async_payment_succeeded',{...slow,stripe_session_id:'cs_other'}),200);
  await pool.query("UPDATE payment_orders SET status='pending',created_at=now()-interval '3 days' WHERE id=$1",[slow.id]);
  await assert.rejects(remove(first),/payment_pending/);
  assert.equal(await send('checkout.session.async_payment_failed',slow),200);
  assert.equal(await blocked(first.id),false);
  // Nieudane otwarcie płatności nie blokuje postaci.
  stripeDown=true;
  assert.equal((await buy(first.id)).status,502);
  stripeDown=false;
  assert.equal(await blocked(first.id),false);

  // Zakup równolegle z usuwaniem: czeka na konto, zanim zablokuje postać, i nie zamawia dla usuniętej.
  const waitFor=async()=>{for(let i=0;!(await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rowCount;i++){assert.ok(i<500,'checkout never waited');await new Promise(r=>setTimeout(r,10));}};
  const doomed=await hero(1),before=(await orders()).length;
  for(const lockAccount of [true,false]){
   const holder=await pool.connect();let pending;
   try{
    await holder.query('BEGIN');
    if(lockAccount)await holder.query('SELECT 1 FROM accounts WHERE id=$1 FOR UPDATE',[account]);
    else await holder.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[doomed.id]);
    pending=buy(doomed.id);
    await waitFor();
    if(lockAccount)await holder.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE NOWAIT',[doomed.id]);
    else await holder.query('UPDATE characters SET account_id=NULL,deleted_account_id=$2,deleted_at=now() WHERE id=$1',[doomed.id,account]);
    await holder.query('COMMIT');
   }finally{await holder.query('ROLLBACK');holder.release();}
   assert.equal((await pending).status,lockAccount?200:404);
   if(lockAccount)assert.equal(await send('checkout.session.expired',await newest()),200);
  }
  assert.equal((await orders()).length,before+1);

  // Webhook spóźniony ponad godzinę: postaci już nie ma, więc Zeni dostaje inna postać płacącego, raz.
  const gone=await hero(1);
  assert.equal((await buy(gone.id)).status,200);
  const late=await newest();
  await pool.query("UPDATE payment_orders SET created_at=now()-interval '2 hours' WHERE id=$1",[late.id]);
  await remove(gone);
  assert.equal(await send('checkout.session.completed',late),200);
  assert.deepEqual([await zeni(first.id),await zeni(gone.id),(await reread(late)).status],[75,0,'paid']);
  // Postać zamówienia ma pierwszeństwo przed wcześniejszym slotem, a po jej usunięciu powtórka nie płaci drugi raz.
  const second=await hero(1);
  assert.equal((await buy(second.id)).status,200);
  const own=await newest();
  assert.equal(await send('checkout.session.completed',own),200);
  assert.deepEqual([await zeni(second.id),await zeni(first.id)],[75,75]);
  await remove(second);
  assert.equal(await send('checkout.session.completed',own),200);
  assert.equal(await zeni(first.id),75);

  // Bez żadnej postaci: nic nie przepada, historia pokazuje zapłatę, a ponowienie dostarcza Zeni nowej postaci.
  assert.equal((await buy(first.id)).status,200);
  const orphan=await newest();
  await pool.query("UPDATE payment_orders SET created_at=now()-interval '2 hours' WHERE id=$1",[orphan.id]);
  await remove(first);
  assert.equal(await send('checkout.session.completed',orphan),503);
  const waiting=await reread(orphan);
  assert.equal(waiting.status,'pending');assert.ok(waiting.paid_at);
  assert.equal(await zeni(first.id),75);
  const fresh=await hero(0);
  assert.equal(await send('checkout.session.completed',orphan),200);
  assert.deepEqual([await zeni(fresh.id),(await reread(orphan)).status],[75,'paid']);
 }finally{server.close();await pool.end();}
});

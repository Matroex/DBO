const validEmail=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validPassword=v=>typeof v==='string'&&v.length>=8&&Buffer.byteLength(v)<=256;
// Liczniki w pamięci; restart serwera je zeruje. Pełna tablica traktuje nowy klucz jak przekroczony limit.
export function windowCounter(ms){
 const map=new Map();let lastSweep=0;
 const entry=key=>{
  const now=Date.now();
  if(now-lastSweep>=1000){for(const [k,v] of map)if(v.until<=now)map.delete(k);lastSweep=now;}
  if(map.get(key)?.until<=now)map.delete(key);
  return map.get(key);
 };
 return {
  count:key=>entry(key)?.count??0,
  add(key){
   let v=entry(key);
   if(!v){if(map.size>=10000)return Infinity;v={count:0,until:Date.now()+ms};map.set(key,v);}
   return ++v.count;
  },
  clear:key=>map.delete(key)
 };
}
// Tyle żądań liczących skrót hasła naraz. Musi zostać mniej niż wątków w UV_THREADPOOL_SIZE (Dockerfile).
export const scryptSlots=4;
// Zmień po każdej istotnej zmianie public/regulamin.html albo prywatnosc.html.
export const termsVersion='2026-12-29';
export function authHandler(auth,{clientIp=req=>req.socket.remoteAddress??'unknown',onError=/** @type {(error:any)=>void} */(()=>{}),registrationOpen=true}={}){
 // Żądania na adres: 10 na minutę. Błędne logowania na login: 10 na 15 minut, z dowolnych adresów.
 // Nowe konta na adres: 10 na godzinę.
 const requests=windowCounter(60000),failures=windowCounter(900000),signups=windowCounter(3600000);
 let inFlight=0,mailing=0;
 // Poczta potrafi czekać 10 s, więc nie trzyma slotu na scrypt: ma własny limit. Pełny limit to błąd wysyłki.
 const reserve=()=>{
  if(mailing>=16){onError(Error('mail_pool_full'));throw Error('mail_failed');}
  mailing++;return ()=>{mailing--;};
 };
 const deliver=(release,...link)=>{release();return auth.sendLink(...link,reserve);};
 const reply=(status,body)=>({status,body});
 const token=req=>/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
 async function body(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error('content_type');
  let size=0;const chunks=[];
  for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error('body_size');chunks.push(chunk);}
  const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(!v||typeof v!=='object'||Array.isArray(v))throw Error('body');return v;
 }
 const signedIn=async req=>{const t=token(req),account=t&&await auth.authenticate(t);return account?{account,token:t}:null;};
 const noMail=()=>reply(503,{error:'mail_unavailable'});
 const guarded={
  '/api/v1/auth/password':async(v,req)=>{
   const session=await signedIn(req);if(!session)return reply(401,{error:'unauthorized'});
   if(typeof v.current!=='string'||!validPassword(v.password))return reply(400,{error:'invalid_request'});
   return await auth.changePassword(session.account.id,session.token,v.current,v.password)?reply(200,{status:'ok'}):reply(403,{error:'invalid_credentials'});
  },
  '/api/v1/auth/email':async(v,req,release)=>{
   const session=await signedIn(req);if(!session)return reply(401,{error:'unauthorized'});
   if(typeof v.password!=='string'||!validEmail(v.email))return reply(400,{error:'invalid_request'});
   if(!auth.mailer)return noMail();
   try{return await auth.changeEmail(session.account.id,v.password,v.email,(...link)=>deliver(release,...link))?reply(200,{status:'sent'}):reply(403,{error:'invalid_credentials'});}
   catch(e){if(e.message!=='mail_failed')throw e;onError(e);return reply(502,{error:'mail_failed'});}
  },
  '/api/v1/auth/email/verify':async v=>{
   try{return await auth.verifyEmail(v.token)?reply(200,{status:'ok'}):reply(400,{error:'invalid_link'});}
   catch(e){if(e.code==='23505')return reply(409,{error:'email_unavailable'});throw e;}
  },
  '/api/v1/auth/password/forgot':async v=>{
   if(!validEmail(v.email))return reply(400,{error:'invalid_request'});
   if(!auth.mailer)return noMail();
   // Ta sama odpowiedź i czas niezależnie od tego, czy adres istnieje.
   void auth.forgotPassword(v.email).catch(onError);
   return reply(200,{status:'ok'});
  },
  '/api/v1/auth/password/reset':async v=>{
   if(!validPassword(v.password))return reply(400,{error:'invalid_request'});
   return await auth.resetPassword(v.token,v.password)?reply(200,{status:'ok'}):reply(400,{error:'invalid_link'});
  }
 };
 return async(req,path)=>{
  if(!['/api/v1/auth/register','/api/v1/auth/login','/api/v1/auth/logout','/api/v1/auth/touch','/api/v1/auth/me'].includes(path)&&!Object.hasOwn(guarded,path))return null;
  if(req.method!==(path.endsWith('/me')?'GET':'POST'))return reply(405,{error:'method_not_allowed'});
  // Wszystko, co zgaduje hasło, liczy skrót albo wysyła pocztę, ma wspólny limit prób.
  if(path.endsWith('/register')||path.endsWith('/login')||Object.hasOwn(guarded,path)){
   const ip=clientIp(req);
   if(requests.add(ip)>10)return reply(429,{error:'rate_limited'});
   let v;try{v=await body(req);}catch{return reply(400,{error:'invalid_request'});}
   if(inFlight>=scryptSlots)return {...reply(429,{error:'rate_limited'}),headers:{'Retry-After':'2'}};
   inFlight++;
   let held=true;const release=()=>{if(held){held=false;inFlight--;}};
   try{
    if(Object.hasOwn(guarded,path))return await guarded[path](v,req,release);
    if(typeof v.login!=='string'||typeof v.password!=='string')return reply(400,{error:'invalid_request'});
    if(path.endsWith('/register')){
     if(!registrationOpen)return reply(403,{error:'registration_closed'});
     if(signups.count(ip)>=10)return reply(429,{error:'rate_limited'});
     if(v.acceptTerms!==true)return reply(400,{error:'terms_required'});
     const email=v.email??'';
     if(!/^[a-zA-Z0-9_]{3,32}$/.test(v.login)||!validPassword(v.password)||email!==''&&!validEmail(email))return reply(400,{error:'invalid_request'});
     let account;try{account=await auth.register(v.login,v.password,{terms:termsVersion});}catch(e){if(e.code==='23505')return reply(409,{error:'registration_unavailable'});throw e;}
     signups.add(ip);
     if(email==='')return reply(201,account);
     // Konto już istnieje, więc błąd poczty nie może go cofnąć; adres można dodać później.
     let emailSent=false;if(auth.mailer)try{emailSent=await deliver(release,account.id,email,'verify_email');}catch(e){onError(e);}
     return reply(201,{...account,emailSent});
    }
    const name=v.login.slice(0,64).toLowerCase();
    if(failures.count(name)>=10)return reply(429,{error:'rate_limited'});
    let t;
    try{t=await auth.login(v.login,v.password,{game:v.game===true,code:typeof v.code==='string'?v.code:''});}
    catch(e){
     if(e.message==='account_banned')return reply(403,{error:e.message});
     if(e.message==='invalid_code')failures.add(name);else if(e.message!=='totp_required')throw e;
     return reply(401,{error:e.message});
    }
    if(!t){failures.add(name);return reply(401,{error:'invalid_credentials'});}
    failures.clear(name);return reply(200,{token:t});
   }finally{release();}
  }
  const t=token(req);
  if(!t)return reply(401,{error:'unauthorized'});
  if(path.endsWith('/logout')){await auth.logout(t);return reply(200,{status:'ok'});}
  if(path.endsWith('/touch'))return await auth.touch(t)?reply(200,{status:'ok'}):reply(401,{error:'unauthorized'});
  const account=await auth.authenticate(t);
  return account?reply(200,account):reply(401,{error:'unauthorized'});
 };
}

const validEmail=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validPassword=v=>typeof v==='string'&&v.length>=8&&Buffer.byteLength(v)<=256;
export function authHandler(auth,{clientIp=req=>req.socket.remoteAddress??'unknown',onError=()=>{}}={}){
 const attempts=new Map();let inFlight=0,lastSweep=0;
 function limited(ip){
  const now=Date.now();
  if(now-lastSweep>=1000){for(const [key,v] of attempts)if(v.until<=now)attempts.delete(key);lastSweep=now;}
  if(attempts.get(ip)?.until<=now)attempts.delete(ip);
  if(!attempts.has(ip)&&attempts.size>=10000)return true;
  const v=attempts.get(ip)??{count:0,until:now+60000};
  v.count++;attempts.set(ip,v);return v.count>10;
 }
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
  '/api/v1/auth/email':async(v,req)=>{
   const session=await signedIn(req);if(!session)return reply(401,{error:'unauthorized'});
   if(typeof v.password!=='string'||!validEmail(v.email))return reply(400,{error:'invalid_request'});
   if(!auth.mailer)return noMail();
   try{return await auth.changeEmail(session.account.id,v.password,v.email)?reply(200,{status:'sent'}):reply(403,{error:'invalid_credentials'});}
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
   if(limited(clientIp(req)))return reply(429,{error:'rate_limited'});
   let v;try{v=await body(req);}catch{return reply(400,{error:'invalid_request'});}
   if(inFlight>=4)return {...reply(429,{error:'rate_limited'}),headers:{'Retry-After':'2'}};
   inFlight++;
   try{
    if(Object.hasOwn(guarded,path))return await guarded[path](v,req);
    if(typeof v.login!=='string'||typeof v.password!=='string')return reply(400,{error:'invalid_request'});
    if(path.endsWith('/register')){
     const email=v.email??'';
     if(!/^[a-zA-Z0-9_]{3,32}$/.test(v.login)||!validPassword(v.password)||email!==''&&!validEmail(email))return reply(400,{error:'invalid_request'});
     let account;try{account=await auth.register(v.login,v.password);}catch(e){if(e.code==='23505')return reply(409,{error:'registration_unavailable'});throw e;}
     if(email==='')return reply(201,account);
     // Konto już istnieje, więc błąd poczty nie może go cofnąć; adres można dodać później.
     let emailSent=false;if(auth.mailer)try{emailSent=await auth.sendLink(account.id,email,'verify_email');}catch(e){onError(e);}
     return reply(201,{...account,emailSent});
    }
    const t=await auth.login(v.login,v.password,{game:v.game===true});
    return t?reply(200,{token:t}):reply(401,{error:'invalid_credentials'});
   }finally{inFlight--;}
  }
  const t=token(req);
  if(!t)return reply(401,{error:'unauthorized'});
  if(path.endsWith('/logout')){await auth.logout(t);return reply(200,{status:'ok'});}
  if(path.endsWith('/touch'))return await auth.touch(t)?reply(200,{status:'ok'}):reply(401,{error:'unauthorized'});
  const account=await auth.authenticate(t);
  return account?reply(200,account):reply(401,{error:'unauthorized'});
 };
}

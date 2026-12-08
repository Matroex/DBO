// Linki kont wysyłane przez API Brevo. Bez klucza: lokalnie link trafia do logu serwera, online poczta jest wyłączona.
const letters={
 verify_email:{hash:'verify',subject:'DBOidle — potwierdź adres e-mail',text:'Potwierdź adres e-mail swojego konta (link ważny 24 godziny):'},
 reset_password:{hash:'reset',subject:'DBOidle — nowe hasło',text:'Ustaw nowe hasło (link ważny 30 minut):'}
};
export function createMailer(env,{local=false,fetchImpl=fetch,log=console.log}={}){
 const key=env.DBO_MAIL_API_KEY,from=env.DBO_MAIL_FROM;
 const base=(env.DBO_PUBLIC_URL||(env.DBO_PUBLIC_HOST?'https://'+env.DBO_PUBLIC_HOST:local?'http://localhost:3000':'')).replace(/\/$/,'');
 const live=Boolean(key&&from&&base);
 if(!live&&!local)return null;
 return async(purpose,to,token)=>{
  // Token po „#” nie trafia do logów serwera ani proxy.
  const letter=letters[purpose],link=base+'/play#'+letter.hash+'='+token;
  if(!live){log('[poczta lokalna] '+purpose+' dla '+to+': '+link);return;}
  const textContent=letter.text+'\n\n'+link+'\n\nJeśli to nie Ty, zignoruj tę wiadomość.';
  const response=await fetchImpl('https://api.brevo.com/v3/smtp/email',{method:'POST',signal:AbortSignal.timeout(10000),
   headers:{'api-key':key,'Content-Type':'application/json'},
   body:JSON.stringify({sender:{email:from,name:'DBOidle'},to:[{email:to}],subject:letter.subject,textContent,htmlContent:'<p>'+letter.text+'</p><p><a href="'+link+'">'+link+'</a></p><p>Jeśli to nie Ty, zignoruj tę wiadomość.</p>'})});
  if(!response.ok)throw Error('mail_failed');
 };
}

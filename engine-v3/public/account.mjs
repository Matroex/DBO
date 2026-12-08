// Ekrany konta: przypomnienie hasła, linki z e-maila oraz zmiana e-maila i hasła.
const errors={invalid_credentials:'Nieprawidłowe obecne hasło.',invalid_request:'Sprawdź pola: poprawny adres i hasło od 8 znaków.',invalid_link:'Link wygasł albo został już użyty. Poproś o nowy.',email_unavailable:'Ten adres jest przypisany do innego konta.',mail_unavailable:'Wysyłanie e-maili nie jest jeszcze włączone na tym serwerze.',mail_failed:'Nie udało się wysłać wiadomości. Spróbuj za chwilę.',rate_limited:'Zbyt wiele prób. Spróbuj później.',unauthorized:'Sesja wygasła. Zaloguj się ponownie.'};
const text=error=>errors[error.message]??'Błąd: '+error.message;
export function initAccount(api){
 const $=id=>document.getElementById(id);
 const open=(id,output)=>{const dialog=$(id);dialog.querySelector('form')?.reset();if(output)$(output).textContent='';if(!dialog.open)dialog.showModal();};
 for(const button of document.querySelectorAll('[data-account-close]'))button.onclick=()=>button.closest('dialog').close();
 // Wspólna obsługa formularzy: jedno wysłanie naraz, wynik albo błąd pod formularzem.
 const submit=(formId,outputId,action)=>{
  const form=$(formId),output=$(outputId),button=form.querySelector('[type=submit]');
  form.onsubmit=async event=>{
   event.preventDefault();
   const values=Object.fromEntries(new FormData(form));
   if('confirm'in values&&values.confirm!==values.password){output.textContent='Hasła muszą być identyczne.';return;}
   button.disabled=true;output.textContent='';
   try{output.textContent=await action(values);form.reset();}
   catch(error){output.textContent=text(error);}
   finally{button.disabled=false;}
  };
 };
 $('forgotButton').onclick=()=>open('forgotDialog','forgotMessage');
 submit('forgotForm','forgotMessage',async({email})=>{await api.forgotPassword(email);return 'Jeśli ten adres jest potwierdzony na którymś koncie, wysłaliśmy na niego link.';});

 const showEmail=async()=>{
  const {email}=await api.me();
  $('accountEmail').textContent=email?'E-mail konta: '+email:'Brak potwierdzonego e-maila — bez niego nie odzyskasz zapomnianego hasła.';
 };
 $('accountButton').onclick=async()=>{
  $('accountDialog').querySelectorAll('form').forEach(form=>form.reset());
  $('accountEmailMessage').textContent=$('accountPasswordMessage').textContent=$('accountEmail').textContent='';
  $('accountDialog').showModal();
  try{await showEmail();}catch(error){$('accountEmail').textContent=text(error);}
 };
 submit('emailForm','accountEmailMessage',async({email,current})=>{await api.changeEmail(current,email);return 'Wysłaliśmy link na '+email+'. Adres zapisze się po kliknięciu.';});
 submit('passwordForm','accountPasswordMessage',async({current,password})=>{await api.changePassword(current,password);return 'Hasło zmienione. Inne urządzenia zostały wylogowane.';});

 let resetToken=null;
 submit('resetForm','resetMessage',async({password})=>{await api.resetPassword(resetToken,password);return 'Hasło zmienione. Zamknij okno i zaloguj się nowym hasłem.';});
 const followLink=async()=>{
  const match=/^#(verify|reset)=([A-Za-z0-9_-]{43})$/.exec(location.hash);
  if(!match)return;
  // Token znika z paska adresu i historii zaraz po odczytaniu.
  history.replaceState(null,'',location.pathname+location.search);
  if(match[1]==='reset'){resetToken=match[2];open('resetDialog','resetMessage');return;}
  open('verifyDialog');$('verifyMessage').textContent='Potwierdzanie…';
  try{await api.verifyEmail(match[2]);$('verifyMessage').textContent='Adres e-mail potwierdzony.';}
  catch(error){$('verifyMessage').textContent=text(error);}
 };
 addEventListener('hashchange',followLink);
 void followLink();
}

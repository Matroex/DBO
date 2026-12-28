// Dane operatora w regulaminie i polityce pochodzą z .env, żeby nie trafiły do publicznego repozytorium.
const fields={
 TERMS_DATE:'data publikacji',
 OPERATOR_NAME:'imię i nazwisko albo nazwa',
 OPERATOR_ADDRESS:'adres',
 CONTACT_EMAIL:'adres e-mail',
 HOSTING:'dostawca serwera: nazwa firmy i kraj',
 DATA_TRANSFER:'czy któryś dostawca przetwarza dane poza Europejskim Obszarem Gospodarczym i na jakiej podstawie'
};
// Nazwy zmiennych z .env; test harnessu pilnuje, że Compose przekazuje je grze.
export const legalSettings=Object.keys(fields).map(key=>'DBO_'+key);
const escape=text=>text.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export function fillLegal(html,env={}){
 return html.replace(/\{\{([A-Z_]+)\}\}/g,(whole,key)=>{
  if(!Object.hasOwn(fields,key))return whole;
  const value=env['DBO_'+key]?.trim();
  return value?escape(value):'<mark>[UZUPEŁNIJ: '+fields[key]+']</mark>';
 });
}

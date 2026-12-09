// Wspólny „Zapisz wszystko” Panelu Twórcy. Każda sekcja (mapy, quest, przedmiot…) mówi, czy ma niezapisane
// zmiany i jak je zapisać; ta funkcja przechodzi po wszystkich po kolei i zbiera, co się udało, a co nie.
// Sekcja uznana za zapisaną dopiero, gdy po zapisie nie ma już w niej zmian (zapis mógł odrzucić serwer).
export async function saveSections(sections,{failure=()=>''}={}){
 const saved=[],problems=[];
 for(const section of sections){
  if(!section.dirty())continue;
  try{await section.save();}catch(e){problems.push(section.label+': '+(e?.message||e));continue;}
  if(section.dirty()){const why=failure();problems.push(section.label+': nie zapisano'+(why?' — '+why:''));}
  else saved.push(section.label);
 }
 return {ok:!problems.length,saved,problems};
}

// Krótki opis wyniku dla paska stanu.
export function saveSummary({ok,saved,problems}){
 if(ok)return saved.length?'✓ Zapisano wszystko: '+saved.join(', ')+'.':'✓ Wszystko jest zapisane.';
 return '⚠ Nie wszystko się zapisało. '+problems.join(' · ')+(saved.length?' (Zapisano: '+saved.join(', ')+'.)':'');
}

// Co jest niezapisane, jednym zdaniem: „mapy, quest „X”, przedmiot”.
export const unsavedText=labels=>labels.length?'● Niezapisane: '+labels.join(', '):'✓ Wszystko zapisane';

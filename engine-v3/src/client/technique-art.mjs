// Grafika techniki per poziom: assets/techniques/<id>_<poziom>.png. Przemiana bez niej pokazuje grafikę wyglądu,
// a gdy i tej nie ma, zostaje zaślepka.
export const techniqueLevelArt=level=>Math.max(1,Math.min(5,Number(level)||1));
export function techniqueImage(technique,{base='/engine-art/',level=technique.level,alt=''}={}){
 // „:” w identyfikatorze nie może być w nazwie pliku, więc w grafice zastępuje go „-”.
 const sources=[base+'techniques/'+encodeURIComponent(technique.id.replaceAll(':','-'))+'_'+techniqueLevelArt(level)+'.png',...(technique.formId?[base+'techniques/form-'+technique.formId+'.jpg']:[])];
 const img=document.createElement('img');img.alt=alt;img.draggable=false;
 // Boska technika: złota ramka (zaślepka dziedziczy klasę).
 if(technique.divine)img.className='tech-divine';
 img.onerror=()=>{
  if(sources.length){img.src=sources.shift()??'';return;}
  // Zaślepka dziedziczy klasę i rozmiar obrazka, który zastępuje, inaczej rozpycha kafelek.
  const placeholder=document.createElement('span');placeholder.className=('tech-placeholder '+img.className).trim();placeholder.style.cssText=img.style.cssText;placeholder.textContent='✦';
  placeholder.title='Brak grafiki';if(alt){placeholder.setAttribute('role','img');placeholder.setAttribute('aria-label',alt);}
  img.replaceWith(placeholder);
 };
 img.src=sources.shift()??'';return img;
}

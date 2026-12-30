// Pod myszą sama grafika w rozmiarze z kratki. Domyślny obrazek przeglądarka robi z całej kratki i potrafi wyjść z niego sam kwadrat.
export function setItemDragImage(event,cell){
 const img=cell.querySelector('img.dbi-item-image');
 if(!img?.complete||!img.naturalWidth)return;
 const box=img.getBoundingClientRect(),dpr=window.devicePixelRatio||1,canvas=document.createElement('canvas');
 canvas.width=Math.round(box.width*dpr);canvas.height=Math.round(box.height*dpr);
 const scale=Math.min(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
 // drawImage dekoduje grafikę od razu, także gdy przeglądarka zdążyła ją wyrzucić z pamięci.
 canvas.getContext('2d').drawImage(img,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
 // Chromium robi obrazek tylko z elementu w dokumencie, więc płótno stoi chwilę poza ekranem.
 canvas.style.cssText='position:absolute;left:0;top:-10000px;pointer-events:none;width:'+box.width+'px;height:'+box.height+'px';
 document.body.append(canvas);setTimeout(()=>canvas.remove());
 event.dataTransfer.setDragImage(canvas,event.clientX-box.left,event.clientY-box.top);
}

const source=document.getElementById('source'),status=document.getElementById('status'),save=document.getElementById('save');
let result=null,sequence=0;
source.addEventListener('change',async()=>{
 const current=++sequence;result=null;save.disabled=true;status.textContent='';
 const file=source.files[0];if(!file)return;
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=15;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,15,15);
  const rgba=Array.from(ctx.getImageData(0,0,15,15).data);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
  if(current!==sequence)return;
  result={version:1,width:15,height:15,sourceSha256:hash,rgba};save.disabled=false;
  status.textContent='Gotowe: '+rgba.length+' wartości RGBA. SHA-256: '+hash;
 }catch(e){if(current===sequence)status.textContent=String(e.message??e);}
 finally{URL.revokeObjectURL(url);}
});
save.addEventListener('click',()=>{
 if(!result)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(result)+'\n'],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='island-raster.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

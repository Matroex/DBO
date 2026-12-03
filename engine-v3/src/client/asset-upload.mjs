export async function uploadPng(file,token,request){
 if(!file||file.size<=0||file.size>4*1024*1024)throw Error('Wybierz PNG do 4 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const payload={name:file.name.slice(0,120),base64:btoa(binary)};
 if(request)return (await request('/api/v1/gm/assets',payload)).asset;
 const response=await fetch('/api/v1/gm/assets',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const data=await response.json();if(!response.ok)throw Error(data.error??'asset_upload_failed');return data.asset;
}

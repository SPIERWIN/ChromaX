// Only physical inventory of the real Ornata; no account or credential API.
const api=window.apiElectron;
const say=async name=>fetch('/status/'+name,{credentials:'omit',cache:'no-store',redirect:'error'}).catch(()=>{});
if(location.hostname==='localhost'&&location.port==='3000'&&location.pathname==='/'){
 if(typeof api?.doRzDeviceAction!=='function'||typeof api?.doElectronAction!=='function'){
  await say('api-unavailable');
 }else{
  await say('api-present');
  for(let i=0;i<45;i++){
   try{
    const usb=await api.doRzDeviceAction({action:'usb.getDevices'});
    const ids=[...new Set((Array.isArray(usb)?usb:[]).filter(d=>d?.vendorId===5426&&d.productId===542&&typeof d.deviceContainerId==='string'&&d.deviceContainerId.length).map(d=>d.deviceContainerId))];
    if(ids.length>1){await say('ambiguous-542');break;}
    if(ids.length===1){
     const hid=await api.doRzDeviceAction({action:'hid.getDevices'});
     const matches=(Array.isArray(hid)?hid:[]).filter(d=>d?.vendorId===5426&&d.productId===542&&d.deviceContainerId===ids[0]&&d.interface===2);
     if(matches.length){
      await say('real-542-hid2-confirmed');
      for(let j=0;j<20;j++){
       const permission=await fetch('/proceed.txt',{credentials:'omit',redirect:'error',cache:'no-store'});
       if(permission.ok){
        const url=new URL('/synapse/products/542/mw/index.html',location.origin);
        url.searchParams.set('containerId',ids[0]);
        location.replace(url.href);
        break;
       }
       await new Promise(r=>setTimeout(r,500));
      }
      break;
     }
    }
   }catch{}
   if(i===44)await say('target-not-ready');
   await new Promise(r=>setTimeout(r,1000));
  }
 }
}

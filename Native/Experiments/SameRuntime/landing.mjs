// Only physical inventory of the real Ornata; no account or credential API.
const api=window.apiElectron;
// Set by runtime.py for each cycle: a page left by an earlier one gets 410 and stops.
const cycle='__CHROMAX_CYCLE__';
const ask=path=>fetch(path+'?cycle='+cycle,{credentials:'omit',cache:'no-store',redirect:'error'});
const say=name=>ask('/status/'+name).catch(()=>{});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// Outlasts LAUNCH_TIMEOUT+READY_TIMEOUT in runtime.py, which decides when to give up.
const deadline=Date.now()+210000;
// The helper refuses until it has validated the launch, so keep asking until then.
const permission=async()=>{
 for(let lost=0;Date.now()<deadline&&lost<5;){
  try{
   await say('real-542-hid2-confirmed');
   const r=await ask('/proceed.txt');
   if(r.ok)return true;
   if(r.status===410)return false;
   lost=0;
  }catch{lost++}
  await pause(500);
 }
 return false;
};
const find=async()=>{
 const usb=await api.doRzDeviceAction({action:'usb.getDevices'});
 const ids=[...new Set((Array.isArray(usb)?usb:[]).filter(d=>d?.vendorId===5426&&d.productId===542&&typeof d.deviceContainerId==='string'&&d.deviceContainerId.length).map(d=>d.deviceContainerId))];
 if(ids.length>1)return {ambiguous:true};
 if(!ids.length)return null;
 const hid=await api.doRzDeviceAction({action:'hid.getDevices'});
 return (Array.isArray(hid)?hid:[]).some(d=>d?.vendorId===5426&&d.productId===542&&d.deviceContainerId===ids[0]&&d.interface===2)?{id:ids[0]}:null;
};
if(location.hostname==='localhost'&&location.port==='3000'&&location.pathname==='/'){
 if(typeof api?.doRzDeviceAction!=='function'||typeof api?.doElectronAction!=='function'){
  await say('api-unavailable');
 }else{
  let current=(await say('api-present'))?.status!==410,found=null;
  while(current&&!found&&Date.now()<deadline){
   try{found=await find()}catch{}
   if(!found){await pause(1000);current=(await say('api-present'))?.status!==410}
  }
  if(found?.ambiguous)await say('ambiguous-542');
  else if(found){
   if(await permission()){
    const url=new URL('/synapse/products/542/mw/index.html',location.origin);
    url.searchParams.set('containerId',found.id);
    location.replace(url.href);
   }
  }else if(current)await say('target-not-ready');
 }
}

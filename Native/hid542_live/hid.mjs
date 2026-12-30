// Inventaire uniquement. Aucun appel à openDevice dans le chemin de chargement.
export async function inspectHid(api,usb,signal){
 if(signal.aborted)return 'cancelled'
 let timer,records
 try{
  records=await Promise.race([api.doRzDeviceAction({action:'hid.getDevices'}),
   new Promise(resolve=>{timer=setTimeout(()=>resolve(null),3000)})])
 }catch{return 'host-error'}finally{clearTimeout(timer)}
 if(signal.aborted)return 'cancelled'
 if(!Array.isArray(records))return 'hid-unavailable'
 // The real host returned identical duplicate HID rows, so collapse only equal target rows.
 const unique=[];const keys=new Set()
 for(const row of records){
  if(row?.vendorId===5426&&row.productId===542&&row.deviceContainerId===usb.deviceContainerId&&row.interface===2){
   const k=JSON.stringify([row.vendorId,row.productId,row.deviceContainerId,row.interface,row.path,row.serialNumber??'']);
   if(keys.has(k))continue;keys.add(k)
  }
  unique.push(row)
 }
 const match=select(usb,unique)
 if(match.state!=='hid2-stop')return match.state
 if(signal.aborted)return 'cancelled'
 const permission=await fetch('./permit-open.txt',{credentials:'omit',redirect:'error',signal})
 if(!permission.ok)return 'open-already-attempted'
 if(signal.aborted)return 'cancelled'
 const request=plan(usb,unique,{reportId:0,transactionId:0})
 let opened=false,releaseOk=false,mutex=false,state='edition-error'
 const identity={...request.release.payload,claimInterface:2}
 const reportArgs={...identity,protocol:'25',reportId:0,reportLength:91}
 const decode=(r,tx,cmd,size)=>{
  if(!r||r.length!==90)return null
  const b=Array.from(r)
  if(b[0]!==2||b[1]!==tx||b[2]||b[3]||b[5]!==size||b[6]!==0||b[7]!==cmd)return null
  if(b.slice(2,88).reduce((x,y)=>x^y,0)!==b[88])return null
  return b.slice(8,8+size)
 }
 try{
  const reply=await api.doRzDeviceAction(request.open)
  opened=reply?.result===true&&!reply.errorMsg
  if(!opened){state='open-refused'}else{
   await new Promise(r=>setTimeout(r,12))
   const fw=decode(await api.doRzDeviceAction({action:'hid.getFeatureReport',payload:reportArgs}),0,129,2)
   if(!fw){state='fw-unconfirmed'}else if(signal.aborted){state='cancelled'}else{
    // Native Mac and 542 Windows both specify Read Edition [3,0,134].
    const report=new Uint8Array(90);report[1]=1;report.set([3,0,134],5);report[88]=report.subarray(2,88).reduce((a,b)=>a^b,0)
    mutex=true
    const written=await api.doRzDeviceAction({action:'hid.sendFeatureReportMutex',payload:{...reportArgs,dataSend:Array.from(report)}})
    if(written!==91){state='edition-send-unconfirmed'}else{
     await new Promise(r=>setTimeout(r,20))
     const edition=decode(await api.doRzDeviceAction({action:'hid.getFeatureReport',payload:reportArgs}),1,134,3)
     state=edition?'edition-'+edition.join('-'):'edition-response-unconfirmed'
     if(mutex){try{await api.doRzDeviceAction({action:'hid.releaseMutex',payload:identity});mutex=false}catch{}}
     let mode=null
     if(edition&&!mutex&&!signal.aborted){
      // Read device mode: official protocol 25 [2,0,132]. No mode write.
      const report=new Uint8Array(90);report[1]=2;report.set([2,0,132],5);report[88]=report.subarray(2,88).reduce((a,b)=>a^b,0)
      mutex=true
      try{const written=await api.doRzDeviceAction({action:'hid.sendFeatureReportMutex',payload:{...reportArgs,dataSend:Array.from(report)}})
       if(written===91){await new Promise(r=>setTimeout(r,20));mode=decode(await api.doRzDeviceAction({action:'hid.getFeatureReport',payload:reportArgs}),2,132,2)}
      }finally{if(mutex){try{await api.doRzDeviceAction({action:'hid.releaseMutex',payload:identity});mutex=false}catch{}}}
      if(mode)await fetch('./result-device-mode-confirmed.txt',{credentials:'omit',redirect:'error',signal})
     }
     if(edition&&mode&&!mutex&&typeof api.doElectronAction==='function'&&!signal.aborted){
      // Publish genuine physical identity, with the native initial WAITING state only.
      // The reference Mac middleware uses this same window-scoped key for runtime data.
      const runtime={productId:542,primaryPid:542,vendorId:5426,deviceContainerId:usb.deviceContainerId,
       ...(edition[1]===0&&edition[0]===4?{name:{en:'Razer Ornata Chroma',fr:'Razer Ornata Chroma'},productName:{en:'Razer Ornata Chroma',fr:'Razer Ornata Chroma'},editionName:{en:'',fr:''}}:{productName:'Razer Ornata Chroma'}),baseProductName:'Razer Ornata Chroma',category:'KEYBOARD',subCategory:'',
       serialNumber:'',editionId:edition[1],layoutId:edition[0],
       isChromaDevice:true,setupStatus:'waiting',activeProfile:'',profiles:[],firmwareVersion:fw.join('.'),
       MWWindowName:window.name,UIWindowName:window.name.replace(/_mw$/,'_ui')}
      // An existing profile is only read and checked, never repaired or replaced.
      // Without one (first start on this Mac), create the default structure of the official 542 module, Mac schema 12.
      // Refuse before the runtime publication/cleanup block.
      let storage
      try{
       const key='synapse_542'
       storage=await navigator.locks.request('STORAGE_LOCK_'+key,{mode:'exclusive'},()=>{
        if(localStorage.getItem(key)===null){
         const guid=crypto.randomUUID()
         const profile={guid,name:'Ornata-Default',switchOffLighting:{isDisplayOn:false,isIdleEnabled:false,idleMinutes:1},brightness:{isEnabled:true,value:100},quickEffects:{selectedEffectId:3},gamingMode:{state:0,isWindowsKeyDisabled:false,isAltTabDisabled:false,isAltF4Disabled:false},macro:{},mappings:[]}
         localStorage.setItem(key,JSON.stringify({version:1,schemaVersion:12,isDefault:true,vendorId:5426,productId:542,category:'KEYBOARD',reportIDs:{4:'razerKeyReportID',5:'hardwareEventReportID'},profiles:[profile],selectedProfile:{},activeProfile:guid}))
        }
        const v=JSON.parse(localStorage.getItem(key))
        if(v?.vendorId!==5426||v?.productId!==542||v?.category!=='KEYBOARD'||v?.schemaVersion!==12||!Array.isArray(v.profiles)||!v.profiles.length)throw Error('unexpected profile')
        if(!v.profiles.every(p=>typeof p?.guid==='string'&&p.guid.length>0&&typeof p.name==='string')||new Set(v.profiles.map(p=>p.guid)).size!==v.profiles.length||v.profiles.filter(p=>p.guid===v.activeProfile).length!==1)throw Error('ambiguous profile')
        return v
       })
      }catch{await fetch('./result-profile-refused.txt',{credentials:'omit',redirect:'error',signal}).catch(()=>{});return 'profile-refused'}
      // Serial number read from the keyboard itself, for the local Razer engine only. Never logged.
      let actualSerial=''
      const serialReport=new Uint8Array(90);serialReport[1]=3;serialReport.set([22,0,130],5);serialReport[88]=serialReport.subarray(2,88).reduce((a,b)=>a^b,0)
      mutex=true
      try{
       const written=await api.doRzDeviceAction({action:'hid.sendFeatureReportMutex',payload:{...reportArgs,dataSend:Array.from(serialReport)}})
       if(written===91){
        await new Promise(r=>setTimeout(r,20))
        const raw=decode(await api.doRzDeviceAction({action:'hid.getFeatureReport',payload:reportArgs}),3,130,22)
        if(raw){
         const end=raw.indexOf(0),part=end<0?raw:raw.slice(0,end)
         if(part.length>=4&&(end<0||raw.slice(end).every(c=>c===0))&&part.every(c=>c>=33&&c<=126)){
          const v=String.fromCharCode(...part)
          if(/^[A-Za-z0-9._-]+$/.test(v)&&!/^(?:0+|F+|unknown|none|null|default)$/i.test(v))actualSerial=v
         }
        }
       }
      }catch{actualSerial=''}finally{if(mutex){try{await api.doRzDeviceAction({action:'hid.releaseMutex',payload:identity});mutex=false}catch{}}}
      if(mutex||signal.aborted)return 'identity-unconfirmed'
      // Some keyboards have no usable serial number: it stays empty, as in the first tests of this module.
      await fetch(actualSerial?'./result-identity-confirmed.txt':'./result-identity-without-serial.txt',{credentials:'omit',redirect:'error',signal})
      runtime.serialNumber=actualSerial
      let registered=false,published=false
      try{
       runtime.activeProfile=storage.activeProfile
       runtime.profiles=storage.profiles.map(p=>({name:p.name,guid:p.guid}))
       await fetch('./result-profile-confirmed.txt',{credentials:'omit',redirect:'error',signal})
       await api.doElectronAction({action:'setWindowStorageItem',payload:{key:'connectedDevices',value:JSON.stringify(runtime)}})
       published=true
       const observed=await api.doElectronAction({action:'getWindowStorageItem',payload:{key:'connectedDevices'}})
       const rows=typeof observed==='string'?JSON.parse(observed):observed
       registered=Array.isArray(rows)&&rows.some(row=>{try{const v=typeof row.value==='string'?JSON.parse(row.value):row.value;return v?.productId===542&&v?.deviceContainerId===usb.deviceContainerId&&v?.setupStatus==='waiting'}catch{return false}})
       if(registered){
        await fetch('./result-runtime-waiting-confirmed.txt',{credentials:'omit',redirect:'error',signal})
        // Observe native service initialization; never synthesize initializedDevices.
        for(let i=0;i<8&&!signal.aborted;i++){
         await new Promise(r=>setTimeout(r,3000))
         const init=await api.doElectronAction({action:'getWindowStorageItem',payload:{key:'initializedDevices'}})
         const ir=typeof init==='string'?JSON.parse(init):init
         const ok=Array.isArray(ir)&&ir.some(row=>{try{const v=typeof row.value==='string'?JSON.parse(row.value):row.value;return !!v?.[542]}catch{return false}})
         if(ok){state='runtime-initialized-event';break}
        }
        if(state!=='runtime-initialized-event')state='runtime-waiting-no-init'
        else {
         await fetch('./result-profile-runtime-initialized.txt',{credentials:'omit',redirect:'error',signal})
         // Ready is reached only after real firmware, edition and mode reads, verified local profile,
         // native initialization event and voluntary release so the genuine lighting engine can connect.
         const verified=JSON.parse(localStorage.getItem('synapse_542'))
         if(verified?.productId!==542||!verified.profiles?.some(p=>p.guid===verified.activeProfile)||mutex||signal.aborted)throw Error('real readiness prerequisite missing')
         await api.doRzDeviceAction(request.release);opened=false;releaseOk=true
         runtime.setupStatus='ready'
         await api.doElectronAction({action:'setWindowStorageItem',payload:{key:'connectedDevices',value:JSON.stringify(runtime)}})
         const read=await api.doElectronAction({action:'getWindowStorageItem',payload:{key:'connectedDevices'}})
         const rows=typeof read==='string'?JSON.parse(read):read
         const verifiedReady=Array.isArray(rows)&&rows.some(row=>{try{const v=typeof row.value==='string'?JSON.parse(row.value):row.value;return v?.productId===542&&v?.deviceContainerId===usb.deviceContainerId&&v?.setupStatus==='ready'&&v.activeProfile===verified.activeProfile}catch{return false}})
         if(!verifiedReady)throw Error('native ready publication unconfirmed')
         await fetch('./result-runtime-driver-initialized.txt',{credentials:'omit',redirect:'error',signal})
         // Wait for Chroma to exercise this real initialized device; never invent engine ACKs.
         state='runtime-driver-initialized'
         while(!signal.aborted)await new Promise(r=>setTimeout(r,2000))
        }
       }else state='runtime-waiting-unconfirmed'
      }catch{state='runtime-error'}finally{
       // Remove this module's own window-scoped data; original profile is isolated.
       if(published)try{await api.doElectronAction({action:'removeWindowStorageItem',payload:{key:'connectedDevices'}})}catch{}
      }
     }
    }
   }
  }
 }catch{state=opened?'edition-error':'open-error'}finally{
  if(mutex)try{await api.doRzDeviceAction({action:'hid.releaseMutex',payload:identity})}catch{}
  if(opened)try{const reply=await api.doRzDeviceAction(request.release);releaseOk=reply?.result===true||reply===true}catch{}
 }
 return opened?state+'-'+(releaseOk?'released':'release-unconfirmed'):state
}
export function select(usb,records){
 const identity=d=>d?.productId===542&&d.vendorId===5426&&
   typeof d.deviceContainerId==='string'&&d.deviceContainerId.trim().length>0
 if(!identity(usb))return {state:'no-match'}
 const candidates=records.filter(d=>identity(d)&&d.deviceContainerId===usb.deviceContainerId)
 const exact=candidates.filter(d=>d.interface===2)
 if(!exact.length)return {state:candidates.some(d=>d.interface===-1)?'interface-unknown':'no-hid2'}
 if(exact.length!==1){
  const key=d=>JSON.stringify([d.vendorId,d.productId,d.deviceContainerId,d.interface,d.path,d.serialNumber??''])
  return {state:exact.every(d=>key(d)===key(exact[0]))?'hid-duplicate-identical':'hid-ambiguous-distinct'}
 }
 const d=exact[0]
 if(!d.path||typeof d.path!=='string'||records.filter(r=>r?.path===d.path).length!==1)return {state:'bad-path'}
 if(d.serialNumber&&usb.serialNumber&&d.serialNumber!==usb.serialNumber)return {state:'serial-mismatch'}
 return {state:'hid2-stop',path:d.path}
}
// Descripteur hors ligne uniquement. Exiger une référence 542 indépendante pour les deux octets.
export function plan(usb,records,{reportId,transactionId}={}){
 const match=select(usb,records)
 if(match.state!=='hid2-stop'||reportId!==0||!Number.isInteger(transactionId)||transactionId<0||transactionId>30)
   throw Error('unconfirmed parameters')
 const device={vendorId:5426,productId:542,deviceContainerId:usb.deviceContainerId}
 const report=new Uint8Array(90)
 report[1]=transactionId
 report.set([2,0,129],5)
 report[88]=report.subarray(2,88).reduce((a,b)=>a^b,0)
 return {open:{action:'hid.openDevice',payload:{...device,path:match.path,claimInterface:2,
  queryData:[reportId,...report],queryMethod:''}},release:{action:'hid.removeDevice',payload:device}}
}

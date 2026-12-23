import {inspectHid} from './hid.mjs'
import {french542} from './layout.mjs'
const route='/synapse/products/542/mw/index.html'
export async function attach(url,api,read,signal){
 const u=new URL(url)
 if(u.protocol!=='http:'||u.hostname!=='localhost'||!u.port||u.pathname!==route||u.username||u.password)return 'origin'
 const param=k=>u.searchParams.getAll(k)
 const [id]=param('containerId'),[serial]=param('serialNumber')
 if(!id?.trim()||param('containerId').length!==1||param('serialNumber').length>1)return 'context'
 const [bytes,fr]=await Promise.all([read('model.json'),read('fr.json')])
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(hash!=='774c380d0edf4e11106f42e9032ef4932853d1c22d3705b47b01f7d40db75104'||fr.sha256!==hash)return 'model'
 const raw=JSON.parse(new TextDecoder().decode(bytes)),l=raw.ledConfig.ledConfig_0_4
 const layout=french542(fr)
 layout.verify()
 const rowAt=new Map(fr.rows.map(r=>[r.MatrixPos.join(),r]))
 if(l.LedMatrix.some(x=>rowAt.get(x.MatrixPos.join())?.DevicePos.join()!==x.DevicePos.join())||
 l.LedInputMap.some(x=>{const r=rowAt.get(x.MatrixPos.join());return r?.InputType!==x.InputType||r.InputData.join()!==x.InputData.join()}))return 'layout'
 if(!api||typeof api.doRzDeviceAction!=='function')return 'no-usb-api'
 if(signal.aborted)return 'cancelled'
 let timer,devices
 try{
 devices=await Promise.race([api.doRzDeviceAction({action:'usb.getDevices'}),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),3000)})])
 }catch{return 'host-error'}finally{clearTimeout(timer)}
 if(signal.aborted)return 'cancelled'
 if(!Array.isArray(devices))return 'no-list'
 const hits=devices.filter(d=>d?.vendorId===5426&&d.productId===542&&d.deviceContainerId===id)
 if(!hits.length)return 'no-match'
 // Read-only inventory: distinguish duplicate USB rows from multiple independent entries.
 const usbKey=d=>JSON.stringify([d.vendorId,d.productId,d.deviceContainerId,d.locationId??null,d.deviceAddress??null,d.serialNumber??''])
 const identical=hits.every(d=>usbKey(d)===usbKey(hits[0]))
 if(hits.length>1&&!identical)return 'usb-ambiguous-distinct'
 if(serial&&hits[0].serialNumber!==serial)return 'serial-mismatch'
 if(typeof api.response!=='function'||typeof api.doBleDeviceAction!=='function')return 'partial-host'
 const hidState=await inspectHid(api,hits[0],signal)
 return hits.length>1?'usb-duplicate-'+hidState:hidState
}
if(typeof window!=='undefined'&&window===window.top){
 const control=new AbortController()
 window.addEventListener('pagehide',()=>control.abort(),{once:true})
 const read=async file=>{
 const r=await fetch('./'+file,{credentials:'omit',redirect:'error',signal:control.signal})
 if(!r.ok)throw Error('asset')
 return file==='model.json'?r.arrayBuffer():r.json()
 }
 const state=await attach(location.href,window.apiElectron,read,control.signal).catch(()=>'invalid')
 if(!control.signal.aborted){
 document.title='542 · '+state
 await fetch('./result-'+state+'.txt',{credentials:'omit',redirect:'error',signal:control.signal})
 }
}

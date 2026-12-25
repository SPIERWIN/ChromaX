// Original pure selector, extracted from the ChromaX HID module.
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

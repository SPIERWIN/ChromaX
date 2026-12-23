export function validate(m) {
 const l=m.ledConfig?.ledConfig_0_4, cfg=m.rzDeviceConfig
 if(m.vendorId!==5426||m.productId!==542||cfg?.claimInterface!==2||cfg.rzDeviceName!=='rzDevice25ChromaEffect'||l?.Layout!==4||l.LedMatrix.length!==111||l.LedInputMap.length!==110||!atob(m.svg.svg_0_4).includes('<svg'))throw Error('model')
 const pos=new Map(l.LedMatrix.map(x=>[x.MatrixPos.join(),x.DevicePos.join()]))
 if(pos.size!==111||new Set(pos.values()).size!==111||!l.LedInputMap.every(x=>pos.has(x.MatrixPos.join())))throw Error('layout')
 return {positions:pos.size,nativeReady:false}
}
if(typeof document!=='undefined'){
 const response=await fetch('./model.json',{credentials:'omit',referrerPolicy:'no-referrer'})
 if(!response.ok)throw Error('manifest')
 validate(await response.json())
 document.title='Ornata 542 — manifeste vérifié, initialisation suspendue'
 await fetch('./validated.txt',{credentials:'omit',referrerPolicy:'no-referrer'})
}

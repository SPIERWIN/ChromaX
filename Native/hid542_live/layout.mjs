// HID page 7 -> noms physiques du SVG. Seules sept touches sont traduites.
const names = new Map([[26,'W'],[4,'A'],[22,'S'],[7,'D'],[23,'T'],[21,'R'],[44,'Space']])
const byte = x => Number.isInteger(x) && x>=0 && x<=255
const pair = p => Array.isArray(p) && p.length===2 && p.every(byte)
const check = ok => { if (!ok) throw Error('layout') }

export function french542(source) {
  const doc = structuredClone(source)
  const {rows,config:c,rzDeviceConfig:d} = doc
  const offsets = new Map(), inputs = new Map(), keys = new Map()
  function verify() {
    check(doc.productId===542 && doc.vendorId===5426 && c.Layout===4 &&
      c.VID===5426 && c.PID===542 && c.MatrixMaxRow===7 && c.MatrixMaxCol===23 &&
      c.DeviceMaxRow===6 && c.DeviceMaxCol===22 && doc.isRegisterInputEvents===true &&
      doc.isChromaStudioSupported===true && d.claimInterface===2 &&
      d.rzDeviceName==='rzDevice25ChromaEffect' && rows.length===111)
    offsets.clear()
    inputs.clear()
    keys.clear()
    for (const row of rows) {
      const {MatrixPos:m,DevicePos:p,InputType:t,InputData:v,name,center} = row
      check(pair(m) && pair(p) && m[0]<7 && m[1]<23 && p[0]<6 && p[1]<22)
      offsets.set(m.join(','),3*(22*p[0]+p[1]))
      if (t) {
        check(['kbd','dkm'].includes(t) && pair(v))
        inputs.set([t,...v].join(','),row)
      } else check(row.region===4 && !name)
      if (name) {
        check(t && center.length===2 && center.every(Number.isFinite) &&
          center[0]>=0 && center[0]<960 && center[1]>=0 && center[1]<360)
        keys.set(name,row)
      }
    }
    check(offsets.size===111 && new Set(offsets.values()).size===111 &&
          inputs.size===110 && keys.size===105)
  }
  function lookup(e) {
    let row
    if (e.type==='hid' && e.page===7) row=keys.get(names.get(e.usage))
    if (['kbd','dkm'].includes(e.type) && pair(e.data))
      row=inputs.get([e.type,...e.data].join(','))
    if (!row) throw Error('input')
    return structuredClone(row)
  }
  function encode(pixels) {
    const result = new Uint8Array(396)
    const seen = new Set()
    for (const {matrix,rgb} of pixels) {
      if (!pair(matrix) || !Array.isArray(rgb) || rgb.length!==3 ||
          !Array.from(rgb).every(byte)) throw Error('pixel')
      const offset = offsets.get(matrix.join(','))
      if (offset===undefined || seen.has(offset)) throw Error('position')
      seen.add(offset)
      result.set(rgb,offset)
    }
    return result
  }
  return {verify,lookup,encode,geometry:()=>rows.filter(r=>r.name)
    .map(r=>({matrix:[...r.MatrixPos],xy:[...r.center]}))}
}

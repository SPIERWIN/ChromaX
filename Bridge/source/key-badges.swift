import AppKit
let args=CommandLine.arguments
let dir=URL(fileURLWithPath:args[1]);let layout=try JSONSerialization.jsonObject(with:Data(contentsOf:dir.appendingPathComponent("layout-per-key.json"))) as! [String:Any]
let gs=layout["groups"] as! [[String:Any]]
var icons=(try JSONSerialization.jsonObject(with:Data(contentsOf:dir.appendingPathComponent("key-icons.json"))) as! [String:String])
for g in gs {
 let index=g["index"] as! Int, name=g["title"] as! String
 let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:120,pixelsHigh:120,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
 NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:bitmap)
 NSColor.clear.setFill(); NSBezierPath(rect:NSRect(x:0,y:0,width:120,height:120)).fill()
 let bounds=NSRect(x:9,y:9,width:102,height:102); let rect=NSBezierPath(roundedRect:bounds,xRadius:15,yRadius:15)
 NSColor(calibratedRed:0.11,green:0.13,blue:0.13,alpha:1).setFill();rect.fill();NSColor(calibratedRed:0.27,green:0.81,blue:0.18,alpha:1).setStroke();rect.lineWidth=5;rect.stroke()
 let short=name.replacingOccurrences(of:"Pavé ",with:"Num ").replacingOccurrences(of:"Retour arrière",with:"Retour").replacingOccurrences(of:"Tabulation",with:"Tab").replacingOccurrences(of:"Windows / Cmd",with:"Cmd").replacingOccurrences(of:"Arrêt défil",with:"Défil")
 let fs=min(34.0,max(16.0,95.0/Double(max(2,short.count))*1.65)); let para=NSMutableParagraphStyle();para.alignment = .center; para.lineBreakMode = .byWordWrapping
 let a=[NSAttributedString.Key.font:NSFont.boldSystemFont(ofSize:fs),.foregroundColor:NSColor.white,.paragraphStyle:para]
 let dims=(short as NSString).boundingRect(with:NSSize(width:94,height:88),options:[.usesLineFragmentOrigin,.usesFontLeading],attributes:a)
 (short as NSString).draw(with:NSRect(x:13,y:60-dims.height/2,width:94,height:dims.height),options:[.usesLineFragmentOrigin,.usesFontLeading],attributes:a)
 NSGraphicsContext.restoreGraphicsState()
 icons[String(index)]="data:image/png;base64,"+bitmap.representation(using:.png,properties:[:])!.base64EncodedString()
}
try JSONSerialization.data(withJSONObject:icons,options:[.sortedKeys]).write(to:dir.appendingPathComponent("key-icons.json"),options:.atomic)
print("Prepared \(gs.count) static key-shaped PNG badges")

import Foundation
import AppKit
import WebKit
import CoreFoundation
import Darwin

// Test-only fixed local child. No shell, network, driver, device, clipboard, or input-monitoring APIs.
private let allowedActions: [String:Set<String>] = [
 "route":["route"], "select":["deviceRef"], "source.select":["id"],
 "profile.select":["profileId"], "profile.delete":["profileId"],
 "macro.delete":["macroId"], "assignment.macro":["macroId"], "text.delete":["textId"], "assignment.text":["textId"],
 "assignment.key":["destinationUsage"], "macro.define":["template"], "text.define":["template"],
 "deselect":[],"refresh-local":[],"proposal-demo":[],"domain.initialize":[],"domain.undo":[],"domain.reconcile":[],"bridge.prepare":[],"bridge.confirm":[],"profile.create":[],"profile.clone":[],"assignment.inherit":[],"profile.clear-overrides":[]
]
private func integer(_ value: Any?) -> Int? {
 guard let n=value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(), n.doubleValue.isFinite, n.doubleValue.rounded() == n.doubleValue, n.doubleValue >= 0, n.doubleValue <= Double(Int32.max) else {return nil}; return n.intValue
}
private func shape(_ x:[String:Any],_ fields:Set<String>)->Bool{Set(x.keys)==fields}
private func validAction(_ a:[String:Any])->Bool{
 guard let type=a["type"] as? String,integer(a["expectedViewRevision"]) != nil,var expected=allowedActions[type] else{return false}
 if type=="macro.define",a["macroId"] != nil{expected.insert("macroId")};if type=="text.define",a["textId"] != nil{expected.insert("textId")};expected.formUnion(["type","expectedViewRevision"])
 return shape(a,expected) // Node verifies finite permitted values and ID patterns independently.
}
// Strict bounded JSON syntax and unique decoded keys, before Foundation can
// discard a duplicate by canonicalizing an object. Separate key set per object.
// Swift String equality is conservatively canonical-equivalence-aware; escaped
// "\u0069d" and "id" are equal after JSON fragment decoding. Only one JSON value,
// no comments/trailing commas/non-JSON whitespace, and no recursion beyond 64.
private struct StrictJSON {
 private let bytes:[UInt8]
 private var i=0
 init(_ data:Data){bytes=Array(data)}
 private var peek:UInt8?{i<bytes.count ? bytes[i] : nil}
 private mutating func take(_ byte:UInt8)->Bool{
  guard peek==byte else{return false};i+=1;return true
 }
 private mutating func whitespace(){while let b=peek,b==0x20||b==0x09||b==0x0A||b==0x0D{i+=1}}
 private func digit(_ b:UInt8?)->Bool{guard let b=b else{return false};return b>=0x30&&b<=0x39}
 private func hex(_ b:UInt8?)->Bool{guard let b=b else{return false};return digit(b)||(b>=0x41&&b<=0x46)||(b>=0x61&&b<=0x66)}
 private mutating func string()->String?{
  let start=i
  guard take(0x22) else{return nil}
  while let b=peek{
   i+=1
   if b==0x22{
    // Let Foundation decode the individually bounded, strictly scanned token,
    // including surrogate pairs. Nil means invalid/unrepresentable JSON string.
    return (try? JSONSerialization.jsonObject(with:Data(bytes[start..<i]),options:[.fragmentsAllowed])) as? String
   }
   if b<0x20{return nil}
   if b==0x5C{
    guard let escaped=peek else{return nil};i+=1
    if escaped==0x75{
     for _ in 0..<4{guard hex(peek) else{return nil};i+=1}
    }else if ![UInt8(0x22),0x5C,0x2F,0x62,0x66,0x6E,0x72,0x74].contains(escaped){return nil}
   }
  }
  return nil
 }
 private mutating func number()->Bool{
  _=take(0x2D)
  if !take(0x30){
   guard let b=peek,b>=0x31&&b<=0x39 else{return false}
   i+=1;while digit(peek){i+=1}
  }
  if take(0x2E){guard digit(peek) else{return false};while digit(peek){i+=1}}
  if take(0x65)||take(0x45){
   if !take(0x2B){_=take(0x2D)}
   guard digit(peek) else{return false};while digit(peek){i+=1}
  }
  return true
 }
 private mutating func literal(_ chars:[UInt8])->Bool{for b in chars{guard take(b) else{return false}};return true}
 private mutating func value(_ depth:Int)->Bool{
  guard depth<=64 else{return false};whitespace()
  guard let b=peek else{return false}
  switch b{
  case 0x7B:
   i+=1;whitespace();if take(0x7D){return true};var keys=Set<String>()
   while true{
    whitespace();guard let key=string(),keys.insert(key).inserted else{return false}
    whitespace();guard take(0x3A),value(depth+1) else{return false}
    whitespace();if take(0x7D){return true};guard take(0x2C) else{return false}
   }
  case 0x5B:
   i+=1;whitespace();if take(0x5D){return true}
   while true{guard value(depth+1) else{return false};whitespace();if take(0x5D){return true};guard take(0x2C) else{return false}}
  case 0x22:return string() != nil
  case 0x74:return literal([0x74,0x72,0x75,0x65])
  case 0x66:return literal([0x66,0x61,0x6C,0x73,0x65])
  case 0x6E:return literal([0x6E,0x75,0x6C,0x6C])
  case 0x2D,0x30...0x39:return number()
  default:return false
  }
 }
 mutating func uniqueValid()->Bool{
  guard bytes.count<=4096,value(0) else{return false};whitespace();return i==bytes.count
 }
}
private func strictJSON(_ data:Data)->Bool{var scanner=StrictJSON(data);return scanner.uniqueValid()}
private func parse(_ raw:String)->(Data,Int)?{
 guard let data=raw.data(using:.utf8),data.count<=4096,strictJSON(data),let x=try? JSONSerialization.jsonObject(with:data) as? [String:Any],integer(x["version"])==1,let id=integer(x["id"]),id>0,id<=999998,let op=x["operation"] as? String else{return nil}
 if op=="view" {guard shape(x,["version","id","operation"]) else{return nil}}
 else if op=="action" {guard shape(x,["version","id","operation","action"]),let a=x["action"] as? [String:Any],validAction(a) else{return nil}}
 else{return nil} // The webpage cannot request process close; window owner handles it.
 // The input is now unique and strictly valid. Keep the existing single-line NDJSON
 // canonicalization (pretty-printed JSON cannot inject a second request).
 guard let encoded=try? JSONSerialization.data(withJSONObject:x,options:[.sortedKeys]),encoded.count<=4096 else{return nil};return(encoded,id)
}
private enum HostError: Error {case malformed,closed,io}
private final class NodeSession {
 private let process=Process(),input=Pipe(),output=Pipe(),queue=DispatchQueue(label:"chromax.fixture.transport"),root:URL
 private var buffer=Data(),lastID=0,ended=false,closing=false,transportFailed=false
 init(base:URL,durableRoot:String) throws {
   guard durableRoot.range(of:"^/tmp/cx079-[a-zA-Z0-9_-]+$",options:.regularExpression) != nil else{throw HostError.malformed}
   let fm=FileManager.default
   root=fm.temporaryDirectory.appendingPathComponent("chromax-webkit-fixture-"+UUID().uuidString,isDirectory:true)
   try fm.createDirectory(at:root,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700])
   let runner=base.appendingPathComponent("host/runner.mjs")
   let exec=URL(fileURLWithPath:"/opt/homebrew/bin/node")
   guard fm.isExecutableFile(atPath:exec.path), (try? runner.resourceValues(forKeys:[.isRegularFileKey]).isRegularFile)==true else{try? fm.removeItem(at:root);throw HostError.io}
   process.executableURL=exec;process.arguments=[runner.path];process.currentDirectoryURL=base
   process.environment=["TMPDIR":root.path,"PATH":"/opt/homebrew/bin:/usr/bin:/bin","LANG":"en_US.UTF-8","CHROMAX_DURABLE_ROOT":durableRoot]
   process.standardInput=input;process.standardOutput=output;process.standardError=FileHandle.nullDevice
   do{try process.run()}catch{try? fm.removeItem(at:root);throw error}
 }
 private func withDeadline<T>(_ work:()throws->T)throws->T {
   let timer=DispatchSource.makeTimerSource(queue:.global());timer.schedule(deadline:.now()+8)
   timer.setEventHandler{[process] in if process.isRunning{process.terminate();DispatchQueue.global().asyncAfter(deadline:.now()+2){if process.isRunning{_ = Darwin.kill(process.processIdentifier,SIGKILL)}}}};timer.resume();defer{timer.cancel()}
   return try work()
 }
 private func exchange(_ data:Data,id:Int)throws->(String,[String:Any]) {
   guard !ended,process.isRunning,id>lastID else{throw HostError.closed};lastID=id
   return try withDeadline {
     var line=data;line.append(0x0a);try input.fileHandleForWriting.write(contentsOf:line)
     while true {
       if let idx=buffer.firstIndex(of:0x0a) {
         let raw=Data(buffer[..<idx]);buffer.removeSubrange(...idx)
         guard raw.count<=131072,let s=String(data:raw,encoding:.utf8),let r=try? JSONSerialization.jsonObject(with:Data(raw)) as? [String:Any],integer(r["version"])==1,integer(r["id"])==id,let _=r["ok"] as? Bool,let _=r["reason"] as? String,let v=r["view"] as? [String:Any],v["realApplyAvailable"] as? Bool == false,v["realRollbackAvailable"] as? Bool == false,v["purgeScope"] as? String=="ephemeral-engine-only",v["durableFixtureRetained"] as? Bool==true else{throw HostError.malformed}
         return(s,r)
       }
       guard buffer.count<=131072 else{throw HostError.io};var scratch=[UInt8](repeating:0,count:8192);let count=scratch.withUnsafeMutableBytes{Darwin.read(output.fileHandleForReading.fileDescriptor,$0.baseAddress,8192)};if count<0 && errno==EINTR{continue};guard count>0 else{throw HostError.io};buffer.append(contentsOf:scratch.prefix(count))
     }
   }
 }
 func request(_ raw:String,reply:@escaping(String?,String?)->Void){
   guard let (data,id)=parse(raw) else{reply(nil,"INVALID_MESSAGE");return}
   queue.async { [self] in
     guard !closing,!ended,!transportFailed else{DispatchQueue.main.async{reply(nil,"CLOSED")};return}
     do{let (s,_)=try exchange(data,id:id);DispatchQueue.main.async{reply(s,nil)}}catch{transportFailed=true;DispatchQueue.main.async{reply(nil,"TRANSPORT_REFUSED")}}
   }
 }
 func finish(_ completion:@escaping(Bool)->Void){
   queue.async { [self] in
     if ended{DispatchQueue.main.async{completion(false)};return};closing=true
     var confirmed=false
     do {
       let id=lastID+1;let msg=try JSONSerialization.data(withJSONObject:["version":1,"id":id,"operation":"close"])
       let (_,r)=try exchange(msg,id:id);let v=r["view"] as? [String:Any]
       confirmed=(r["ok"] as? Bool == true && r["closed"] as? Bool == true && ["purged","not-needed"].contains(v?["purge"] as? String ?? ""))
     }catch{confirmed=false}
     ended=true;try? input.fileHandleForWriting.close()
     if process.isRunning{do{try withDeadline{process.waitUntilExit()}}catch{confirmed=false}}
     if process.isRunning{process.terminate();confirmed=false}
     if process.isRunning{confirmed=false}else if process.terminationStatus != 0{confirmed=false}
     let fm=FileManager.default
     if confirmed && (try? fm.contentsOfDirectory(atPath:root.path).isEmpty)==true {do{try fm.removeItem(at:root)}catch{confirmed=false}}else{confirmed=false}
     let result=confirmed;DispatchQueue.main.async{completion(result)}
   }
 }
}
final class Harness: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
 private var web:WKWebView!,window:NSWindow!,session:NodeSession?,terminating=false
 private let base=URL(fileURLWithPath:CommandLine.arguments[0]).resolvingSymlinksInPath().deletingLastPathComponent()
 private var page:URL{base.appendingPathComponent("Harness.html").standardizedFileURL}
 func applicationDidFinishLaunching(_ notification:Notification){
   do{guard CommandLine.arguments.count==3,CommandLine.arguments[1]=="--fixture-session" else{throw HostError.malformed};session=try NodeSession(base:base,durableRoot:CommandLine.arguments[2])}catch{print("CHROMAX_HARNESS_START_REFUSED");NSApp.terminate(nil);return}
   let c=WKWebViewConfiguration();c.websiteDataStore = .nonPersistent();c.preferences.javaScriptCanOpenWindowsAutomatically=false
   c.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"chromaxFixture")
   web=WKWebView(frame:.zero,configuration:c);web.navigationDelegate=self
   window=NSWindow(contentRect:NSRect(x:0,y:0,width:1180,height:820),styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false);window.title="ChromaX — BANC FICTIF WebKit durable · aucun effet réel";window.delegate=self;window.contentView=web;window.center();window.makeKeyAndOrderFront(nil);web.loadFileURL(page,allowingReadAccessTo:page)
   NSApp.activate(ignoringOtherApps:true);print("CHROMAX_HARNESS_STARTED_FIXTURE_ONLY")
 }
 func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage,replyHandler:@escaping(Any?,String?)->Void){
   guard !terminating,message.name=="chromaxFixture",message.frameInfo.isMainFrame,message.frameInfo.request.url?.standardizedFileURL==page,let raw=message.body as? String,let s=session else{replyHandler(nil,"REFUSED");return}
   s.request(raw){text,error in replyHandler(text,error)}
 }
 func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
   decisionHandler(navigationAction.targetFrame?.isMainFrame==true && navigationAction.request.url?.standardizedFileURL==page ? .allow:.cancel)
 }
 func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
 func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply{
   guard let s=session else{return .terminateNow};if terminating{return .terminateLater};terminating=true
   s.finish { [weak self] ok in print(ok ? "CHROMAX_EPHEMERAL_PURGED_DURABLE_FIXTURE_RETAINED" : "CHROMAX_HARNESS_PURGE_UNVERIFIED");self?.session=nil;NSApp.reply(toApplicationShouldTerminate:true) };return .terminateLater
 }
}
let a=NSApplication.shared;let delegate=Harness();a.delegate=delegate;a.setActivationPolicy(.regular);a.run()

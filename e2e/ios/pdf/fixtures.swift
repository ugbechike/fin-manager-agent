import AppKit
import PDFKit
let page = NSView(frame: NSRect(x:0,y:0,width:612,height:792))
class Sample: NSView {
 override func draw(_ rect:NSRect){
   for (i,line) in ["Chequing account","December 15, 2026 to January 14, 2027","Opening balance $1,235.50",
      "Date Description Withdrawals Deposits Balance","Dec 20 Netflix 15.00 1,220.50","Jan 02 Pay 200.00 1,420.50",
      "Closing balance $1,420.50"].enumerated(){
     (line as NSString).draw(at:NSPoint(x:40,y:740-22*i),withAttributes:[.font:NSFont.systemFont(ofSize:12)])
   }
 }
}
let view=Sample(frame:page.bounds)
let doc=PDFDocument(data:view.dataWithPDF(inside:view.bounds))!
for name in ["open","protected","cancel"]{
 let url=URL(fileURLWithPath:name+".pdf")
 let options:[PDFDocumentWriteOption:Any]=name=="open" ? [:] : [.userPasswordOption:"synthetic",.ownerPasswordOption:"fixture-owner"]
 precondition(doc.write(to:url,withOptions:options))
 precondition(PDFDocument(url:url)!.isLocked == (name != "open"))
}

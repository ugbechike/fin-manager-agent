import AppKit
final class SyntheticPage: NSView {
  override func draw(_ rect: NSRect) {
    for (index,text) in ["Date Description Amount", "2026-01-05 FABLE MARKET -12.00",
                          "HIDDENCANARY 45.00", "COVEREDCANARY 25.00"].enumerated() {
      (text as NSString).draw(at: NSPoint(x: 20, y: 550-index*48),
        withAttributes: [.foregroundColor:index==2 ? NSColor.white : NSColor.black,
          .font:NSFont.systemFont(ofSize:18)])
    }
  }
}
let view = SyntheticPage(frame: NSRect(x:0,y:0,width:520,height:600))
let pdf = PDFDocument(data:view.dataWithPDF(inside:view.bounds))!
pdf.documentAttributes = [PDFDocumentAttribute.authorAttribute:"AUTHORCANARY"]
let note = PDFAnnotation(bounds:CGRect(x:0,y:390,width:500,height:50),forType:.freeText,withProperties:nil)
note.contents = "ANNOTATIONCANARY"
pdf.page(at:0)!.addAnnotation(note)
let loaded = PDFDocument(data:pdf.dataRepresentation()!)!
let page = loaded.page(at:0)!
precondition(page.string!.contains("HIDDENCANARY"))
let visible = try VisiblePage.read(page)
precondition(!visible.contains("CANARY"))
let clean = try StatementPrivacy.clean(visible)
precondition(clean.contains("FABLE MARKET") && clean.contains("12.00"))
print("Visible data retained, hidden glyphs, covered content, annotations and author excluded")

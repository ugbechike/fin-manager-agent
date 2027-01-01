import AppKit
import PDFKit

// Generate synthetic data in memory. No source path or content is printed.
func fixture() -> Data {
  let bytes = NSMutableData()
  var rect = CGRect(x: 0, y: 0, width: 612, height: 792)
  let pdf = CGContext(consumer: CGDataConsumer(data: bytes)!, mediaBox: &rect, nil)!
  let rows = [
    ["Opening balance CAD 100.00", "2026-02-02  FABLE MARKET           -12.00",
     "2026-02-05  FITNESS FANATIX INC     -8.50"],
    ["2026-02-10  LUFTHANSA KOLN         -20.00", "2026-02-11  DEMO REFUND            +5.00",
     "Closing balance CAD 64.50"]
  ]
  for (i, lines) in rows.enumerated() {
    pdf.beginPDFPage(nil)
    NSGraphicsContext.current = NSGraphicsContext(cgContext: pdf, flipped: false)
    let text = ["CAD Chequing Statement    Page \(i+1) of 2", "Period 2026-02-01 to 2026-02-28",
      "Date        Transaction             Amount"] + lines
    for (n,line) in text.enumerated() {
      (line as NSString).draw(at: NSPoint(x: 34, y: 728-32*n),
        withAttributes: [.font:NSFont.monospacedSystemFont(ofSize: 14, weight: .regular)])
    }
    NSGraphicsContext.current = nil
    pdf.endPDFPage()
  }
  pdf.closePDF()
  return bytes as Data
}
if CommandLine.arguments[1] == "sanitize" {
  let value = String(decoding: FileHandle.standardInput.readDataToEndOfFile(), as: UTF8.self)
  guard let clean = try? StatementPrivacy.clean(value) else { exit(1) }
  FileHandle.standardOutput.write(Data(clean.utf8))
  exit(0)
}
let input = CommandLine.arguments[1].hasPrefix("fixture") ? fixture() : FileHandle.standardInput.readDataToEndOfFile()
guard input.count <= 12_000_000, let document = PDFDocument(data:input), !document.isLocked,
      document.allowsCopying, (1...40).contains(document.pageCount) else { exit(1) }
let index = Int(CommandLine.arguments[2])!
if index == 0 { print(document.pageCount); exit(0) }
guard let page = document.page(at:index-1), let ref = page.pageRef else { exit(1) }
if CommandLine.arguments[1].hasSuffix("evidence") {
  guard let text = page.string, text.utf8.count < 250000 else { exit(1) }
  FileHandle.standardOutput.write(Data(text.utf8))
  exit(0)
}
let bounds = ref.getBoxRect(.cropBox)
guard bounds.width > 0, bounds.height > 0 else { exit(1) }
let scale = min(1600/bounds.height,1600/bounds.width,2)
let w = Int(bounds.width*scale), h = Int(bounds.height*scale)
guard let context = CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:0,
  space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue) else { exit(1) }
let canvas = CGRect(x:0,y:0,width:w,height:h)
context.setFillColor(gray:1,alpha:1)
context.fill(canvas)
context.concatenate(ref.getDrawingTransform(.cropBox, rect:canvas,rotate:0,preserveAspectRatio:true))
context.drawPDFPage(ref)
for note in page.annotations { context.fill(note.bounds) }
guard let image = context.makeImage(),
  let png = NSBitmapImageRep(cgImage:image).representation(using:.png,properties:[:]) else { exit(1) }
FileHandle.standardOutput.write(png)

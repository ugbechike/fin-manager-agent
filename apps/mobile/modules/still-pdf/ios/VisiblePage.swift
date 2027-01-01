import PDFKit
import Vision

// Rasterize locally, then rebuild from visible glyphs only. PDFKit's searchable layer can
// contain invisible text, clipped rows and content behind annotations. Never export it.
enum VisiblePage {
  static func read(_ page: PDFPage) throws -> String {
    guard let ref = page.pageRef, ref.rotationAngle == 0 else { throw CocoaError(.fileReadCorruptFile) }
    let crop = ref.getBoxRect(.cropBox)
    guard crop.width > 0, crop.height > 0, crop.width.isFinite, crop.height.isFinite else {
      throw CocoaError(.fileReadCorruptFile)
    }
    let scale = min(3.5, 3000 / max(crop.width,crop.height))
    let w = Int(crop.width * scale), h = Int(crop.height * scale)
    guard let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
      throw CocoaError(.fileReadCorruptFile)
    }
    let canvas = CGRect(x: 0, y: 0, width: w, height: h)
    context.setFillColor(gray: 1, alpha: 1)
    context.fill(canvas)
    context.concatenate(ref.getDrawingTransform(.cropBox, rect: canvas, rotate: 0, preserveAspectRatio: true))
    context.drawPDFPage(ref)
    // Cover any potentially obscured underlying text, even when the annotation itself isn't drawn.
    for note in page.annotations {
      context.fill(note.bounds.insetBy(dx: -1, dy: -1))
    }
    guard let image = context.makeImage() else { throw CocoaError(.fileReadCorruptFile) }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    let cells = (request.results ?? []).sorted { $0.boundingBox.midY > $1.boundingBox.midY }
    guard !cells.isEmpty, cells.count <= 4000 else { throw CocoaError(.fileReadCorruptFile) }
    var rows: [[VNRecognizedTextObservation]] = []
    for cell in cells {
      if let first = rows.last?.first,
         abs(cell.boundingBox.midY-first.boundingBox.midY) < first.boundingBox.height * 0.45 {
        rows[rows.count-1].append(cell)
      } else { rows.append([cell]) }
    }
    var columns: [CGFloat] = []
    return try rows.map { row in
      let sorted = row.sorted { $0.boundingBox.minX < $1.boundingBox.minX }
      let words = try sorted.map { cell in
        guard let result = cell.topCandidates(1).first else { throw CocoaError(.fileReadCorruptFile) }
        return result.string
      }
      let heading = words.joined(separator: " ").lowercased()
      if heading.contains("date") && (heading.contains("withdrawal") || heading.contains("debit")) &&
           (heading.contains("deposit") || heading.contains("credit")) && words.count >= 4 {
        columns = sorted.map { $0.boundingBox.midX }
      } else if !columns.isEmpty && words.contains(where: { $0.range(of: #"[0-9]\.[0-9]{2}"#, options: .regularExpression) != nil }) {
        var cells = Array(repeating: "", count: columns.count)
        for (word, cell) in zip(words, sorted) {
          let x = cell.boundingBox.midX
          let i = columns.indices.min { abs(columns[$0]-x) < abs(columns[$1]-x) } ?? 0
          cells[i] += (cells[i].isEmpty ? "" : " ") + word
        }
        return cells.joined(separator: " | ")
      }
      return words.joined(separator: " | ")
    }.joined(separator: "\n")
  }
}

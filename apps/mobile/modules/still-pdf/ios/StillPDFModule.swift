import ExpoModulesCore
import PDFKit

public class StillPDFModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StillPDF")
    AsyncFunction("extract") { (uri: String) throws -> String in
      guard let url = URL(string: uri), url.isFileURL else { throw ExtractionError.invalid }
      let path = url.resolvingSymlinksInPath().standardizedFileURL.path
      let root = URL(fileURLWithPath: NSHomeDirectory()).resolvingSymlinksInPath().path
      guard path.hasPrefix(root + "/tmp/") || path.hasPrefix(root + "/Documents/Inbox/"),
            let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
            size > 0, size <= 8_000_000, let document = PDFDocument(url: url),
            !document.isEncrypted, (1...40).contains(document.pageCount) else { throw ExtractionError.invalid }
      var text = ""
      for index in 0..<document.pageCount {
        guard let page = document.page(at: index)?.string,
              !page.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              text.utf8.count + page.utf8.count < 1_000_000 else { throw ExtractionError.invalid }
        text += page + "\n"
      }
      return text
    }
  }
}

private enum ExtractionError: Error { case invalid }

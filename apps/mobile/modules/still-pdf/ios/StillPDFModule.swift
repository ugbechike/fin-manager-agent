import ExpoModulesCore
import PDFKit
import UIKit

public class StillPDFModule: Module {
  private let picker = PrivatePicker()
  public func definition() -> ModuleDefinition {
    Name("StillPDF")
    AsyncFunction("chooseExport") { (promise: Promise) in
      guard let parent = self.appContext?.utilities?.currentViewController() else {
        return promise.reject("CANCELLED", "Selection closed")
      }
      self.picker.choose(parent, promise, transfer: true)
    }.runOnQueue(.main)
    AsyncFunction("unlockExport") { (promise: Promise) in
      guard let url = self.picker.source(0), url.pathExtension.lowercased() == "json" else {
        return promise.reject("INVALID", "Choose a Still export")
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
        guard let parent = self.appContext?.utilities?.currentViewController(),
              parent.view.window != nil, parent.presentedViewController == nil else {
          return promise.reject("CANCELLED", "Selection closed")
        }
        let alert = UIAlertController(title: "Unlock Still export",
          message: "Your password stays on this iPhone.", preferredStyle: .alert)
        alert.addTextField { field in
          field.isSecureTextEntry = true
          field.placeholder = "Export password"
          field.autocorrectionType = .no
          field.autocapitalizationType = .none
        }
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { [weak alert] _ in
          alert?.textFields?.first?.text = nil
          promise.resolve(nil as String?)
        })
        alert.addAction(UIAlertAction(title: "Unlock", style: .default) { [weak alert] _ in
          let password = alert?.textFields?.first?.text ?? ""
          alert?.textFields?.first?.text = nil
          DispatchQueue.global(qos: .userInitiated).async {
            do { promise.resolve(try StillExport.decrypt(PrivatePicker.open(url), password: password)) }
            catch { promise.reject("INVALID", "Check file and password") }
          }
        })
        parent.present(alert, animated: true)
      }
    }.runOnQueue(.main)
    AsyncFunction("choosePrivate") { (promise: Promise) in
      guard let parent = self.appContext?.utilities?.currentViewController() else {
        return promise.reject("CANCELLED", "Selection closed")
      }
      self.picker.choose(parent, promise)
    }.runOnQueue(.main)
    AsyncFunction("clearPrivate") { self.picker.clear() }.runOnQueue(.main)
    AsyncFunction("readPrivate") { (index: Int, promise: Promise) in
      guard let url = self.picker.source(index) else { return promise.reject("INVALID", "Select again") }
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          let data = try PrivatePicker.open(url)
          if url.pathExtension.lowercased() == "pdf", let document = PDFDocument(data: data) {
            self.read(document, promise, attempts: 0, redacting: true)
          } else if url.pathExtension.lowercased() == "csv", let value = String(data: data, encoding: .utf8) {
            promise.resolve([try StatementPrivacy.clean(value)])
          } else { promise.reject("INVALID", "Unsupported document") }
        } catch { promise.reject("INVALID", "Cannot read privately") }
      }
    }.runOnQueue(.main)
    AsyncFunction("extract") { (uri: String, promise: Promise) in
      guard let url = URL(string: uri), url.isFileURL else {
        return promise.reject("PDF_INVALID", "Invalid file")
      }
      let path = url.resolvingSymlinksInPath().standardizedFileURL.path
      let root = URL(fileURLWithPath: NSHomeDirectory()).resolvingSymlinksInPath().path
      guard path.hasPrefix(root + "/tmp/") || path.hasPrefix(root + "/Documents/Inbox/"),
            let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
            size > 0, size <= 8_000_000, let document = PDFDocument(url: url) else {
        return promise.reject("PDF_INVALID", "Invalid file")
      }
      self.read(document, promise, attempts: 0)
    }
  }

  private func read(_ document: PDFDocument, _ promise: Promise, attempts: Int, redacting: Bool = false) {
    if document.isLocked {
      guard attempts < 3 else { return promise.reject("PDF_PASSWORD", "Password not accepted") }
      // Let the Files picker or previous alert finish dismissing.
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
        guard let parent = self.appContext?.utilities?.currentViewController(),
              parent.view.window != nil, !parent.isBeingDismissed, parent.presentedViewController == nil else {
          return promise.reject("PDF_CANCELLED", "Cancelled")
        }
        let alert = UIAlertController(title: attempts == 0 ? "Unlock statement" : "Incorrect password",
          message: "Enter the PDF password. It stays on this iPhone and is never saved.", preferredStyle: .alert)
        alert.addTextField { field in
          field.placeholder = "PDF password"
          field.isSecureTextEntry = true
          field.autocorrectionType = .no
          field.autocapitalizationType = .none
        }
        alert.addAction(UIAlertAction(title: "Skip file", style: .cancel) { [weak alert] _ in
          alert?.textFields?.first?.text = nil
          promise.reject("PDF_CANCELLED", "Cancelled")
        })
        alert.addAction(UIAlertAction(title: "Unlock", style: .default) { [weak alert] _ in
          let password = alert?.textFields?.first?.text ?? ""
          alert?.textFields?.first?.text = nil
          DispatchQueue.global(qos: .userInitiated).async {
            _ = document.unlock(withPassword: password)
            self.read(document, promise, attempts: attempts + 1, redacting: redacting)
          }
        })
        parent.present(alert, animated: true)
      }
      return
    }
    guard document.allowsCopying else { return promise.reject("PDF_RESTRICTED", "Copying disabled") }
    guard (1...40).contains(document.pageCount) else { return promise.reject("PDF_LIMIT", "Page limit") }
    var pages: [String] = []
    var text = ""
    for index in 0..<document.pageCount {
      guard let page = document.page(at: index), let raw = page.string,
            !raw.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
        return promise.reject("PDF_IMAGE", "Missing text layer")
      }
      guard text.utf8.count + raw.utf8.count < 1_000_000 else {
        return promise.reject("PDF_LIMIT", "Text limit")
      }
      if redacting {
        guard let clean = try? autoreleasepool(invoking: { try StatementPrivacy.clean(VisiblePage.read(page)) })
        else { return promise.reject("INVALID", "Cannot redact") }
        pages.append(clean)
        text += clean + "\n"
      } else { text += Self.lines(page, raw) + "\n" }
    }
    guard text.utf8.count <= 1_000_000 else { return promise.reject("PDF_LIMIT", "Text limit") }
    if redacting { promise.resolve(pages) } else { promise.resolve(text) }
  }

  // Banks often draw each column separately. Reassemble text on the same baseline.
  private static func lines(_ page: PDFPage, _ raw: String) -> String {
    if let layout = StatementLayout.extract(page, raw) { return layout }
    guard page.rotation == 0, let selection = page.selection(for: page.bounds(for: .mediaBox)) else { return raw }
    let pieces = selection.selectionsByLine()
    guard pieces.count <= 4000 else { return raw }
    let cells = pieces.compactMap { piece -> (CGRect, String)? in
      guard let value = piece.string?.trimmingCharacters(in: .whitespacesAndNewlines), !value.isEmpty else { return nil }
      return (piece.bounds(for: page), value)
    }.sorted { $0.0.midY > $1.0.midY }
    var rows: [[(CGRect, String)]] = []
    for cell in cells {
      if let first = rows.last?.first, abs(first.0.midY - cell.0.midY) < min(3, first.0.height * 0.35) {
        rows[rows.count - 1].append(cell)
      } else { rows.append([cell]) }
    }
    let result = rows.map { $0.sorted { $0.0.minX < $1.0.minX }.map { $0.1 }.joined(separator: " ") }
      .joined(separator: "\n")
    // Reject incomplete selections (e.g. clipped table content).
    return result.filter({ !$0.isWhitespace }).count == raw.filter({ !$0.isWhitespace }).count ? result : raw
  }
}

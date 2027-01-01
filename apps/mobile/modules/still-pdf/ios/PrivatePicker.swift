import UIKit
import UniformTypeIdentifiers
import ExpoModulesCore
import PDFKit

// Open in place. Retain only security-scoped URLs until the batch has been read.
final class PrivatePicker: NSObject, UIDocumentPickerDelegate {
  private var sources: [URL] = []
  private var pending: Promise?

  func choose(_ parent: UIViewController, _ promise: Promise, transfer: Bool = false) {
    guard pending == nil else { return promise.reject("BUSY", "Already choosing") }
    sources.removeAll()
    pending = promise
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: transfer ? [.json] : [.pdf, .commaSeparatedText], asCopy: false)
    picker.delegate = self
    picker.allowsMultipleSelection = !transfer
    parent.present(picker, animated: true)
  }
  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    pending?.resolve([String]())
    pending = nil
  }
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    defer { pending = nil }
    guard urls.count <= 15 else { pending?.reject("LIMIT", "Select at most 15 files"); return }
    sources = urls
    pending?.resolve(urls.map { $0.pathExtension.lowercased() })
  }
  func clear() { sources.removeAll() }
  func source(_ index: Int) -> URL? { sources.indices.contains(index) ? sources[index] : nil }

  static func open(_ url: URL) throws -> Data {
    guard url.isFileURL, url.startAccessingSecurityScopedResource() else { throw CocoaError(.fileReadNoPermission) }
    defer { url.stopAccessingSecurityScopedResource() }
    let limit = url.pathExtension.lowercased() == "pdf" ? 8_000_000 : url.pathExtension.lowercased() == "json" ? 4_000_000 : 1_000_000
    var output: Data?
    var error: NSError?
    NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &error) { source in
      guard let handle = try? FileHandle(forReadingFrom: source) else { return }
      defer { try? handle.close() }
      output = try? handle.read(upToCount: limit + 1)
    }
    guard error == nil, let data = output, !data.isEmpty, data.count <= limit else {
      throw CocoaError(.fileReadCorruptFile)
    }
    return data
  }
}

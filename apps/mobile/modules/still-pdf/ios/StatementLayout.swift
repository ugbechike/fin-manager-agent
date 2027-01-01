import PDFKit

// Preserve column meaning before PDFKit's text layer loses empty cells.
enum StatementLayout {
  private struct Word {
    let box: CGRect
    let text: String
    var key: String { text.uppercased().filter { $0.isLetter } }
  }
  private typealias Row = [Word]
  private static func text(_ row: Row) -> String {
    row.map { $0.text }.joined(separator: " ")
  }

  static func extract(_ page: PDFPage, _ raw: String) -> String? {
    let upper = raw.uppercased()
    let account = upper.contains("WITHDRAWALS") && upper.contains("DEPOSITS")
    let card = upper.contains("POSTING") && upper.contains("ACTIVITY") && upper.contains("AMOUNT")
    guard (account || card), page.rotation == 0, raw.utf8.count <= 100_000 else { return nil }
    let source = raw as NSString
    let matches = try? NSRegularExpression(pattern: "\\S+").matches(in: raw, range: NSRange(location: 0, length: source.length))
    guard let matches, matches.count <= 5000 else { return nil }
    var words: Row = []
    for match in matches {
      guard let selection = page.selection(for: match.range) else { return nil }
      let box = selection.bounds(for: page)
      guard !box.isEmpty, !box.isInfinite else { return nil }
      words.append(Word(box: box, text: source.substring(with: match.range)))
    }
    var rows: [Row] = []
    for word in words.sorted(by: { $0.box.midY > $1.box.midY }) {
      if let first = rows.last?.first, abs(first.box.midY - word.box.midY) < min(3, first.box.height * 0.35) {
        rows[rows.count - 1].append(word)
      } else { rows.append([word]) }
    }
    let sorted = rows.map { $0.sorted { $0.box.minX < $1.box.minX } }
    if account { return deposits(sorted) }
    return credit(sorted, width: page.bounds(for: .mediaBox).width)
  }

  private static func deposits(_ rows: [Row]) -> String? {
    var axes: (CGFloat, CGFloat, CGFloat)?
    var output: [String] = []
    for row in rows {
      let keys = row.map { $0.key }
      if keys == ["DESCRIPTION","WITHDRAWALS","DEPOSITS","DATE","BALANCE"] {
        axes = (row[1].box.midX, row[2].box.midX, row[3].box.midX)
        output.append(text(row))
        continue
      }
      guard let (debit, credit, date) = axes, credit > debit, date > credit else {
        output.append(text(row))
        continue
      }
      let gap = credit - debit
      let dateStart = date - (date - credit) * 0.38
      let amounts = row.indices.filter { i in
        let x = row[i].box.midX
        return x > debit - gap * 0.52 && x < dateStart &&
          row[i].text.range(of: #"^\$?[\d,]+\.\d{2}$"#, options: .regularExpression) != nil
      }
      guard amounts.count == 1, let i = amounts.first, i > 0, i + 1 < row.count,
            row[i+1].box.midX >= dateStart,
            row[i+1].text.range(of: #"^[a-zA-Z]{3}\d{0,2}$"#, options: .regularExpression) != nil else {
        output.append(text(row))
        continue
      }
      let center = row[i].box.midX
      let boundary = (debit + credit) / 2
      guard abs(center - boundary) > gap * 0.035 else {
        output.append(text(row))
        continue
      }
      let sign = center < boundary ? "-" : "+"
      // Price fragments in the description are not statement amounts.
      let description = text(Array(row[..<i])).replacingOccurrences(
        of: #"[\d,]+\.\d{2}"#, with: " ", options: .regularExpression)
      output.append(description + " " + sign + row[i].text + " " + text(Array(row[(i+1)...])))
    }
    return axes == nil ? nil : output.joined(separator: "\n")
  }

  private static func credit(_ rows: [Row], width: CGFloat) -> String? {
    guard let heading = rows.first(where: { row in
      let keys = row.map { $0.key }
      return keys.contains("ACTIVITY") && keys.contains("DESCRIPTION") && keys.contains("AMOUNT")
    }), let amount = heading.first(where: { $0.key == "AMOUNT" }) else { return nil }
    // Full-width card tables need no sidebar split.
    guard amount.box.maxX < width * 0.8 else { return nil }
    let split = amount.box.maxX + amount.box.height * 0.7
    var main: [String] = []
    var summary: [String] = []
    var calculating = false
    var finished = false
    for row in rows {
      let left = text(row.filter { $0.box.midX < split })
      let right = text(row.filter { $0.box.midX >= split })
      let label = right.uppercased()
      if label.contains("CALCULATING YOUR BALANCE") { calculating = true }
      if label.hasPrefix("MINIMUM PAYMENT ") || (calculating &&
          (label.hasPrefix("PREVIOUS BALANCE ") || label.hasPrefix("NEW BALANCE ") || label.hasPrefix("INTEREST "))) {
        if label.range(of: #"\d\.\d{2}( CR)?$"#, options: .regularExpression) != nil {
          summary.append(label.replacingOccurrences(of: "^INTEREST ", with: "Interest charges ", options: .regularExpression))
        }
        if label.hasPrefix("NEW BALANCE ") { calculating = false }
      }
      let key = left.uppercased()
      if key == "CONTINUED" || key.hasPrefix("NEW BALANCE MINIMUM PAYMENT") { finished = true }
      if !finished && !left.isEmpty { main.append(left) }
    }
    return (summary + main).joined(separator: "\n")
  }
}

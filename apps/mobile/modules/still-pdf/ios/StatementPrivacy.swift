import Foundation
import NaturalLanguage

// Only return visible plain text to the new document path. No PDF object is exported.
enum StatementPrivacy {
  static func clean(_ value: String) throws -> String {
    let detector = try NSDataDetector(types: NSTextCheckingResult.CheckingType.address.rawValue |
      NSTextCheckingResult.CheckingType.phoneNumber.rawValue)
    let tagger = NLTagger(tagSchemes: [.nameType])
    return value.components(separatedBy: .newlines).map { line in
      let input = line as NSString
      let span = NSRange(location: 0, length: input.length)
      var privateRanges = IndexSet()
      detector.enumerateMatches(in: line, range: span) { match, _, _ in
        if let range = match?.range { privateRanges.insert(integersIn: range.location..<NSMaxRange(range)) }
      }
      tagger.string = line
      tagger.enumerateTags(in: line.startIndex..<line.endIndex, unit: .word, scheme: .nameType,
        options: [.omitWhitespace, .omitPunctuation, .joinNames]) { tag, range in
        if tag == .personalName {
          let found = NSRange(range, in: line)
          privateRanges.insert(integersIn: found.location..<NSMaxRange(found))
        }
        return true
      }
      let result = NSMutableString(string: line)
      for range in privateRanges.rangeView.reversed() {
        result.replaceCharacters(in: NSRange(range), with: "[removed]")
      }
      return result as String
    }.joined(separator: "\n")
  }
}

import Foundation
import CryptoKit
import CommonCrypto

enum StillExport {
  static func decrypt(_ file: Data, password: String) throws -> String {
    let invalid = CocoaError(.fileReadCorruptFile)
    guard file.count <= 4_000_000,
          let fields = try JSONSerialization.jsonObject(with: file) as? [String: Any],
          fields.count == 5, let version = fields["version"] as? NSNumber,
          CFGetTypeID(version) != CFBooleanGetTypeID(), version == 1 else { throw invalid }
    func bytes(_ name: String, _ count: Int? = nil) throws -> Data {
      guard let value = fields[name] as? String, let data = Data(base64Encoded: value),
            !data.isEmpty, count == nil || count == data.count else { throw invalid }
      return data
    }
    let salt = try bytes("salt", 16)
    let box = try AES.GCM.SealedBox(nonce: AES.GCM.Nonce(data: bytes("nonce", 12)),
                                    ciphertext: bytes("ciphertext"), tag: bytes("tag", 16))
    let secret = password.precomposedStringWithCanonicalMapping
    guard (16...256).contains(secret.utf16.count) else { throw invalid }
    var key = [UInt8](repeating: 0, count: 32)
    defer { key.withUnsafeMutableBytes { _ = memset_s($0.baseAddress!, 32, 0, 32) } }
    let status = salt.withUnsafeBytes { raw in
      CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), secret, secret.utf8.count,
        raw.bindMemory(to: UInt8.self).baseAddress, salt.count,
        CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), 600_000, &key, 32)
    }
    guard status == kCCSuccess else { throw invalid }
    let data = try AES.GCM.open(box, using: SymmetricKey(data: key), authenticating: Data("still.export.v1".utf8))
    guard data.count <= 2_800_000, let text = String(data: data, encoding: .utf8) else { throw invalid }
    return text
  }
}

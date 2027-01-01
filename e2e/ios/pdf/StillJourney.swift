import XCTest
final class Review:XCTestCase {
 let app=XCUIApplication(bundleIdentifier:"com.ugbechike.finmanager")
 func tap(_ label:String){
  let b=app.buttons[label].firstMatch
  XCTAssertTrue(b.waitForExistence(timeout:15), label)
  b.tap()
 }
 func verify(_ label:String){
  XCTAssertTrue(app.staticTexts[label].firstMatch.waitForExistence(timeout:15),label)
 }
 func unlock(_ value:String){
  let field=app.secureTextFields.firstMatch
  XCTAssertTrue(field.waitForExistence(timeout:6))
  field.tap()
  field.typeText(value)
  tap("Unlock")
 }
 func testPDF(){
  continueAfterFailure=false
  app.activate()
  verify("Ready")
  tap("open")
  verify("open passed")
  tap("protected")
  verify("Unlock statement")
  unlock("wrong")
  verify("Incorrect password")
  unlock("synthetic")
  verify("protected passed")
  tap("cancel")
  verify("Unlock statement")
  tap("Skip file")
  verify("cancel PDF_CANCELLED")
 }
}

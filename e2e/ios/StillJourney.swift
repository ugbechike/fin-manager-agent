import XCTest
final class Review:XCTestCase {
 let app=XCUIApplication(bundleIdentifier:"com.ugbechike.finmanager")
 func click(_ name:String) {
  let b=app.buttons[name].firstMatch
  XCTAssertTrue(b.waitForExistence(timeout:6),name)
  if !b.isHittable {app.swipeUp()}
  b.tap()
 }
 func enter(_ name:String,_ value:String) {
  let t=app.textFields[name].firstMatch
  XCTAssertTrue(t.waitForExistence(timeout:4),name)
  t.tap()
  t.typeText(value)
 }
 func snap(_ name:String){
  let a=XCTAttachment(screenshot:app.screenshot())
  a.name=name
  a.lifetime = .keepAlways
  add(a)
 }
 func testJourney() throws {
  guard ProcessInfo.processInfo.environment["STILL_SYNTHETIC_UI"] == "1" else {
    throw XCTSkip("Use a clean simulator with the local synthetic API only")
  }
  continueAfterFailure=false
  app.activate()
  sleep(2)

  XCTAssertTrue(app.textFields["Email"].waitForExistence(timeout:30))
  if app.textFields["Email"].exists {
    enter("Email","qa@example.invalid")
    app.secureTextFields.firstMatch.tap()
    app.secureTextFields.firstMatch.typeText("synthetic")
    click("Sign in")
    sleep(2)

  }
  let board=XCUIApplication(bundleIdentifier:"com.apple.springboard")
  if board.buttons["Not Now"].waitForExistence(timeout:2){ board.buttons["Not Now"].tap() }
  if app.buttons["Not Now"].exists { app.buttons["Not Now"].tap() }
  sleep(1)
  snap("Welcome")
  XCTAssertTrue(app.buttons["Start without statements"].waitForExistence(timeout:5))
  app.switches.firstMatch.tap()
  click("Start without statements")
  sleep(2)
  let composer=app.textViews.firstMatch
  XCTAssertTrue(composer.waitForExistence(timeout:5))
  composer.tap()
  composer.typeText("I want to save $5000 for an emergency fund by 2028-05-01, $250 per month")
  click("Send message")
  sleep(2)
  snap("Conversation")
  click("Review your goal")
  sleep(1)
  snap("Goal")
  click("Confirm goal")
  click("Confirm available cash")
  enter("Current balance","4500")
  click("Confirm account")
  click("Log activity · Chequing 1")
  let amount=app.textFields["Signed amount"].firstMatch
  if !amount.isHittable {app.swipeDown()}
  enter("Signed amount","-10")
  app.swipeUp()
  click("Save")
  click("Review starting dates")
  click("Confirm complete history")
  click("Review pay schedule")
  if !app.textFields["Take-home amount per payday"].isHittable {app.swipeDown()}
  enter("Take-home amount per payday","2000")
  app.swipeUp()
  enter("Minimum cash buffer","400")
  click("Confirm pay schedule")
  click("No more bills to add")
  click("Confirm balances and propose")
  snap("Review")
  click("Approve this plan")
  sleep(2)
  click("View my dashboard")
  sleep(1)
  snap("Home")
  XCTAssertTrue(app.staticTexts["Spending budget left"].exists)
  click("Settings, tab, 5 of 5")
  app.switches.firstMatch.tap()
  click("Manager, tab, 3 of 5")
  XCTAssertTrue(app.staticTexts["Private guided mode"].waitForExistence(timeout:5))
 }
}

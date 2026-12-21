import Flutter
import UIKit
import XCTest

class RunnerTests: XCTestCase {

  func testPlaybackConfiguration() throws {
    let modes = try XCTUnwrap(Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String])
    XCTAssertTrue(modes.contains("audio"))
    XCTAssertNil(Bundle.main.object(forInfoDictionaryKey: "NSMicrophoneUsageDescription"))
  }

}

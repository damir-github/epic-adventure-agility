import Foundation
import Testing
@testable import EpicAdventureAgility

struct AppConfigTests {
    @Test func readsBaseURLAndVersionFromInfoPlist() {
        let config = AppConfig.fromBundle(
            ["EAAApiBaseURL": "https://staging.example", "CFBundleShortVersionString": "1.2.3"],
            environment: [:]
        )
        #expect(config == AppConfig(apiBaseURL: URL(string: "https://staging.example")!, appVersion: "1.2.3"))
    }

    @Test func environmentOverridesInfoPlist() {
        let config = AppConfig.fromBundle(
            ["EAAApiBaseURL": "https://staging.example"],
            environment: ["EAA_API_BASE_URL": "http://localhost:3000"]
        )
        #expect(config.apiBaseURL == URL(string: "http://localhost:3000")!)
    }

    @Test func invalidOrMissingURLFallsBackToLocal() {
        #expect(AppConfig.fromBundle(["EAAApiBaseURL": "not a url"], environment: [:]).apiBaseURL == AppConfig.fallbackBaseURL)
        #expect(AppConfig.fromBundle([:], environment: [:]).apiBaseURL == AppConfig.fallbackBaseURL)
        #expect(AppConfig.parseBaseURL("ftp://example.com") == nil)
    }
}

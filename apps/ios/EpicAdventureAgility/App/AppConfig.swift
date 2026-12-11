import Foundation

/// Build settings read from Info.plist. The API base URL comes from `EAA_API_BASE_URL`
/// (per build configuration in project.yml) and can be overridden at run time with the
/// `EAA_API_BASE_URL` environment variable, e.g. in the Xcode scheme, to point at staging.
struct AppConfig: Equatable {
    let apiBaseURL: URL
    let appVersion: String

    static let fallbackBaseURL = URL(string: "http://localhost:3000")!

    static func fromBundle(
        _ info: [String: Any] = Bundle.main.infoDictionary ?? [:],
        environment: [String: String] = ProcessInfo.processInfo.environment
    ) -> AppConfig {
        let raw = environment["EAA_API_BASE_URL"] ?? info["EAAApiBaseURL"] as? String
        let url = raw.flatMap(parseBaseURL) ?? fallbackBaseURL
        let version = info["CFBundleShortVersionString"] as? String ?? "0.0.0"
        return AppConfig(apiBaseURL: url, appVersion: version)
    }

    /// An absolute http(s) URL, or nil.
    static func parseBaseURL(_ raw: String) -> URL? {
        guard let url = URL(string: raw.trimmingCharacters(in: .whitespaces)),
              let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https",
              url.host() != nil
        else { return nil }
        return url
    }
}

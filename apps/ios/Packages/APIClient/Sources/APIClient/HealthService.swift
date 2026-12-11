import Foundation

/// The parts of `HealthReport` the app shows, free of generated type names.
public struct HealthSummary: Equatable, Sendable {
    public var statusOk: Bool
    public var databaseUp: Bool
    public var redisUp: Bool

    public init(statusOk: Bool, databaseUp: Bool, redisUp: Bool) {
        self.statusOk = statusOk
        self.databaseUp = databaseUp
        self.redisUp = redisUp
    }
}

/// What `GET /v1/health` said, or that the API could not be reached.
public enum HealthResult: Equatable, Sendable {
    case report(HealthSummary)
    case unreachable(String)
}

/// Calls the health endpoint through the generated client. A 503 still carries a report.
public struct HealthService: Sendable {
    private let client: Client
    private let appVersion: String

    public init(baseURL: URL, appVersion: String) {
        self.client = makeAPIClient(baseURL: baseURL)
        self.appVersion = appVersion
    }

    public func check() async -> HealthResult {
        do {
            switch try await client.getHealth(headers: .init(xAppVersion: appVersion)) {
            case .ok(let response):
                return .report(HealthSummary(try response.body.json))
            case .serviceUnavailable(let response):
                return .report(HealthSummary(try response.body.json))
            case .badRequest:
                return .unreachable("HTTP 400")
            case .upgradeRequired:
                return .unreachable("HTTP 426")
            case .internalServerError:
                return .unreachable("HTTP 500")
            case .undocumented(let statusCode, _):
                return .unreachable("HTTP \(statusCode)")
            }
        } catch {
            return .unreachable(describe(error))
        }
    }
}

extension HealthSummary {
    init(_ report: Components.Schemas.HealthReport) {
        self.init(
            statusOk: report.status == .ok,
            databaseUp: report.checks.database.value1 == .up,
            redisUp: report.checks.redis.value1 == .up
        )
    }
}

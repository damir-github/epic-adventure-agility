import APIClient
import Testing
@testable import EpicAdventureAgility

struct HealthUiStateTests {
    @Test func allUpIsOk() {
        let state = HealthUiState(.report(HealthSummary(statusOk: true, databaseUp: true, redisUp: true)))
        #expect(state == .ok)
    }

    @Test func downChecksAreListedInOrder() {
        let state = HealthUiState(.report(HealthSummary(statusOk: false, databaseUp: false, redisUp: false)))
        #expect(state == .degraded([.database, .redis]))
    }

    @Test func errorStatusWithoutDownChecksIsDegraded() {
        let state = HealthUiState(.report(HealthSummary(statusOk: false, databaseUp: true, redisUp: true)))
        #expect(state == .degraded([]))
    }

    @Test func unreachableKeepsTheReason() {
        #expect(HealthUiState(.unreachable("HTTP 426")) == .unreachable("HTTP 426"))
    }
}

import APIClient
import Foundation
import Observation

@MainActor
@Observable
final class HomeViewModel {
    private(set) var health: HealthUiState = .checking

    /// The configured API base URL, shown so testers know which server they talk to.
    let apiBaseURL: URL

    private let service: HealthService

    init(service: HealthService, apiBaseURL: URL) {
        self.service = service
        self.apiBaseURL = apiBaseURL
    }

    func refresh() async {
        health = .checking
        health = HealthUiState(await service.check())
    }
}

import APIClient
import Foundation

/// What the screens need, created once at start-up and handed down the view tree.
struct AppDependencies {
    let config: AppConfig
    let database: AppDatabase
    let health: HealthService

    static func live() -> AppDependencies {
        let config = AppConfig.fromBundle()
        let database: AppDatabase
        do {
            database = try AppDatabase.openShared()
        } catch {
            fatalError("Cannot open the local database: \(error)")
        }
        return AppDependencies(
            config: config,
            database: database,
            health: HealthService(baseURL: config.apiBaseURL, appVersion: config.appVersion)
        )
    }
}

import SwiftUI

@main
struct EpicAdventureAgilityApp: App {
    private let dependencies = AppDependencies.live()

    var body: some Scene {
        WindowGroup {
            AppShell(dependencies: dependencies)
        }
    }
}

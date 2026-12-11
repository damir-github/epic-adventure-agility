import APIClient

/// What the server status card shows. `degraded` names the checks that failed, in a fixed order.
enum HealthUiState: Equatable {
    case checking
    case ok
    case degraded([Check])
    case unreachable(String)

    enum Check: Equatable { case database, redis }

    init(_ result: HealthResult) {
        switch result {
        case .unreachable(let reason):
            self = .unreachable(reason)
        case .report(let summary):
            var down: [Check] = []
            if !summary.databaseUp { down.append(.database) }
            if !summary.redisUp { down.append(.redis) }
            self = summary.statusOk && down.isEmpty ? .ok : .degraded(down)
        }
    }
}

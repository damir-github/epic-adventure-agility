import SwiftUI

/// Home tab. Today, dog switcher and greeting come in M5-03 / M8-02; for now the server status.
struct HomeView: View {
    @State private var model: HomeViewModel

    init(dependencies: AppDependencies) {
        _model = State(initialValue: HomeViewModel(
            service: dependencies.health,
            apiBaseURL: dependencies.config.apiBaseURL
        ))
    }

    var body: some View {
        HomeContent(health: model.health, apiBaseURL: model.apiBaseURL.absoluteString) {
            Task { await model.refresh() }
        }
        .task { await model.refresh() }
    }
}

private struct HomeContent: View {
    let health: HealthUiState
    let apiBaseURL: String
    let onRetry: () -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                LargeTitle("Home")
                VStack(spacing: EaaSpacing.cardGap) {
                    HealthCard(state: health, apiBaseURL: apiBaseURL, onRetry: onRetry)
                    MessageBox(text: Text("This screen is built in task \("M5-03")."))
                }
                .padding(.horizontal, EaaSpacing.screenPadding)
            }
        }
    }
}

private struct HealthCard: View {
    let state: HealthUiState
    let apiBaseURL: String
    let onRetry: () -> Void

    var body: some View {
        EaaCard {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 0) {
                    Text("Server").font(EaaType.bodyStrong).foregroundStyle(EaaColors.ink)
                    Text(verbatim: apiBaseURL).font(EaaType.secondary).foregroundStyle(EaaColors.muted)
                }
                Spacer(minLength: 8)
                HealthChip(state: state)
            }
            if let detail {
                detail.font(EaaType.secondary).foregroundStyle(EaaColors.muted).padding(.top, 8)
            }
            if state != .checking && state != .ok {
                Button("Check again", action: onRetry)
                    .font(EaaType.bodyStrong)
                    .foregroundStyle(EaaColors.accent)
                    .padding(.top, 8)
            }
        }
    }

    private var detail: Text? {
        switch state {
        case .degraded(let down):
            let names = down.map { check in
                switch check {
                case .database: String(localized: "database")
                case .redis: String(localized: "Redis")
                }
            }
            return Text("Down: \(names.joined(separator: ", "))")
        case .unreachable(let reason):
            return Text(verbatim: reason)
        case .checking, .ok:
            return nil
        }
    }
}

private struct HealthChip: View {
    let state: HealthUiState

    var body: some View {
        let (text, background, foreground): (LocalizedStringKey, Color, Color) = switch state {
        case .checking: ("Checking…", EaaColors.line, EaaColors.muted)
        case .ok: ("All systems up", EaaColors.accent2, EaaColors.accent)
        case .degraded: ("Degraded", EaaColors.warnBackground, EaaColors.warn)
        case .unreachable: ("Not reachable", EaaColors.dangerBackground, EaaColors.danger)
        }
        StatusChip(text: Text(text), background: background, foreground: foreground)
            .accessibilityIdentifier("health-status")
    }
}

#Preview {
    HomeContent(health: .degraded([.redis]), apiBaseURL: "http://localhost:3000", onRetry: {})
        .background(EaaColors.background)
}

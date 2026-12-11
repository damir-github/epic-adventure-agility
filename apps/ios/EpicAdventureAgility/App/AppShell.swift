import SwiftUI

/// The five tabs of the mockups' tab bar, in order.
enum Tab: CaseIterable, Identifiable {
    case home, courses, workouts, plan, more

    var id: Self { self }

    var label: LocalizedStringKey {
        switch self {
        case .home: "Home"
        case .courses: "Courses"
        case .workouts: "Workouts"
        case .plan: "Plan"
        case .more: "More"
        }
    }

    var icon: EaaIcon {
        switch self {
        case .home: .home
        case .courses: .book
        case .workouts: .list
        case .plan: .calendar
        case .more: .more
        }
    }
}

struct AppShell: View {
    let dependencies: AppDependencies
    @State private var selected: Tab = .home

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                switch selected {
                case .home: HomeView(dependencies: dependencies)
                case .courses: CoursesView()
                case .workouts: WorkoutsView()
                case .plan: PlanView()
                case .more: MoreView()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            TabBar(selected: $selected)
        }
        .background(EaaColors.background)
    }
}

/// `.tabbar`: white, hairline on top, accent for the selected tab.
private struct TabBar: View {
    @Binding var selected: Tab

    var body: some View {
        HStack(spacing: 0) {
            ForEach(Tab.allCases) { tab in
                let on = tab == selected
                Button {
                    selected = tab
                } label: {
                    VStack(spacing: 3) {
                        LineIcon(icon: tab.icon)
                        Text(tab.label).font(on ? EaaType.tabSelected : EaaType.tab)
                    }
                    .foregroundStyle(on ? EaaColors.accent : EaaColors.tabInactive)
                    .frame(maxWidth: .infinity)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? [.isSelected] : [])
            }
        }
        .padding(.horizontal, 4)
        .padding(.vertical, 8)
        .background(EaaColors.card.ignoresSafeArea(edges: .bottom))
        .overlay(alignment: .top) { EaaColors.line.frame(height: 1) }
    }
}

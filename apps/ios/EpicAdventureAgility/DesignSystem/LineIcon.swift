import SwiftUI

/// Line icons of the mockups (24 × 24 viewBox, stroke 2, round caps and joins), drawn as paths.
enum EaaIcon: CaseIterable {
    case home, book, list, calendar, more, info, warn

    /// The icon's path in the 24 × 24 coordinate space of the SVG sources.
    var path: Path {
        var p = Path()
        switch self {
        case .home:
            p.move(to: .init(x: 3, y: 11)); p.addLine(to: .init(x: 12, y: 3)); p.addLine(to: .init(x: 21, y: 11))
            p.move(to: .init(x: 5, y: 10)); p.addLines([.init(x: 5, y: 20), .init(x: 19, y: 20), .init(x: 19, y: 10)])
        case .book:
            p.move(to: .init(x: 4, y: 4)); p.addLine(to: .init(x: 15, y: 4))
            p.addRelativeArc(center: .init(x: 15, y: 8), radius: 4, startAngle: .degrees(-90), delta: .degrees(90))
            p.addLine(to: .init(x: 19, y: 20)); p.addLine(to: .init(x: 8, y: 20))
            p.addRelativeArc(center: .init(x: 8, y: 16), radius: 4, startAngle: .degrees(90), delta: .degrees(90))
            p.closeSubpath()
            p.move(to: .init(x: 4, y: 16))
            p.addRelativeArc(center: .init(x: 8, y: 16), radius: 4, startAngle: .degrees(180), delta: .degrees(90))
            p.addLine(to: .init(x: 19, y: 12))
        case .list:
            for y in [6.0, 12, 18] {
                p.move(to: .init(x: 9, y: y)); p.addLine(to: .init(x: 21, y: y))
                p.move(to: .init(x: 4, y: y)); p.addLine(to: .init(x: 4.01, y: y))
            }
        case .calendar:
            p.addRoundedRect(in: CGRect(x: 3, y: 5, width: 18, height: 16), cornerSize: .init(width: 2, height: 2))
            p.move(to: .init(x: 3, y: 10)); p.addLine(to: .init(x: 21, y: 10))
            p.move(to: .init(x: 8, y: 3)); p.addLine(to: .init(x: 8, y: 7))
            p.move(to: .init(x: 16, y: 3)); p.addLine(to: .init(x: 16, y: 7))
        case .more:
            for x in [5.0, 12, 19] {
                p.addEllipse(in: CGRect(x: x - 1.6, y: 12 - 1.6, width: 3.2, height: 3.2))
            }
        case .info:
            p.addEllipse(in: CGRect(x: 3, y: 3, width: 18, height: 18))
            p.move(to: .init(x: 12, y: 11)); p.addLine(to: .init(x: 12, y: 16))
            p.move(to: .init(x: 12, y: 8)); p.addLine(to: .init(x: 12.01, y: 8))
        case .warn:
            p.move(to: .init(x: 12, y: 3)); p.addLines([.init(x: 22, y: 21), .init(x: 2, y: 21)]); p.closeSubpath()
            p.move(to: .init(x: 12, y: 10)); p.addLine(to: .init(x: 12, y: 14))
            p.move(to: .init(x: 12, y: 17.5)); p.addLine(to: .init(x: 12.01, y: 17.5))
        }
        return p
    }
}

/// A line icon tinted like its text; 22 pt by default (`.ic`).
struct LineIcon: View {
    let icon: EaaIcon
    var size: CGFloat = EaaSpacing.icon

    var body: some View {
        let scale = size / 24
        icon.path
            .applying(CGAffineTransform(scaleX: scale, y: scale))
            .stroke(style: StrokeStyle(lineWidth: 2 * scale, lineCap: .round, lineJoin: .round))
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

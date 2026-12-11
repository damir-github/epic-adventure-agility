import SwiftUI

/// `.large`: the big screen title of tab screens.
struct LargeTitle: View {
    let text: LocalizedStringKey

    init(_ text: LocalizedStringKey) { self.text = text }

    var body: some View {
        Text(text)
            .font(EaaType.largeTitle)
            .foregroundStyle(EaaColors.ink)
            .padding(.horizontal, EaaSpacing.largeTitlePadding)
            .padding(.top, 2)
            .padding(.bottom, 10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityAddTraits(.isHeader)
    }
}

/// `.card`: white, rounded, faint shadow.
struct EaaCard<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 0) { content }
            .padding(EaaSpacing.cardPadding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(EaaColors.card, in: RoundedRectangle(cornerRadius: EaaSpacing.cardRadius))
            .shadow(color: .black.opacity(0.05), radius: 1, y: 1)
    }
}

enum BoxTone { case info, warn, danger }

/// `.infobox` / `.warnbox`: icon and text on a tinted background.
struct MessageBox: View {
    let text: Text
    var tone: BoxTone = .info

    var body: some View {
        let (background, foreground, icon): (Color, Color, EaaIcon) = switch tone {
        case .info: (EaaColors.accent2, EaaColors.infoText, .info)
        case .warn: (EaaColors.warnBackground, EaaColors.warn, .warn)
        case .danger: (EaaColors.dangerBackground, EaaColors.danger, .warn)
        }
        HStack(alignment: .top, spacing: 10) {
            LineIcon(icon: icon)
            text.font(EaaType.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .foregroundStyle(foreground)
        .padding(12)
        .background(background, in: RoundedRectangle(cornerRadius: EaaSpacing.infoBoxRadius))
    }
}

/// `.chip` with a tone.
struct StatusChip: View {
    let text: Text
    let background: Color
    let foreground: Color

    var body: some View {
        text.font(EaaType.chip)
            .foregroundStyle(foreground)
            .padding(.horizontal, 9)
            .padding(.vertical, 3)
            .background(background, in: Capsule())
    }
}

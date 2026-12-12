import SwiftUI

// Design tokens, the one place they are defined. Values are the CSS variables and sizes of
// docs/mockups/mobile-app.html (placeholder branding, FS Q5); keep them in step with the mockups
// and with the Android app's Tokens.kt.

enum EaaColors {
    static let accent = Color(hex: 0x1F7A5A) // --accent
    static let accent2 = Color(hex: 0xE4F2EC) // --accent-2
    static let ink = Color(hex: 0x17201C) // --ink
    static let muted = Color(hex: 0x68736E) // --muted
    static let line = Color(hex: 0xE6E9E7) // --line
    static let background = Color(hex: 0xF4F6F5) // --bg
    static let card = Color(hex: 0xFFFFFF) // --card
    static let warn = Color(hex: 0x8A5300) // --warn
    static let warnBackground = Color(hex: 0xFFF3DC) // --warn-bg
    static let danger = Color(hex: 0xC62828) // --danger
    static let dangerBackground = Color(hex: 0xFDECEC) // --danger-bg
    static let basic = Color(hex: 0x1D5FA8) // --basic
    static let basicBackground = Color(hex: 0xE5EFFB) // --basic-bg
    static let advanced = Color(hex: 0x7A3DA6) // --adv
    static let advancedBackground = Color(hex: 0xF2E7FA) // --adv-bg
    static let star = Color(hex: 0xF2A900) // --star
    static let tabInactive = Color(hex: 0x8A938F) // .tab
    static let infoText = Color(hex: 0x174F3B) // .infobox
}

/// Type scale of the mockups (CSS px = pt).
enum EaaType {
    static let largeTitle = Font.system(size: 30, weight: .bold) // .large
    static let greeting = Font.system(size: 28, weight: .bold)
    static let title = Font.system(size: 17, weight: .semibold) // .top h1
    static let body = Font.system(size: 15) // .scr
    static let bodyStrong = Font.system(size: 15, weight: .semibold) // .t
    static let secondary = Font.system(size: 13) // .s
    static let label = Font.system(size: 12, weight: .semibold) // .label
    static let labelTracking: CGFloat = 0.72
    static let chip = Font.system(size: 12, weight: .semibold) // .chip
    static let tab = Font.system(size: 10.5) // .tab
    static let tabSelected = Font.system(size: 10.5, weight: .semibold)
    static let button = Font.system(size: 16, weight: .semibold) // .btn
}

/// Spacing, corner radii and sizes of the mockups (CSS px = pt).
enum EaaSpacing {
    static let screenPadding: CGFloat = 16 // .body
    static let largeTitlePadding: CGFloat = 20 // .large
    static let cardPadding: CGFloat = 14 // .card
    static let cardGap: CGFloat = 12
    static let cardRadius: CGFloat = 16 // .card
    static let listRadius: CGFloat = 14 // .list
    static let buttonHeight: CGFloat = 52 // .btn
    static let buttonRadius: CGFloat = 14
    static let infoBoxRadius: CGFloat = 12 // .infobox
    static let icon: CGFloat = 22 // .ic
    static let iconSmall: CGFloat = 16
}

extension Color {
    /// An sRGB colour from `0xRRGGBB`, as written in the mockups' CSS.
    init(hex: UInt32) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }
}

package com.epicadventure.agility.core.designsystem

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Design tokens, the one place they are defined. Values are the CSS variables and sizes of
 * docs/mockups/mobile-app.html (placeholder branding, FS Q5); keep both in step.
 */
@Immutable
object EaaColors {
    val Accent = Color(0xFF1F7A5A) // --accent
    val Accent2 = Color(0xFFE4F2EC) // --accent-2
    val Ink = Color(0xFF17201C) // --ink
    val Muted = Color(0xFF68736E) // --muted
    val Line = Color(0xFFE6E9E7) // --line
    val Background = Color(0xFFF4F6F5) // --bg
    val Card = Color(0xFFFFFFFF) // --card
    val Warn = Color(0xFF8A5300) // --warn
    val WarnBackground = Color(0xFFFFF3DC) // --warn-bg
    val Danger = Color(0xFFC62828) // --danger
    val DangerBackground = Color(0xFFFDECEC) // --danger-bg
    val Basic = Color(0xFF1D5FA8) // --basic
    val BasicBackground = Color(0xFFE5EFFB) // --basic-bg
    val Advanced = Color(0xFF7A3DA6) // --adv
    val AdvancedBackground = Color(0xFFF2E7FA) // --adv-bg
    val Star = Color(0xFFF2A900) // --star
    val TabInactive = Color(0xFF8A938F) // .tab
    val InfoText = Color(0xFF174F3B) // .infobox
}

/** Type scale of the mockups (CSS px = sp). */
@Immutable
object EaaType {
    val LargeTitle = TextStyle(fontSize = 30.sp, fontWeight = FontWeight.Bold) // .large
    val Greeting = TextStyle(fontSize = 28.sp, fontWeight = FontWeight.Bold)
    val Title = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.SemiBold) // .top h1
    val Body = TextStyle(fontSize = 15.sp) // .scr
    val BodyStrong = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold) // .t
    val Secondary = TextStyle(fontSize = 13.sp) // .s
    val Label = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.72.sp) // .label
    val Chip = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.SemiBold) // .chip
    val Tab = TextStyle(fontSize = 10.5.sp) // .tab
    val Button = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold) // .btn
}

/** Spacing, corner radii and sizes of the mockups (CSS px = dp). */
@Immutable
object EaaSpacing {
    val ScreenPadding = 16.dp // .body
    val LargeTitlePadding = 20.dp // .large
    val CardPadding = 14.dp // .card
    val CardGap = 12.dp
    val CardRadius = 16.dp // .card
    val ListRadius = 14.dp // .list
    val ButtonHeight = 52.dp // .btn
    val ButtonRadius = 14.dp
    val InfoBoxRadius = 12.dp // .infobox
    val Icon = 22.dp // .ic
    val IconSmall = 16.dp
}

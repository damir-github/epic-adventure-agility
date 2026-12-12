package com.epicadventure.agility.core.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp

/** `.large`: the big screen title of tab screens. */
@Composable
fun LargeTitle(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        style = EaaType.LargeTitle,
        color = EaaColors.Ink,
        modifier = modifier.padding(start = EaaSpacing.LargeTitlePadding, end = EaaSpacing.LargeTitlePadding, top = 2.dp, bottom = 10.dp),
    )
}

/** `.card`: white, rounded, faint shadow. */
@Composable
fun EaaCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(EaaSpacing.CardRadius)
    Column(
        modifier = modifier
            .shadow(1.dp, shape, ambientColor = Color(0x0D000000), spotColor = Color(0x0D000000))
            .clip(shape)
            .background(EaaColors.Card)
            .padding(EaaSpacing.CardPadding),
        content = content,
    )
}

enum class BoxTone { Info, Warn, Danger }

/** `.infobox` / `.warnbox`: icon and text on a tinted background. */
@Composable
fun MessageBox(text: String, modifier: Modifier = Modifier, tone: BoxTone = BoxTone.Info) {
    val (background, foreground, icon) = when (tone) {
        BoxTone.Info -> Triple(EaaColors.Accent2, EaaColors.InfoText, EaaIcons.Info)
        BoxTone.Warn -> Triple(EaaColors.WarnBackground, EaaColors.Warn, EaaIcons.Warn)
        BoxTone.Danger -> Triple(EaaColors.DangerBackground, EaaColors.Danger, EaaIcons.Warn)
    }
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(EaaSpacing.InfoBoxRadius))
            .background(background)
            .padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(icon, contentDescription = null, tint = foreground, modifier = Modifier.size(EaaSpacing.Icon))
        Text(text, style = EaaType.Secondary, color = foreground)
    }
}

/** `.chip` with a tone: neutral, accent, warn or danger. */
@Composable
fun StatusChip(text: String, background: Color, foreground: Color, modifier: Modifier = Modifier) {
    Text(
        text = text,
        style = EaaType.Chip,
        color = foreground,
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(background)
            .padding(horizontal = 9.dp, vertical = 3.dp),
    )
}

/** A 22 dp line icon tinted like its text. */
@Composable
fun LineIcon(icon: ImageVector, tint: Color, modifier: Modifier = Modifier) {
    Icon(icon, contentDescription = null, tint = tint, modifier = modifier.size(EaaSpacing.Icon))
}


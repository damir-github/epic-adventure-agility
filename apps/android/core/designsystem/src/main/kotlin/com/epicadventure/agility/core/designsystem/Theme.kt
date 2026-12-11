package com.epicadventure.agility.core.designsystem

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val colors = lightColorScheme(
    primary = EaaColors.Accent,
    onPrimary = EaaColors.Card,
    primaryContainer = EaaColors.Accent2,
    onPrimaryContainer = EaaColors.Accent,
    background = EaaColors.Background,
    onBackground = EaaColors.Ink,
    surface = EaaColors.Card,
    onSurface = EaaColors.Ink,
    onSurfaceVariant = EaaColors.Muted,
    outline = EaaColors.Line,
    error = EaaColors.Danger,
    errorContainer = EaaColors.DangerBackground,
)

/** Light only for now: the mockups define no dark theme. */
@Composable
fun EaaTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = colors, content = content)
}

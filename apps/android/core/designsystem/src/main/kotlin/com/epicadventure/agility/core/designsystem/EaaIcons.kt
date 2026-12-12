package com.epicadventure.agility.core.designsystem

import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * Line icons of the mockups (24 × 24, stroke 2, round caps). Circles and rectangles of the SVG
 * sources are written as paths. Tinted by the caller.
 */
object EaaIcons {
    val Home = icon("M3 11l9-8 9 8M5 10v10h14V10")
    val Book = icon("M4 4h11a4 4 0 014 4v12H8a4 4 0 01-4-4z", "M4 16a4 4 0 014-4h11")
    val List = icon("M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01")
    val Calendar = icon("M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z", "M3 10h18M8 3v4M16 3v4")
    val More = icon(circle(5f, 12f, 1.6f), circle(12f, 12f, 1.6f), circle(19f, 12f, 1.6f))
    val Info = icon(circle(12f, 12f, 9f), "M12 11v5M12 8h.01")
    val Warn = icon("M12 3l10 18H2z", "M12 10v4M12 17.5h.01")

    private fun circle(cx: Float, cy: Float, r: Float) =
        "M${cx - r} ${cy}a$r $r 0 1 0 ${2 * r} 0a$r $r 0 1 0 ${-2 * r} 0"

    private fun icon(vararg paths: String): ImageVector {
        val builder = ImageVector.Builder(
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        )
        for (path in paths) {
            builder.addPath(
                pathData = PathParser().parsePathString(path).toNodes(),
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            )
        }
        return builder.build()
    }
}

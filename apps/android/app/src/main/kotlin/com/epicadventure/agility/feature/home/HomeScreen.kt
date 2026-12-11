package com.epicadventure.agility.feature.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.epicadventure.agility.R
import com.epicadventure.agility.core.designsystem.EaaCard
import com.epicadventure.agility.core.designsystem.EaaColors
import com.epicadventure.agility.core.designsystem.EaaSpacing
import com.epicadventure.agility.core.designsystem.EaaTheme
import com.epicadventure.agility.core.designsystem.EaaType
import com.epicadventure.agility.core.designsystem.LargeTitle
import com.epicadventure.agility.core.designsystem.MessageBox
import com.epicadventure.agility.core.designsystem.StatusChip

/** Home tab. Today, dog switcher and greeting come in M5-03 / M8-02; for now the server status. */
@Composable
fun HomeScreen(viewModel: HomeViewModel = hiltViewModel()) {
    val health by viewModel.healthState.collectAsStateWithLifecycle()
    HomeContent(health, viewModel.apiBaseUrl, onRetry = viewModel::refresh)
}

@Composable
private fun HomeContent(health: HealthUiState, apiBaseUrl: String, onRetry: () -> Unit) {
    Column(Modifier.fillMaxSize()) {
        LargeTitle(stringResource(R.string.tab_home))
        Column(
            Modifier.padding(horizontal = EaaSpacing.ScreenPadding),
            verticalArrangement = Arrangement.spacedBy(EaaSpacing.CardGap),
        ) {
            HealthCard(health, apiBaseUrl, onRetry)
            MessageBox(stringResource(R.string.placeholder_built_in, "M5-03"))
        }
    }
}

@Composable
private fun HealthCard(state: HealthUiState, apiBaseUrl: String, onRetry: () -> Unit) {
    EaaCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(stringResource(R.string.health_title), style = EaaType.BodyStrong, color = EaaColors.Ink)
                Text(apiBaseUrl, style = EaaType.Secondary, color = EaaColors.Muted)
            }
            HealthChip(state)
        }
        val detail = when (state) {
            is HealthUiState.Degraded -> stringResource(
                R.string.health_down,
                state.down.map { stringResource(it.label) }.joinToString(", "),
            )
            is HealthUiState.Unreachable -> state.reason
            else -> null
        }
        if (detail != null) {
            Spacer(Modifier.height(8.dp))
            Text(detail, style = EaaType.Secondary, color = EaaColors.Muted)
        }
        if (state !is HealthUiState.Checking && state !is HealthUiState.Ok) {
            TextButton(onClick = onRetry) { Text(stringResource(R.string.health_retry), color = EaaColors.Accent) }
        }
    }
}

@Composable
private fun HealthChip(state: HealthUiState) {
    val (text, background, foreground) = when (state) {
        HealthUiState.Checking -> Triple(R.string.health_checking, EaaColors.Line, EaaColors.Muted)
        HealthUiState.Ok -> Triple(R.string.health_ok, EaaColors.Accent2, EaaColors.Accent)
        is HealthUiState.Degraded -> Triple(R.string.health_degraded, EaaColors.WarnBackground, EaaColors.Warn)
        is HealthUiState.Unreachable -> Triple(R.string.health_unreachable, EaaColors.DangerBackground, EaaColors.Danger)
    }
    StatusChip(stringResource(text), background, foreground, Modifier.testTag("health-status"))
}

private val HealthUiState.Check.label: Int
    get() = when (this) {
        HealthUiState.Check.Database -> R.string.health_check_database
        HealthUiState.Check.Redis -> R.string.health_check_redis
    }


@Preview(widthDp = 390, heightDp = 600)
@Composable
private fun HomePreview() = EaaTheme {
    HomeContent(HealthUiState.Degraded(listOf(HealthUiState.Check.Redis)), "http://10.0.2.2:3000", onRetry = {})
}

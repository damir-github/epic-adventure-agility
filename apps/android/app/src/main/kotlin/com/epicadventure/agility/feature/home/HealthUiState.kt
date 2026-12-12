package com.epicadventure.agility.feature.home

import com.epicadventure.agility.api.models.CheckStatus
import com.epicadventure.agility.api.models.HealthReport
import com.epicadventure.agility.core.network.HealthResult

/** What the server status card shows. [down] names the checks that failed, in a fixed order. */
sealed interface HealthUiState {
    data object Checking : HealthUiState
    data object Ok : HealthUiState
    data class Degraded(val down: List<Check>) : HealthUiState
    data class Unreachable(val reason: String) : HealthUiState

    enum class Check { Database, Redis }
}

fun HealthResult.toUiState(): HealthUiState = when (this) {
    is HealthResult.Unreachable -> HealthUiState.Unreachable(reason)
    is HealthResult.Report -> {
        val down = buildList {
            if (report.checks.database == CheckStatus.DOWN) add(HealthUiState.Check.Database)
            if (report.checks.redis == CheckStatus.DOWN) add(HealthUiState.Check.Redis)
        }
        if (report.status == HealthReport.Status.OK && down.isEmpty()) HealthUiState.Ok
        else HealthUiState.Degraded(down)
    }
}

package com.epicadventure.agility.feature.home

import com.epicadventure.agility.api.models.CheckStatus
import com.epicadventure.agility.api.models.HealthChecks
import com.epicadventure.agility.api.models.HealthReport
import com.epicadventure.agility.core.network.HealthResult
import org.junit.Assert.assertEquals
import org.junit.Test

class HealthUiStateTest {
    private fun report(status: HealthReport.Status, database: CheckStatus, redis: CheckStatus) =
        HealthResult.Report(HealthReport(status, HealthChecks(database, redis)))

    @Test fun `all checks up is ok`() {
        assertEquals(
            HealthUiState.Ok,
            report(HealthReport.Status.OK, CheckStatus.UP, CheckStatus.UP).toUiState(),
        )
    }

    @Test fun `names the checks that are down`() {
        assertEquals(
            HealthUiState.Degraded(listOf(HealthUiState.Check.Database, HealthUiState.Check.Redis)),
            report(HealthReport.Status.ERROR, CheckStatus.DOWN, CheckStatus.DOWN).toUiState(),
        )
    }

    @Test fun `an unreachable API keeps its reason`() {
        assertEquals(
            HealthUiState.Unreachable("timeout"),
            HealthResult.Unreachable("timeout").toUiState(),
        )
    }
}

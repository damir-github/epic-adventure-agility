package com.epicadventure.agility.core.network

import com.epicadventure.agility.api.apis.SystemApi
import com.epicadventure.agility.api.models.CheckStatus
import com.epicadventure.agility.api.models.HealthReport
import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class HealthServiceTest {
    private val server = MockWebServer()

    @Before fun start() = server.start()

    @After fun stop() = server.close()

    private fun service() = HealthService(
        SystemApi(server.url("/").toString().trimEnd('/'), OkHttpClient()),
        appVersion = "0.1.0",
    )

    private fun respond(code: Int, body: String) = server.enqueue(
        MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build(),
    )

    @Test fun `reports a healthy API and sends the app version`() = runTest {
        respond(200, """{"status":"ok","checks":{"database":"up","redis":"up"}}""")

        val result = service().check()

        val report = (result as HealthResult.Report).report
        assertEquals(HealthReport.Status.OK, report.status)
        assertEquals(CheckStatus.UP, report.checks.redis)
        val request = server.takeRequest()
        assertEquals("/v1/health", request.url.encodedPath)
        assertEquals("0.1.0", request.headers["X-App-Version"])
    }

    @Test fun `reads the report from a 503`() = runTest {
        respond(503, """{"status":"error","checks":{"database":"up","redis":"down"}}""")

        val report = (service().check() as HealthResult.Report).report

        assertEquals(HealthReport.Status.ERROR, report.status)
        assertEquals(CheckStatus.DOWN, report.checks.redis)
    }

    @Test fun `reports an API that does not answer`() = runTest {
        server.close()

        assertTrue(service().check() is HealthResult.Unreachable)
    }
}

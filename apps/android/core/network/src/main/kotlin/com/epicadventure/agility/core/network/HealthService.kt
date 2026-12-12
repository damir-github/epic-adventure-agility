package com.epicadventure.agility.core.network

import com.epicadventure.agility.api.apis.SystemApi
import com.epicadventure.agility.api.infrastructure.ResponseType
import com.epicadventure.agility.api.infrastructure.Serializer
import com.epicadventure.agility.api.infrastructure.ServerError
import com.epicadventure.agility.api.infrastructure.Success
import com.epicadventure.agility.api.models.HealthReport
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerializationException

/** What `GET /v1/health` said, or that the API could not be reached. */
sealed interface HealthResult {
    data class Report(val report: HealthReport) : HealthResult
    data class Unreachable(val reason: String) : HealthResult
}

/** Calls the health endpoint through the generated client. A 503 still carries a report. */
class HealthService(private val api: SystemApi, private val appVersion: String) {

    suspend fun check(): HealthResult = withContext(Dispatchers.IO) {
        try {
            val response = api.getHealthWithHttpInfo(xAppVersion = appVersion)
            when (response.responseType) {
                ResponseType.Success -> (response as Success<*>).data.asReport()
                ResponseType.ServerError -> (response as ServerError<*>).body.asReport()
                else -> HealthResult.Unreachable("HTTP ${response.statusCode}")
            }
        } catch (e: java.io.IOException) {
            HealthResult.Unreachable(e.message ?: e.javaClass.simpleName)
        }
    }

    private fun Any?.asReport(): HealthResult = when (this) {
        is HealthReport -> HealthResult.Report(this)
        is String -> try {
            HealthResult.Report(Serializer.kotlinxSerializationJson.decodeFromString<HealthReport>(this))
        } catch (e: SerializationException) {
            HealthResult.Unreachable("Unexpected response")
        } catch (e: IllegalArgumentException) {
            HealthResult.Unreachable("Unexpected response")
        }
        else -> HealthResult.Unreachable("Unexpected response")
    }
}

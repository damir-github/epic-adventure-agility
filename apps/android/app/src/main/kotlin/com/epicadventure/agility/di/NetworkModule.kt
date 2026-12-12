package com.epicadventure.agility.di

import com.epicadventure.agility.BuildConfig
import com.epicadventure.agility.api.apis.SystemApi
import com.epicadventure.agility.core.network.HealthService
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import java.util.concurrent.TimeUnit
import javax.inject.Singleton
import okhttp3.OkHttpClient

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {
    @Provides
    @Singleton
    fun okHttp(): OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    /** Base URL per build: `eaa.apiBaseUrl.*` in gradle.properties (see apps/android/README.md). */
    @Provides
    @Singleton
    fun systemApi(client: OkHttpClient): SystemApi = SystemApi(BuildConfig.API_BASE_URL, client)

    @Provides
    fun healthService(api: SystemApi): HealthService = HealthService(api, BuildConfig.VERSION_NAME)
}

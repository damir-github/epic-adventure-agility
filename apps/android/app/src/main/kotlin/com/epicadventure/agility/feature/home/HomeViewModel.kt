package com.epicadventure.agility.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.epicadventure.agility.BuildConfig
import com.epicadventure.agility.core.network.HealthService
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

@HiltViewModel
class HomeViewModel @Inject constructor(private val health: HealthService) : ViewModel() {
    private val _health = MutableStateFlow<HealthUiState>(HealthUiState.Checking)
    val healthState: StateFlow<HealthUiState> = _health.asStateFlow()

    /** The configured API base URL, shown so testers know which server they talk to. */
    val apiBaseUrl: String = BuildConfig.API_BASE_URL

    init {
        refresh()
    }

    fun refresh() {
        _health.value = HealthUiState.Checking
        viewModelScope.launch { _health.value = health.check().toUiState() }
    }
}

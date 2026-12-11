package com.epicadventure.agility.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import com.epicadventure.agility.R
import com.epicadventure.agility.core.designsystem.EaaSpacing
import com.epicadventure.agility.core.designsystem.LargeTitle
import com.epicadventure.agility.core.designsystem.MessageBox

/** A tab whose screen is built in a later task (named by its ID in the implementation plan). */
@Composable
fun PlaceholderScreen(title: String, task: String) {
    Column(Modifier.fillMaxSize()) {
        LargeTitle(title)
        MessageBox(
            stringResource(R.string.placeholder_built_in, task),
            modifier = Modifier.padding(horizontal = EaaSpacing.ScreenPadding),
        )
    }
}

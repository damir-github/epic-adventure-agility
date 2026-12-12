package com.epicadventure.agility.ui

import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.epicadventure.agility.R
import com.epicadventure.agility.core.designsystem.EaaColors
import com.epicadventure.agility.core.designsystem.EaaIcons
import com.epicadventure.agility.core.designsystem.EaaType
import com.epicadventure.agility.core.designsystem.LineIcon
import com.epicadventure.agility.feature.content.CoursesScreen
import com.epicadventure.agility.feature.home.HomeScreen
import com.epicadventure.agility.feature.plan.PlanScreen
import com.epicadventure.agility.feature.settings.MoreScreen
import com.epicadventure.agility.feature.workouts.WorkoutsScreen

/** The five tabs of the mockups' tab bar, in order. */
enum class Tab(val route: String, @param:StringRes val label: Int, val icon: ImageVector) {
    Home("home", R.string.tab_home, EaaIcons.Home),
    Courses("courses", R.string.tab_courses, EaaIcons.Book),
    Workouts("workouts", R.string.tab_workouts, EaaIcons.List),
    Plan("plan", R.string.tab_plan, EaaIcons.Calendar),
    More("more", R.string.tab_more, EaaIcons.More),
}

@Composable
fun AppShell() {
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val current = Tab.entries.firstOrNull { it.route == backStack?.destination?.route } ?: Tab.Home

    Column(Modifier.fillMaxSize().background(EaaColors.Background)) {
        Box(
            Modifier
                .weight(1f)
                .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)),
        ) {
            NavHost(navController, startDestination = Tab.Home.route) {
                composable(Tab.Home.route) { HomeScreen() }
                composable(Tab.Courses.route) { CoursesScreen() }
                composable(Tab.Workouts.route) { WorkoutsScreen() }
                composable(Tab.Plan.route) { PlanScreen() }
                composable(Tab.More.route) { MoreScreen() }
            }
        }
        TabBar(current) { tab ->
            navController.navigate(tab.route) {
                popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                launchSingleTop = true
                restoreState = true
            }
        }
    }
}

/** `.tabbar`: white, hairline on top, accent for the selected tab (no Material indicator). */
@Composable
private fun TabBar(selected: Tab, onSelect: (Tab) -> Unit) {
    Column(Modifier.background(EaaColors.Card)) {
        HorizontalDivider(thickness = 1.dp, color = EaaColors.Line)
        Row(
            Modifier
                .fillMaxWidth()
                .windowInsetsPadding(WindowInsets.navigationBars)
                .padding(start = 4.dp, end = 4.dp, top = 8.dp, bottom = 8.dp)
                .selectableGroup(),
            horizontalArrangement = Arrangement.SpaceAround,
        ) {
            for (tab in Tab.entries) {
                val on = tab == selected
                val color = if (on) EaaColors.Accent else EaaColors.TabInactive
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier
                        .width(64.dp)
                        .semantics { this.selected = on }
                        .clickable(role = Role.Tab) { onSelect(tab) },
                ) {
                    LineIcon(tab.icon, tint = color)
                    Spacer(Modifier.height(3.dp))
                    Text(
                        stringResource(tab.label),
                        style = EaaType.Tab,
                        color = color,
                        fontWeight = if (on) FontWeight.SemiBold else FontWeight.Normal,
                    )
                }
            }
        }
    }
}

# apps/android

Native Android app: Kotlin, Jetpack Compose, Material 3, `minSdk 29` (Android 10), `targetSdk 36`.
UI reference: `docs/mockups/mobile-app.html`. See `docs/technical-specification.md` §9.

## Setup (Windows)

- **JDK 21:** the one bundled with Android Studio works (`C:\Program Files\Android\Android Studio\jbr`).
- **Android SDK:** installed by Android Studio. Gradle downloads missing platforms (compileSdk 37.1)
  itself once the SDK licences are accepted.
- Open `apps/android` in Android Studio, or use the wrapper from PowerShell:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd apps/android
.\gradlew lint test assembleDebug        # what CI runs
.\gradlew installDebug                   # install on a running emulator or device
```

`local.properties` (git-ignored) holds `sdk.dir`; Android Studio writes it. Escape the drive colon:
`sdk.dir=C\:/Users/<you>/AppData/Local/Android/Sdk`.

## API base URL

Set per build type in `gradle.properties` (`eaa.apiBaseUrl.debug`, `eaa.apiBaseUrl.release`) and
compiled into `BuildConfig.API_BASE_URL`. Debug uses `http://10.0.2.2:3000`, the host's local API
as seen from the emulator; debug builds allow plain HTTP to `10.0.2.2` and `localhost` only. Point a
build elsewhere with `.\gradlew installDebug -Peaa.apiBaseUrl=https://staging.example`. The Home tab
shows the URL and the server status (`GET /v1/health`).

## Modules

| Module               | Contents                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `:app`               | Application, Hilt setup, tab shell, feature packages                                         |
| `:core:designsystem` | Design tokens (`Tokens.kt`: colours, type, spacing from the mockups), theme, icons, components |
| `:core:network`      | API client generated from `packages/api-contract/openapi.json`, `HealthService`              |
| `:core:database`     | Room database (`EaaDatabase`); schemas exported to `core/database/schemas`                    |

Feature packages in `:app` follow the modules of TS §9.1 and are added with their screens:
`feature.home`, `feature.content` (Courses tab), `feature.workouts`, `feature.plan`,
`feature.settings` (More tab); later `auth`, `player`, `dogs`, `runner`, `history`, `stats`, `sync`.

## Conventions

- **API client:** generated on every build by OpenAPI Generator (`kotlin`, `jvm-okhttp4`,
  kotlinx.serialization) into `core/network/build/generated/openapi`; never edited or committed.
  After an API change, run `pnpm contract:generate` at the root and rebuild.
- **Texts:** all user-visible text in `app/src/main/res/values/strings.xml` (NFR-07).
- **Tokens:** colours, sizes and type only from `EaaColors`, `EaaSpacing`, `EaaType`; keep them in
  step with the mockups' CSS variables.
- **Versions:** Kotlin stays on 2.4.x until Hilt can read Kotlin 2.5 metadata.
- **Room:** bump the database version with a migration whenever an entity changes; commit the
  exported schema JSON.

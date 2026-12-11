# apps/ios

Native iOS app: Swift 6, SwiftUI, Observation, iOS 17+ (deployment target 17.0), iPhone, portrait.
UI reference: `docs/mockups/mobile-app.html`. See `docs/technical-specification.md` §9.

## Setup (macOS)

iOS builds need a Mac with Xcode 16 or newer (development otherwise happens on Windows, risk R-05;
CI builds every change to `apps/ios` on a macOS runner).

The Xcode project is generated from `project.yml` by [XcodeGen](https://github.com/yonaskolb/XcodeGen)
and is not committed:

```sh
brew install xcodegen
cd apps/ios
xcodegen generate                 # after cloning and after every change to project.yml
open EpicAdventureAgility.xcodeproj
```

Xcode asks once to trust the `OpenAPIGenerator` build plugin; allow it. What CI runs (any iPhone
simulator works):

```sh
xcodebuild test -project EpicAdventureAgility.xcodeproj -scheme EpicAdventureAgility \
  -destination 'platform=iOS Simulator,name=iPhone 16' -skipPackagePluginValidation
```

New Swift files go into the folders below; run `xcodegen generate` again so the project sees them.

## API base URL

Set per build configuration in `project.yml` (`EAA_API_BASE_URL`) and compiled into Info.plist
(`EAAApiBaseURL`). Debug uses `http://localhost:3000`, the host's local API as seen from the
simulator; plain HTTP is allowed to local addresses only (`NSAllowsLocalNetworking`). To use
staging or a device on the LAN, set the `EAA_API_BASE_URL` environment variable in the scheme
(Product → Scheme → Edit Scheme → Run → Arguments), or build with `EAA_API_BASE_URL=https://…`.
The Home tab shows the URL and the server status (`GET /v1/health`).

## Layout

| Path                                 | Contents                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `project.yml`                        | XcodeGen spec: targets, packages, build settings                                           |
| `Config/Info.plist`                  | App Info.plist                                                                             |
| `EpicAdventureAgility/App`           | App entry, dependencies, config, tab shell                                                 |
| `EpicAdventureAgility/DesignSystem`  | Design tokens (`Tokens.swift`: colours, type, spacing from the mockups), icons, components |
| `EpicAdventureAgility/Core/Database` | GRDB database (`AppDatabase`) and its migrations                                           |
| `EpicAdventureAgility/Features`      | One folder per module of TS §9.1                                                           |
| `EpicAdventureAgility/Resources`     | String Catalog (`Localizable.xcstrings`)                                                   |
| `EpicAdventureAgilityTests`          | Unit tests (Swift Testing)                                                                 |
| `Packages/APIClient`                 | Swift package: client generated from the contract, `HealthService`                         |

Feature folders follow the modules of TS §9.1 and are added with their screens: `Home`, `Content`
(Courses tab), `Workouts`, `Plan`, `Settings` (More tab); later `Auth`, `Player`, `Dogs`, `Runner`,
`History`, `Stats`, `Sync`.

## Conventions

- **API client:** `Packages/APIClient/Sources/APIClient/openapi.json` is a symbolic link to
  `packages/api-contract/openapi.json`; `swift-openapi-generator` regenerates the client on every
  build (never edited or committed). After an API change, run `pnpm contract:generate` at the root
  and rebuild. Screens use small wrappers such as `HealthService`, not generated types.
- **Texts:** all user-visible text goes through `Localizable.xcstrings` (NFR-07): use
  `LocalizedStringKey` / `String(localized:)`, and `Text(verbatim:)` only for data such as URLs.
- **Tokens:** colours, sizes and type only from `EaaColors`, `EaaSpacing`, `EaaType`; keep them in
  step with the mockups' CSS variables and Android's `Tokens.kt`.
- **GRDB:** add a new migration for every schema change; never edit a registered one.

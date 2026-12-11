# Spike: offline AES-128 HLS on iOS (M0-09)

| | |
|---|---|
| **Task** | [M0-09](../implementation-plan.md) · TS §8.5, risk R-04 |
| **Date** | 2026-12-11 |
| **Result** | **Not yet run on an iPhone.** The sample asset, server and spike app are ready; section 4 is filled in after the run. |
| **Code** | [`spikes/ios-offline-hls/`](../../spikes/ios-offline-hls/) (sample and server: `node spikes/ios-offline-hls/run.mjs`; app: `spikes/ios-offline-hls/App`) |

## 1. Question

Can the iOS app preload a whole AES-128 HLS video with `AVAssetDownloadURLSession` and play it with no network (airplane mode), while the key comes from an `AVAssetResourceLoaderDelegate` with a custom scheme (`eaakey://`) and is **kept in memory only**, never written to disk? Can the download be deleted on demand? Risk R-04: AVFoundation might refuse to play a downloaded AES-128 asset offline without persisting its key, or might persist the key itself.

If the answer is no, the fallback is the **localhost proxy** (section 5).

## 2. Setup

| Part | What it does |
|---|---|
| `make-asset.mjs` (Docker, ffmpeg) | 30 s test video like the M3 worker output (TS §8.2): H.264 High + AAC 128 kbps, 1280 × 720, 2 s segments, `-hls_playlist_type vod`, one random 16-byte key with `-hls_key_info_file`, key URI `eaakey://spike/video-1`. A master playlist with the one 720p rendition. |
| `serve.mjs` (Docker) | Serves `/hls/*` and `GET /key` (the key, `Cache-Control: no-store`, standing in for `GET /v1/keys/{videoId}`) on port 8080 and logs every request, so it is visible that offline playback makes none. |
| `App/` (XcodeGen, SwiftUI) | **Download**: `AVAssetDownloadURLSession` (background configuration) with `AVAssetDownloadConfiguration`; the `AVURLAsset` has the resource loader delegate set and `preloadsEligibleContentKeys = true`. **Play**: an `AVURLAsset` on the downloaded `.movpkg` with the same delegate. **Forget key**: drops the in-memory key (end of workout or process). **Delete**: removes the `.movpkg`. **Scan for key**: lists the package and searches every file in the app container for the 16 key bytes. |
| `KeyLoader.swift` | Handles `eaakey://`: answers from memory if it holds the key, else fetches `/key` with an ephemeral `URLSession` (no disk cache) and keeps it in memory. Logs which of the two it did. |

## 3. How to run

Needs: Windows PC with Docker Desktop and Node; a Mac with Xcode 16+ and XcodeGen (`brew install xcodegen`); an iPhone with iOS 17+ on the same Wi-Fi network. Asset downloads do not work in the Simulator.

1. On the PC: `node spikes/ios-offline-hls/run.mjs`. It builds the sample into `spikes/ios-offline-hls/work/` (git-ignored), prints the PC's LAN addresses and serves on port 8080. Allow Docker/Node through the Windows firewall if asked. Check from the iPhone's Safari that `http://<pc>:8080/hls/master.m3u8` downloads.
2. On the Mac: `cd spikes/ios-offline-hls/App && xcodegen generate && open HLSSpike.xcodeproj`, pick your team under Signing & Capabilities (change the bundle ID if Xcode says it is taken), run on the iPhone.
3. In the app, enter `http://<pc>:8080` and work through the checklist. Note what the app log and the server log say at each step.

| # | Step | Expected |
|---|---|---|
| 1 | **Download** | Progress to 100 %, "Download finished … bytes"; server log shows the playlists, all 15 segments and one `/key`. App log: "Key request … fetching", "Key fetched and kept in memory" (if the key is requested during the download). |
| 2 | **Scan for key** | Package files listed; "Key bytes found in none of N files". |
| 3 | Airplane mode on (Wi-Fi off too), then **Play** | "Playable offline: yes", "Key request … answered from memory", video plays to the end, seeking works. Server log: no new requests. |
| 4 | **Forget key**, then **Play** (still offline) | Key request cannot be answered; playback fails. Confirms the key is not stored anywhere else. |
| 5 | Airplane mode off, **Play** | Key fetched again, plays. |
| 6 | Kill the app, open it, **Scan for key** after **Play** | Still nothing on disk. |
| 7 | **Delete** | "exists now: false"; Settings → General → iPhone Storage shows no leftover for the app. |

## 4. Results

*To be filled in after the run on an iPhone: device and iOS version, the result of each step in section 3, and any errors from the app log.*

## 5. Fallback: localhost proxy

If AVFoundation does not ask the resource loader for the key during offline playback, persists the key itself, or refuses to play the package offline, the app runs a small HTTP server on `127.0.0.1` (for example with `Network.framework`'s `NWListener`) for the duration of the workout:

- The preloader downloads playlists and segments itself (`URLSession`) into a folder in Caches, rewriting the media playlist so segment URIs and the key URI point to `http://127.0.0.1:<port>/…` with a random path token.
- The player plays `http://127.0.0.1:<port>/<token>/master.m3u8`; the proxy serves segments from the folder and the key from memory.
- On workout end or app exit, the folder is deleted and the listener stops.

This costs more code than `AVAssetDownloadURLSession` but depends only on plain HTTP behaviour of AVPlayer. Only if the run shows it is needed is it demonstrated (M0-09 criterion 4).

## 6. Other findings

- **ffmpeg uses one IV for all segments.** With a key info file without an IV line, ffmpeg 7 writes `IV=0x000…0` once in `#EXT-X-KEY` and encrypts every segment with that IV (checked by decrypting segments 1 and 5: only IV 0 gives the expected packet bytes). TS §8.2 asks for an IV per segment: in M3, either rotate the key info file per segment (`-hls_flags periodic_rekey` with a new IV each time) or accept a fixed IV with one random key per video version, and correct the TS accordingly.

## 7. Recommendation for M7-04

*After the run: use `AVAssetDownloadURLSession` as in TS §8.5, or the localhost proxy.*

import AVFoundation
import Foundation

/// Download, offline playback, deletion and a key-on-disk check for the M0-09 spike.
final class SpikeModel: NSObject, ObservableObject, AVAssetDownloadDelegate {
    @Published var server: String = UserDefaults.standard.string(forKey: "server") ?? "http://192.168.1.10:8080" {
        didSet { UserDefaults.standard.set(server, forKey: "server") }
    }
    @Published private(set) var lines: [String] = []
    @Published private(set) var progress: Double = 0
    @Published private(set) var downloading = false
    @Published private(set) var downloadedURL: URL?
    @Published private(set) var player: AVPlayer?

    let keyLoader = KeyLoader()
    private var progressObservation: NSKeyValueObservation?
    private var statusObservation: NSKeyValueObservation?

    private lazy var session = AVAssetDownloadURLSession(
        configuration: .background(withIdentifier: "com.epicadventure.spike.hls.downloads"),
        assetDownloadDelegate: self,
        delegateQueue: .main
    )

    override init() {
        super.init()
        keyLoader.log = { [weak self] text in DispatchQueue.main.async { self?.log(text) } }
        if let path = UserDefaults.standard.string(forKey: "downloadPath") {
            let url = URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent(path)
            if FileManager.default.fileExists(atPath: url.path) { downloadedURL = url }
        }
        _ = session // reconnects to a download that was running when the app was killed
        log(downloadedURL == nil ? "Ready. Nothing downloaded." : "Ready. Downloaded asset present.")
    }

    func log(_ text: String) {
        let time = Date().formatted(date: .omitted, time: .standard)
        lines.insert("\(time)  \(text)", at: 0)
    }

    private func makeAsset(_ url: URL) -> AVURLAsset {
        keyLoader.keyURL = URL(string: server + "/key")
        let asset = AVURLAsset(url: url)
        asset.resourceLoader.setDelegate(keyLoader, queue: keyLoader.queue)
        asset.resourceLoader.preloadsEligibleContentKeys = true
        return asset
    }

    // MARK: Download

    func download() {
        guard let url = URL(string: server + "/hls/master.m3u8") else { return log("Invalid server URL") }
        let asset = makeAsset(url)
        let configuration = AVAssetDownloadConfiguration(asset: asset, title: "Spike sample")
        let task = session.makeAssetDownloadTask(downloadConfiguration: configuration)
        progressObservation = task.progress.observe(\.fractionCompleted) { [weak self] p, _ in
            DispatchQueue.main.async { self?.progress = p.fractionCompleted }
        }
        downloading = true
        progress = 0
        log("Download started: \(url.absoluteString)")
        task.resume()
    }

    func urlSession(_ session: URLSession, assetDownloadTask: AVAssetDownloadTask, willDownloadTo location: URL) {
        log("Downloading to \(location.lastPathComponent)")
    }

    func urlSession(_ session: URLSession, assetDownloadTask: AVAssetDownloadTask, didFinishDownloadingTo location: URL) {
        UserDefaults.standard.set(location.relativePath, forKey: "downloadPath")
        downloadedURL = URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent(location.relativePath)
        log("Download finished: \(location.relativePath) (\(Self.size(of: downloadedURL!)) bytes)")
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        downloading = false
        log(error.map { "Download failed: \($0.localizedDescription)" } ?? "Download task completed")
    }

    // MARK: Offline playback

    func playDownloaded() {
        guard let url = downloadedURL else { return log("Nothing downloaded") }
        let asset = makeAsset(url)
        log("Playable offline: \(asset.assetCache?.isPlayableOffline == true ? "yes" : "no")")
        let item = AVPlayerItem(asset: asset)
        statusObservation = item.observe(\.status) { [weak self] item, _ in
            DispatchQueue.main.async {
                switch item.status {
                case .readyToPlay: self?.log("Player ready")
                case .failed: self?.log("Player failed: \(item.error?.localizedDescription ?? "?")")
                default: break
                }
            }
        }
        player = AVPlayer(playerItem: item)
        player?.play()
    }

    func stop() {
        player?.pause()
        player = nil
    }

    // MARK: Delete and checks

    func deleteDownload() {
        stop()
        guard let url = downloadedURL else { return log("Nothing to delete") }
        do {
            try FileManager.default.removeItem(at: url)
            UserDefaults.standard.removeObject(forKey: "downloadPath")
            downloadedURL = nil
            log("Deleted \(url.lastPathComponent); exists now: \(FileManager.default.fileExists(atPath: url.path))")
        } catch {
            log("Delete failed: \(error.localizedDescription)")
        }
    }

    /// Simulates the end of the workout / process: the key is gone from memory.
    func forgetKey() {
        stop()
        keyLoader.forgetKey()
        log("Key removed from memory")
    }

    /// Lists the downloaded package and searches every file in the app container for the key bytes.
    func scanForKey() {
        guard let key = keyLoader.keyInMemory else {
            return log("No key in memory: play or download once first, then scan")
        }
        if let url = downloadedURL {
            for file in Self.files(in: url) {
                log("  \(file.path.replacingOccurrences(of: url.path, with: "")) \(Self.size(of: file)) B")
            }
        }
        let home = URL(fileURLWithPath: NSHomeDirectory())
        var scanned = 0
        var hits: [String] = []
        for file in Self.files(in: home) {
            guard let data = try? Data(contentsOf: file, options: .mappedIfSafe) else { continue }
            scanned += 1
            if data.range(of: key) != nil { hits.append(file.path.replacingOccurrences(of: home.path, with: "~")) }
        }
        log(hits.isEmpty
            ? "Key bytes found in none of \(scanned) files in the app container"
            : "KEY FOUND ON DISK in: \(hits.joined(separator: ", "))")
    }

    private static func files(in folder: URL) -> [URL] {
        let enumerator = FileManager.default.enumerator(at: folder, includingPropertiesForKeys: [.isRegularFileKey])
        return (enumerator?.allObjects as? [URL] ?? []).filter {
            (try? $0.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true
        }
    }

    private static func size(of url: URL) -> Int64 {
        files(in: url).reduce(0) { total, file in
            total + Int64((try? file.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
        }
    }
}

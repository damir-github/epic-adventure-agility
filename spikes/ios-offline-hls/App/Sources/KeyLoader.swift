import AVFoundation

/// Handles `eaakey://` key URIs (TS §8.5): fetches the 16-byte key from the server once and keeps
/// it in memory only. Nothing here writes the key anywhere.
final class KeyLoader: NSObject, AVAssetResourceLoaderDelegate {
    let queue = DispatchQueue(label: "spike.keyloader")
    var keyURL: URL?
    var log: (String) -> Void = { _ in }

    private let lock = NSLock()
    private var key: Data?

    var keyInMemory: Data? { lock.withLock { key } }

    func forgetKey() { lock.withLock { key = nil } }

    func resourceLoader(
        _ resourceLoader: AVAssetResourceLoader,
        shouldWaitForLoadingOfRequestedResource loadingRequest: AVAssetResourceLoadingRequest
    ) -> Bool {
        guard let url = loadingRequest.request.url, url.scheme == "eaakey" else { return false }
        if let key = keyInMemory {
            log("Key request for \(url.absoluteString): answered from memory")
            respond(loadingRequest, with: key)
            return true
        }
        guard let keyURL else {
            log("Key request for \(url.absoluteString): no key in memory and no server set")
            loadingRequest.finishLoading(with: URLError(.badURL))
            return true
        }
        log("Key request for \(url.absoluteString): fetching \(keyURL.absoluteString)")
        var request = URLRequest(url: keyURL)
        request.cachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        let config = URLSessionConfiguration.ephemeral // no URL cache on disk
        URLSession(configuration: config).dataTask(with: request) { [weak self] data, _, error in
            guard let self else { return }
            guard let data, data.count == 16 else {
                self.log("Key fetch failed: \(error?.localizedDescription ?? "not 16 bytes")")
                loadingRequest.finishLoading(with: error ?? URLError(.badServerResponse))
                return
            }
            self.lock.withLock { self.key = data }
            self.log("Key fetched and kept in memory")
            self.respond(loadingRequest, with: data)
        }.resume()
        return true
    }

    func resourceLoader(_ resourceLoader: AVAssetResourceLoader, didCancel loadingRequest: AVAssetResourceLoadingRequest) {
        log("Key request cancelled")
    }

    private func respond(_ request: AVAssetResourceLoadingRequest, with key: Data) {
        if let info = request.contentInformationRequest {
            info.contentLength = Int64(key.count)
            info.isByteRangeAccessSupported = false
        }
        request.dataRequest?.respond(with: key)
        request.finishLoading()
    }
}

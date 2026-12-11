import AVKit
import SwiftUI

@main
struct SpikeApp: App {
    @StateObject private var model = SpikeModel()

    var body: some Scene {
        WindowGroup { ContentView(model: model) }
    }
}

struct ContentView: View {
    @ObservedObject var model: SpikeModel

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("M0-09 offline AES-128 HLS").font(.headline)
            TextField("Server, e.g. http://192.168.1.10:8080", text: $model.server)
                .textFieldStyle(.roundedBorder)
                .keyboardType(.URL)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
            HStack {
                Button("1 Download") { model.download() }.disabled(model.downloading)
                Button("2 Play") { model.playDownloaded() }.disabled(model.downloadedURL == nil)
                Button("Stop") { model.stop() }
            }
            HStack {
                Button("Scan for key") { model.scanForKey() }
                Button("Forget key") { model.forgetKey() }
                Button("Delete", role: .destructive) { model.deleteDownload() }
            }
            if model.downloading { ProgressView(value: model.progress) }
            Text(model.downloadedURL == nil ? "Downloaded: no" : "Downloaded: yes").font(.caption)
            VideoPlayer(player: model.player)
                .frame(height: 200)
                .background(Color.black)
            List(model.lines, id: \.self) { Text($0).font(.caption.monospaced()) }
                .listStyle(.plain)
        }
        .buttonStyle(.bordered)
        .padding()
    }
}

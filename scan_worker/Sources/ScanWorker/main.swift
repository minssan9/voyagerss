// Polls SCAN_STORAGE_DIR for scans the backend queued (see backend/src/modules/vision/scan.service.ts)
// and reconstructs them with RealityKit Object Capture on this Mac.
import Foundation
import RealityKit

let root = URL(fileURLWithPath: CommandLine.arguments.dropFirst().first
    ?? ProcessInfo.processInfo.environment["SCAN_STORAGE_DIR"]
    ?? "/Users/Shared/voyagerss-scans")

func log(_ message: String) {
    print("\(ISO8601DateFormatter().string(from: Date())) \(message)")
    fflush(stdout)
}

func readStatus(_ dir: URL) -> [String: Any]? {
    guard let data = try? Data(contentsOf: dir.appendingPathComponent("status.json")) else { return nil }
    return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
}

/// Merges fields into status.json; atomic so the backend never reads a half-written file.
func updateStatus(_ dir: URL, _ fields: [String: Any]) {
    var status = readStatus(dir) ?? [:]
    fields.forEach { status[$0.key] = $0.value }
    status["updatedAt"] = ISO8601DateFormatter().string(from: Date())
    if let data = try? JSONSerialization.data(withJSONObject: status) {
        try? data.write(to: dir.appendingPathComponent("status.json"), options: .atomic)
    }
}

func scanDirs() -> [URL] {
    let dirs = (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
    return dirs.filter { $0.lastPathComponent.count == 36 }.sorted { $0.lastPathComponent < $1.lastPathComponent }
}

func zip(_ folder: URL, to archive: URL) throws {
    let ditto = Process()
    ditto.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
    ditto.arguments = ["-c", "-k", "--keepParent", folder.path, archive.path]
    try ditto.run()
    ditto.waitUntilExit()
    if ditto.terminationStatus != 0 { throw NSError(domain: "ditto", code: Int(ditto.terminationStatus)) }
}

func reconstruct(_ dir: URL) async throws {
    var config = PhotogrammetrySession.Configuration()
    // Separates the object from the background/turntable; uses depth + gravity embedded in iPhone HEICs.
    config.isObjectMaskingEnabled = true
    config.sampleOrdering = .unordered
    config.featureSensitivity = .normal

    let model = dir.appendingPathComponent("model", isDirectory: true)
    try? FileManager.default.removeItem(at: model)
    try FileManager.default.createDirectory(at: model, withIntermediateDirectories: true)

    let session = try PhotogrammetrySession(input: dir.appendingPathComponent("images", isDirectory: true), configuration: config)
    try session.process(requests: [
        // Directory URL → OBJ + MTL + PNG textures (editable in Blender/ZBrush).
        .modelFile(url: model, detail: .full),
        // Lightweight USDZ for AR Quick Look on the phone.
        .modelFile(url: dir.appendingPathComponent("model.usdz"), detail: .reduced),
    ])

    var lastReported = -1.0
    for try await output in session.outputs {
        switch output {
        case .requestProgress(_, let fraction):
            // Two requests run back to back; report the slower overall progress coarsely.
            if fraction - lastReported >= 0.05 || fraction < lastReported {
                lastReported = fraction
                updateStatus(dir, ["progress": (fraction * 100).rounded() / 100])
            }
        case .requestError(_, let error):
            throw error
        case .processingCancelled:
            throw CancellationError()
        case .processingComplete:
            try zip(model, to: dir.appendingPathComponent("model.zip"))
            return
        default:
            break
        }
    }
}

guard PhotogrammetrySession.isSupported else {
    log("PhotogrammetrySession is not supported on this Mac (needs Apple Silicon or a 4 GB+ GPU)")
    exit(1)
}
log("scan worker watching \(root.path)")

// A scan left in "processing" means the worker died mid-job; run it again.
for dir in scanDirs() where readStatus(dir)?["state"] as? String == "processing" {
    updateStatus(dir, ["state": "queued", "progress": 0])
}

while true {
    guard let dir = scanDirs().first(where: { readStatus($0)?["state"] as? String == "queued" }) else {
        try await Task.sleep(nanoseconds: 5_000_000_000)
        continue
    }
    let id = dir.lastPathComponent
    log("scan \(id): processing")
    updateStatus(dir, ["state": "processing", "progress": 0])
    do {
        try await reconstruct(dir)
        updateStatus(dir, ["state": "done", "progress": 1])
        log("scan \(id): done")
    } catch {
        updateStatus(dir, ["state": "failed", "error": String(describing: error)])
        log("scan \(id): failed \(error)")
    }
}

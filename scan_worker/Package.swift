// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "ScanWorker",
    platforms: [.macOS(.v14)],
    targets: [.executableTarget(name: "ScanWorker")]
)

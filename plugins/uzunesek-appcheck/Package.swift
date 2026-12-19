// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "AzaleasanUzunesekAppcheck",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "AzaleasanUzunesekAppcheck", targets: ["AzAppCheckPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios"),
        .package(url: "https://github.com/firebase/firebase-ios-sdk.git", .upToNextMajor(from: "13.3.0"))
    ],
    targets: [
        .target(
            name: "AzAppCheckPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "FirebaseCore", package: "firebase-ios-sdk"),
                .product(name: "FirebaseAppCheck", package: "firebase-ios-sdk")
            ],
            path: "ios/Sources/AzAppCheckPlugin")
    ]
)

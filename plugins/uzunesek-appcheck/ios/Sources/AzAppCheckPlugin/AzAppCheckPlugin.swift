import Foundation
import Capacitor
import FirebaseCore
import FirebaseAppCheck

/// Firebase App Check jetonu üretir. iPhone'da Apple DeviceCheck kullanılır:
/// ek imza yetkisi (entitlement) gerektirmez. Jeton, web Firebase SDK'sına
/// CustomProvider ile verilir; böylece Auth, Firestore ve Realtime Database
/// istekleri "gerçek uygulamadan geldi" kanıtıyla gider.
@objc(AzAppCheckPlugin)
public class AzAppCheckPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AzAppCheckPlugin"
    public let jsName = "AzAppCheck"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getToken", returnType: CAPPluginReturnPromise)
    ]
    private static let lock = NSLock()

    private func ensureFirebase(_ call: CAPPluginCall) -> Bool {
        AzAppCheckPlugin.lock.lock(); defer { AzAppCheckPlugin.lock.unlock() }
        if FirebaseApp.app() != nil { return true }
        guard let appId = call.getString("iosAppId"), !appId.isEmpty,
              let sender = call.getString("gcmSenderId"),
              let apiKey = call.getString("apiKey"),
              let projectId = call.getString("projectId") else { return false }
        let o = FirebaseOptions(googleAppID: appId, gcmSenderID: sender)
        o.apiKey = apiKey
        o.projectID = projectId
        AppCheck.setAppCheckProviderFactory(DeviceCheckProviderFactory())
        FirebaseApp.configure(options: o)
        return true
    }

    @objc func getToken(_ call: CAPPluginCall) {
        guard ensureFirebase(call) else { call.reject("App Check ayarı eksik (iosAppId)"); return }
        let force = call.getBool("forceRefresh") ?? false
        AppCheck.appCheck().token(forcingRefresh: force) { token, error in
            if let token = token {
                call.resolve([
                    "token": token.token,
                    "expireTimeMillis": Int64(token.expirationDate.timeIntervalSince1970 * 1000)
                ])
            } else {
                call.reject(error?.localizedDescription ?? "App Check jetonu alınamadı")
            }
        }
    }
}

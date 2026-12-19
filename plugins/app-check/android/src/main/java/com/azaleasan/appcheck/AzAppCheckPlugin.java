package com.azaleasan.appcheck;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.appcheck.FirebaseAppCheck;
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory;
import java.util.List;

/** Firebase App Check jetonu (Android: Play Integrity). Jeton web Firebase SDK'sına verilir. */
@CapacitorPlugin(name = "AzAppCheck")
public class AzAppCheckPlugin extends Plugin {
    private static final Object LOCK = new Object();

    private FirebaseApp ensureFirebase(PluginCall call) {
        synchronized (LOCK) {
            List<FirebaseApp> apps = FirebaseApp.getApps(getContext());
            if (!apps.isEmpty()) return apps.get(0);
            String appId = call.getString("androidAppId");
            if (appId == null || appId.isEmpty()) return null;
            FirebaseOptions o = new FirebaseOptions.Builder()
                .setApplicationId(appId)
                .setApiKey(call.getString("apiKey"))
                .setProjectId(call.getString("projectId"))
                .setGcmSenderId(call.getString("gcmSenderId"))
                .build();
            FirebaseApp app = FirebaseApp.initializeApp(getContext(), o);
            FirebaseAppCheck.getInstance(app).installAppCheckProviderFactory(PlayIntegrityAppCheckProviderFactory.getInstance());
            return app;
        }
    }

    @PluginMethod
    public void getToken(PluginCall call) {
        try {
            FirebaseApp app = ensureFirebase(call);
            if (app == null) { call.reject("App Check ayarı eksik (androidAppId)"); return; }
            boolean force = Boolean.TRUE.equals(call.getBoolean("forceRefresh", false));
            FirebaseAppCheck.getInstance(app).getAppCheckToken(force)
                .addOnSuccessListener(t -> {
                    JSObject r = new JSObject();
                    r.put("token", t.getToken());
                    r.put("expireTimeMillis", t.getExpireTimeMillis());
                    call.resolve(r);
                })
                .addOnFailureListener(e -> call.reject(e.getMessage() == null ? "App Check jetonu alınamadı" : e.getMessage()));
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "App Check hatası" : e.getMessage());
        }
    }
}

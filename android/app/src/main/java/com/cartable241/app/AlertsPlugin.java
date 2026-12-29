package com.cartable241.app;

import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Relie l'application web (src/alerts.js) au relevé des notifications en arrière-plan. */
@CapacitorPlugin(name = "Alerts")
public class AlertsPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        String url = call.getString("url");
        String token = call.getString("token");
        if (url == null || url.isEmpty() || token == null) {
            call.reject("Adresse ou jeton manquant.");
            return;
        }
        Alerts.start(getContext(), url, token);
        new Thread(() -> Alerts.check(getContext())).start();
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Alerts.stop(getContext());
        call.resolve();
    }

    @PluginMethod
    public void settings(PluginCall call) {
        Intent intent = new Intent(android.os.Build.VERSION.SDK_INT >= 26 ? Settings.ACTION_APP_NOTIFICATION_SETTINGS : Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        if (android.os.Build.VERSION.SDK_INT < 26) intent.setData(android.net.Uri.fromParts("package", getContext().getPackageName(), null));
        getActivity().startActivity(intent);
        call.resolve();
    }
}

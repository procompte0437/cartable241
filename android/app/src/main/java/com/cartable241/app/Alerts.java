package com.cartable241.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;

/** Relève les nouveautés sur le serveur et les affiche en notification, même application fermée. */
final class Alerts {

    private static final int JOB = 241;
    private static final long EVERY = 15 * 60 * 1000L; // le minimum accepté par Android
    private static final String ABSENCES = "absences";
    private static final String SCHOOL = "ecole";

    private Alerts() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("alertes", Context.MODE_PRIVATE);
    }

    private static JobScheduler jobs(Context c) {
        return (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
    }

    static synchronized void start(Context c, String url, String token) {
        prefs(c).edit().putString("url", url).putString("token", token).commit();
        if (jobs(c).getPendingJob(JOB) == null) {
            jobs(c).schedule(new JobInfo.Builder(JOB, new ComponentName(c, AlertsJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(EVERY).setPersisted(true).build());
        }
    }

    static synchronized void stop(Context c) {
        jobs(c).cancel(JOB);
        prefs(c).edit().clear().commit();
    }

    /** Un seul relevé à la fois : la même alerte n'est jamais affichée deux fois. */
    static synchronized void check(Context c) {
        SharedPreferences p = prefs(c);
        String url = p.getString("url", null);
        String token = p.getString("token", null);
        if (url == null || token == null) return;
        long after = p.getLong("after", -1);
        // Notifications coupées : on garde les alertes pour le moment où la personne les réactive.
        if (after >= 0 && !NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        HttpURLConnection http = null;
        try {
            http = (HttpURLConnection) new URL(url + "/api/app/alerts" + (after < 0 ? "" : "?after=" + after)).openConnection();
            http.setConnectTimeout(15000);
            http.setReadTimeout(15000);
            http.setRequestProperty("Accept", "application/json");
            http.setRequestProperty("Authorization", "Bearer " + token);
            if (http.getResponseCode() == 401) { // déconnecté depuis un autre appareil
                jobs(c).cancel(JOB);
                p.edit().remove("token").commit();
                return;
            }
            if (http.getResponseCode() != 200) return;
            JSONObject data = new JSONObject(read(http.getInputStream()));
            JSONArray list = data.getJSONArray("alerts");
            for (int i = 0; i < list.length(); i++) {
                JSONObject a = list.getJSONObject(i);
                show(c, a.getString("key"), a.getString("title"), a.getString("body"), SCHOOL.equals(a.optString("channel")) ? SCHOOL : ABSENCES);
            }
            p.edit().putLong("after", data.getLong("last")).commit();
        } catch (Exception e) {
            // Pas de réseau ou serveur indisponible : le curseur n'a pas bougé, on réessaiera.
        } finally {
            if (http != null) http.disconnect();
        }
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        return out.toString("UTF-8");
    }

    /** key désigne l'absence, la note ou le message : une correction remplace la notification précédente. */
    private static void show(Context c, String key, String title, String body, String channel) {
        NotificationManager manager = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(channel, SCHOOL.equals(channel) ? "Notes, messages et vie de l'école" : "Absences et retards", NotificationManager.IMPORTANCE_HIGH));
        }
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new NotificationCompat.Builder(c, channel)
            .setSmallIcon(R.drawable.ic_alerte).setColor(0xFF12305A)
            .setContentTitle(title).setContentText(body).setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
            .build();
        manager.notify(key, JOB, n);
    }
}

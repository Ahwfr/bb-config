package com.docketapp.android;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import java.util.concurrent.TimeUnit;

/** Settings and system alerts for the phone app. The page sends the team login here; a background job then asks the server for news. */
final class Alerts {
    static final String PREFS = "docket-alerts";
    static final String CHANNEL = "docket-team";
    static final String WORK = "docket-poll";

    private Alerts() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Team alerts", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("New fixes, ideas, results and chat messages");
        nm.createNotificationChannel(ch);
    }

    static void save(Context c, String server, String code, String uid, String token) {
        SharedPreferences p = prefs(c);
        boolean changed = !uid.equals(p.getString("uid", "")) || !code.equals(p.getString("code", ""));
        SharedPreferences.Editor e = p.edit().putString("server", server).putString("code", code).putString("uid", uid).putString("token", token).putBoolean("on", true);
        if (changed) e.remove("last");
        e.apply();
    }

    static void off(Context c) {
        prefs(c).edit().putBoolean("on", false).remove("last").apply();
        WorkManager.getInstance(c).cancelUniqueWork(WORK);
    }

    /** About every 15 minutes (the least Android allows) while the app is closed. */
    static void schedule(Context c) {
        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest w = new PeriodicWorkRequest.Builder(PollWorker.class, 15, TimeUnit.MINUTES).setConstraints(net).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, w);
    }

    static void markSeen(Context c, long n) {
        SharedPreferences p = prefs(c);
        if (n > p.getLong("last", -1)) p.edit().putLong("last", n).apply();
    }

    static void show(Context c, String title, String body, String tag) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        ensureChannel(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, flags);
        android.app.Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new android.app.Notification.Builder(c, CHANNEL) : new android.app.Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle(title).setContentText(body).setAutoCancel(true).setContentIntent(pi);
        b.setStyle(new android.app.Notification.BigTextStyle().bigText(body));
        nm.notify(tag, 1, b.build());
    }
}

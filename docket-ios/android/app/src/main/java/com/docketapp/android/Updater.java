package com.docketapp.android;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Downloads a newer Docket.apk from this app's GitHub releases and hands it to Android's installer.
 * Android shows its own confirm screen, and only accepts the file if it is signed with the same key as this app.
 */
final class Updater {
    /** Where the page may take an update from. Nothing else is ever downloaded. */
    static final String PREFIX = "https://github.com/Ahwfr/bb-config/releases/download/docket-android-build-";

    interface Listener { void onState(String json); }

    static volatile Listener listener;
    private static volatile boolean busy;

    static void send(String json) {
        Listener l = listener;
        if (l != null) l.onState(json);
    }

    static void start(final Context ctx, final String url, final long size, final String sha256) {
        if (url == null || !url.startsWith(PREFIX) || !url.endsWith("/Docket.apk")) { send("{\"state\":\"error\",\"msg\":\"That update address is not allowed.\"}"); return; }
        if (busy) return;
        busy = true;
        new Thread(new Runnable() {
            @Override public void run() {
                PackageInstaller.Session session = null;
                PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
                int id = -1;
                try {
                    PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                    if (size > 0) params.setSize(size);
                    id = installer.createSession(params);
                    session = installer.openSession(id);
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("User-Agent", "Docket-Android");
                    if (c.getResponseCode() != 200) throw new Exception("The download failed (" + c.getResponseCode() + ").");
                    long total = c.getContentLengthLong() > 0 ? c.getContentLengthLong() : size;
                    MessageDigest md = MessageDigest.getInstance("SHA-256");
                    InputStream in = c.getInputStream();
                    OutputStream out = session.openWrite("Docket.apk", 0, total > 0 ? total : -1);
                    byte[] buf = new byte[65536];
                    long done = 0;
                    int last = -1;
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        md.update(buf, 0, n);
                        done += n;
                        int pct = total > 0 ? (int) (100L * done / total) : 0;
                        if (pct != last) { last = pct; send("{\"state\":\"downloading\",\"pct\":" + pct + "}"); }
                    }
                    session.fsync(out);
                    out.close();
                    in.close();
                    c.disconnect();
                    if (sha256 != null && sha256.length() == 64) {
                        StringBuilder hex = new StringBuilder();
                        for (byte b : md.digest()) hex.append(String.format("%02x", b));
                        if (!hex.toString().equalsIgnoreCase(sha256)) throw new Exception("The downloaded file did not match. Try again.");
                    }
                    send("{\"state\":\"installing\"}");
                    Intent cb = new Intent(ctx, UpdateReceiver.class);
                    cb.setAction("com.docketapp.android.UPDATE_DONE");
                    int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    PendingIntent pi = PendingIntent.getBroadcast(ctx, id, cb, flags);
                    session.commit(pi.getIntentSender());
                    session.close();
                    session = null;
                } catch (Exception e) {
                    try { if (session != null) session.abandon(); } catch (Exception ignore) { }
                    String m = e.getMessage();
                    send("{\"state\":\"error\",\"msg\":" + org.json.JSONObject.quote(m == null || m.length() == 0 ? "The update could not be downloaded." : m) + "}");
                } finally {
                    busy = false;
                }
            }
        }, "docket-update").start();
    }
}

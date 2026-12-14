package com.docketapp.android;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Asks the team server for new alerts and shows them. Runs about every 15 minutes while the app is closed. */
public class PollWorker extends Worker {
    public PollWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        SharedPreferences p = Alerts.prefs(c);
        if (!p.getBoolean("on", false)) return Result.success();
        String server = p.getString("server", ""), code = p.getString("code", ""), uid = p.getString("uid", ""), token = p.getString("token", "");
        if (server.isEmpty() || code.isEmpty() || uid.isEmpty() || token.isEmpty()) return Result.success();
        try {
            boolean first = !p.contains("last");
            JSONObject body = new JSONObject().put("code", code).put("uid", uid).put("token", token);
            body.put("since", first ? JSONObject.NULL : (Object) Long.valueOf(p.getLong("last", 0)));
            JSONObject r = post(server + "/api/notes", body);
            if (r == null) return Result.retry();
            if (r.optBoolean("unauthorized")) { Alerts.off(c); return Result.success(); }
            long last = r.optLong("last", 0);
            if (!first) {
                JSONArray ev = r.optJSONArray("events");
                for (int i = 0; ev != null && i < ev.length(); i++) {
                    JSONObject e = ev.getJSONObject(i);
                    Alerts.show(c, e.optString("title", "Docket"), e.optString("body", ""), "docket-" + e.optLong("n"));
                }
            }
            Alerts.markSeen(c, last);
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    private static JSONObject post(String url, JSONObject body) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setConnectTimeout(15000); h.setReadTimeout(20000);
            h.setRequestMethod("POST"); h.setDoOutput(true);
            h.setRequestProperty("content-type", "application/json");
            OutputStream o = h.getOutputStream(); o.write(body.toString().getBytes("UTF-8")); o.close();
            int code = h.getResponseCode();
            if (code == 401) return new JSONObject().put("unauthorized", true);
            if (code != 200) return null;
            InputStream in = h.getInputStream(); ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[4096]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            return new JSONObject(bo.toString("UTF-8"));
        } finally { h.disconnect(); }
    }
}

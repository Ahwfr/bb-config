package com.docketapp.android;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** Gets the installer's answers: asks the person to confirm, or says why Android refused. */
public class UpdateReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { ctx.startActivity(confirm); } catch (Exception e) { Updater.send("{\"state\":\"error\",\"msg\":\"Android could not open the install screen.\"}"); }
            }
            return;
        }
        if (status == PackageInstaller.STATUS_SUCCESS) return; // Android replaces the app and closes it
        String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
        String text;
        if (status == PackageInstaller.STATUS_FAILURE_ABORTED) text = "The update was cancelled.";
        else if (msg != null && (msg.contains("INCOMPATIBLE") || msg.contains("signature"))) text = "Android refused the update because this copy was signed with a different key. Uninstall Docket once and install the new file; updates work after that.";
        else text = "Android could not install the update" + (msg == null || msg.length() == 0 ? "." : ": " + msg);
        Updater.send("{\"state\":\"error\",\"msg\":" + org.json.JSONObject.quote(text) + "}");
    }
}

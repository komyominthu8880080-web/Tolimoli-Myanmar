package io.tolimoli.m810staging;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
    private TextView state;
    private TextView detail;
    private int serial;
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        ScrollView page = new ScrollView(this);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        int padding = Math.round(20 * getResources().getDisplayMetrics().density);
        layout.setPadding(padding, padding, padding, padding);
        page.addView(layout);
        TextView title = new TextView(this);
        title.setText("TOLIMOLI M810 • TEST ONLY");
        title.setTextSize(22);
        title.setTextColor(Color.BLACK);
        layout.addView(title);
        TextView phase = new TextView(this);
        phase.setText("Test အော်ဒါ ဖတ်ရန်သာ • Print မလုပ်ပါ");
        phase.setTextSize(15);
        layout.addView(phase);
        state = new TextView(this);
        state.setTextSize(18);
        state.setPadding(0, padding, 0, padding);
        layout.addView(state);
        detail = new TextView(this);
        detail.setGravity(Gravity.START);
        detail.setTextSize(17);
        detail.setTextColor(Color.BLACK);
        layout.addView(detail);
        setContentView(page);
        receive(getIntent());
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        receive(intent);
    }
    private void receive(Intent intent) {
        final int sequence = ++serial;
        detail.setText("");
        final String ticket = intent != null && Intent.ACTION_VIEW.equals(intent.getAction())
                ? Handoff.ticket(intent.getDataString()) : null;
        // The one-time token is not retained across recreation and never shown or logged.
        setIntent(new Intent(Intent.ACTION_MAIN));
        if (ticket == null) {
            state.setText("Test Dashboard မှ «Test APK ဖွင့်မည်» ကို နှိပ်ပါ။");
            return;
        }
        state.setText("Test အော်ဒါ ဖတ်နေပါတယ်…");
        new Thread(new Runnable(){ @Override public void run(){
            try {
                final JSONObject json = fetchOrder(ticket);
                runOnUiThread(new Runnable(){ @Override public void run(){
                    if (isFinishing() || sequence != serial) return;
                    state.setText("Test အော်ဒါ အတည်ပြုပြီး");
                    try {
                        detail.setText("ID: " + json.getString("id") +
                                "\nလက်ခံသူ: " + json.getString("customer") +
                                "\nဖုန်း: " + json.getString("phone") +
                                "\nလိပ်စာ: " + json.getString("address") +
                                "\n\nDO NOT COLLECT");
                    } catch (Exception e) {
                        state.setText("Test အော်ဒါ ဖတ်မရပါ။");
                        detail.setText("");
                    }
                }});
            } catch (Exception e) {
                runOnUiThread(new Runnable(){ @Override public void run(){
                    if (isFinishing() || sequence != serial) return;
                    state.setText("လင့်ခ်သက်တမ်းကုန်နိုင်ပါတယ်။ Test Dashboard ကနေ လင့်ခ်အသစ်ယူပါ။");
                    detail.setText("");
                }});
            }
        }}, "m810-qa-read").start();
    }
    private static JSONObject fetchOrder(String ticket) throws Exception {
        HttpsURLConnection c = (HttpsURLConnection) new URL(Handoff.ENDPOINT).openConnection();
        try {
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");
            c.setConnectTimeout(7000);
            c.setReadTimeout(8000);
            c.setUseCaches(false);
            c.setRequestProperty("Authorization", "Bearer " + ticket);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("Content-Type", "application/json");
            c.setDoOutput(true);
            c.setFixedLengthStreamingMode(2);
            try (java.io.OutputStream out = c.getOutputStream()) {
                out.write("{}".getBytes(StandardCharsets.UTF_8));
            }
            if (c.getResponseCode() != 200 || c.getContentType() == null ||
                    !c.getContentType().startsWith("application/json")) throw new IllegalStateException();
            ByteArrayOutputStream blob = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] buf = new byte[1024];
                int n;
                while ((n = in.read(buf)) >= 0) {
                    if (blob.size() + n > 4096) throw new IllegalStateException();
                    blob.write(buf, 0, n);
                }
            }
            JSONObject data = new JSONObject(new String(blob.toByteArray(), StandardCharsets.UTF_8));
            if (!data.getBoolean("testOnly") || !data.getBoolean("ok") ||
                    !"DO NOT COLLECT".equals(data.getString("collection"))) throw new IllegalStateException();
            JSONObject order = data.getJSONObject("order");
            if (!Handoff.FIXTURE_ID.equals(order.getString("id")) || !"COD Settled".equals(order.getString("status")) ||
                    !"COD".equals(order.getString("payment")) || order.getInt("total") != 15000) throw new IllegalStateException();
            return order;
        } finally { c.disconnect(); }
    }
}

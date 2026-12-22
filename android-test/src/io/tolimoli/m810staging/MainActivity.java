package io.tolimoli.m810staging;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.SystemClock;
import android.widget.Button;
import android.widget.ImageView;
import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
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
    private Button print;
    private ImageView label;
    private Bitmap verified;
    private String verifiedCollection;
    private long verifiedAt;
    private boolean printing, used;
    private static final int REQUEST_CONNECT=121;
    private static final UUID SPP=UUID.fromString("00001101-0000-1000-8000-00805f9b34fb");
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
        phase.setText("TEST ONLY • စမ်းသပ်အော်ဒါအတွက် တစ်ရွက်သာ");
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
        label=new ImageView(this);
        label.setAdjustViewBounds(true);
        label.setContentDescription("TEST ONLY Waybill");
        layout.addView(label);
        print=new Button(this);
        print.setText("M810 ရွေးပြီး Test ထုတ်မည်");
        print.setEnabled(false);
        print.setOnClickListener(new android.view.View.OnClickListener(){
            @Override public void onClick(android.view.View v){ startPrinterChoice(); }
        });
        layout.addView(print);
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
        label.setImageDrawable(null);
        verified=null; verifiedCollection=null; used=false; verifiedAt=0;
        print.setEnabled(false);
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
                final String collection=Handoff.collection(json.getString("id"),json.getString("status"),json.getString("payment"),json.getInt("total"));
                final Bitmap image=TestLabel.make(json);
                runOnUiThread(new Runnable(){ @Override public void run(){
                    if (isFinishing() || sequence != serial) return;
                    state.setText("Test အော်ဒါ အတည်ပြုပြီး");
                    try {
                        detail.setText("ID: " + json.getString("id") +
                                "\nလက်ခံသူ: " + json.getString("customer") +
                                "\nဖုန်း: " + json.getString("phone") +
                                "\nလိပ်စာ: " + json.getString("address") +
                                "\n\n"+collection);
                        label.setImageBitmap(image);
                        verified=image; verifiedCollection=collection;verifiedAt=SystemClock.elapsedRealtime();
                        print.setEnabled(!printing);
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
    private boolean ready(){
        return verified!=null && verifiedCollection!=null && !used && !printing && SystemClock.elapsedRealtime()-verifiedAt<180000;
    }
    private void startPrinterChoice(){
        if(!ready()){state.setText("Test Dashboard ကနေ လင့်ခ်အသစ် ပြန်ယူပါ။");return;}
        if(Build.VERSION.SDK_INT>=31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT},REQUEST_CONNECT);
            return;
        }
        choosePrinter();
    }
    @Override public void onRequestPermissionsResult(int req,String[] names,int[] result){
        super.onRequestPermissionsResult(req,names,result);
        if(req!=REQUEST_CONNECT)return;
        if(result.length==1&&result[0]==PackageManager.PERMISSION_GRANTED&&ready())choosePrinter();
        else state.setText("M810 သုံးဖို့ Nearby devices ခွင့်ပြုချက် လိုပါတယ်။");
    }
    private void choosePrinter(){
        if(!ready())return;
        try{
            BluetoothManager manager=(BluetoothManager)getSystemService(BLUETOOTH_SERVICE);
            BluetoothAdapter a=manager==null?null:manager.getAdapter();
            if(a==null||!a.isEnabled()){state.setText("Bluetooth ဖွင့်ပြီး M810 ကို တွဲပေးပါ။");return;}
            final ArrayList<BluetoothDevice> devices=new ArrayList<>();
            final ArrayList<String> names=new ArrayList<>();
            for(BluetoothDevice d:a.getBondedDevices()){
                String name=d.getName();
                if(name==null)continue;
                String lower=name.toLowerCase(Locale.ROOT);
                if(!(lower.contains("m810")||lower.startsWith("b11")||lower.contains("yaen")))continue;
                devices.add(d);names.add(name);
            }
            if(devices.isEmpty()){state.setText("တွဲထားတဲ့ M810 / B11 မတွေ့ပါ။ Android Bluetooth Settings မှာ အရင် တွဲပေးပါ။");return;}
            final int sequence=serial;
            new AlertDialog.Builder(this).setTitle("Test ထုတ်မည့် M810 ကို ရွေးပါ")
                .setItems(names.toArray(new String[0]),new android.content.DialogInterface.OnClickListener(){
                    @Override public void onClick(android.content.DialogInterface dialog,int i){
                        final BluetoothDevice device=devices.get(i);
                        if(sequence!=serial||!ready())return;
                        new AlertDialog.Builder(MainActivity.this).setTitle("Test တစ်ရွက် ထုတ်မလား?")
                            .setMessage(names.get(i)+" • TEST ONLY • "+verifiedCollection+"\nOpenLabel နဲ့ Printer ချိတ်ထားရင် အရင် Disconnect လုပ်ပါ။")
                            .setNegativeButton("မထုတ်ပါ",null)
                            .setPositiveButton("တစ်ရွက်ထုတ်မည်",new android.content.DialogInterface.OnClickListener(){
                                @Override public void onClick(android.content.DialogInterface d,int which){
                                    if(sequence==serial&&ready())sendOne(device,verified,sequence);
                                }
                            }).show();
                    }
                }).setNegativeButton("ပိတ်မည်",null).show();
        }catch(SecurityException e){state.setText("Nearby devices ခွင့်ပြုချက်ကို စစ်ပါ။");}
    }
    private void sendOne(final BluetoothDevice device,final Bitmap bitmap,final int sequence){
        printing=true;used=true;print.setEnabled(false);
        state.setText("M810 ကို Test တစ်ရွက် ပို့နေပါတယ်…");
        new Thread(new Runnable(){ @Override public void run(){
            BluetoothSocket s=null;
            ScheduledExecutorService scheduler=Executors.newSingleThreadScheduledExecutor();
            ScheduledFuture<?> deadline=null;
            final AtomicBoolean timedOut=new AtomicBoolean(false);
            int step=0;
            String report;
            try{
                int width=bitmap.getWidth(),height=bitmap.getHeight();
                int[] pixels=new int[width*height];
                bitmap.getPixels(pixels,0,width,0,0,width,height);
                // Frame and validate completely before touching Bluetooth. The known Admin job
                // performs a single write of bounded 96-row raster bands.
                final byte[] job=EscRaster.encode(pixels,width,height);
                step=1;
                s=device.createRfcommSocketToServiceRecord(SPP);
                final BluetoothSocket current=s;
                deadline=scheduler.schedule(new Runnable(){@Override public void run(){timedOut.set(true);close(current);}},15,TimeUnit.SECONDS);
                s.connect();
                step=2;
                java.io.OutputStream out=s.getOutputStream();
                out.write(job);out.flush();
                if(timedOut.get())throw new java.io.IOException("deadline");
                report="M810 ကို ပို့ပြီးပါပြီ။ စာရွက်ထွက်တာ စစ်ပေးပါ။";
            }catch(SecurityException e){
                report="BT-03: Nearby devices မရပါ။ Android ခွင့်ပြုချက်ကို စစ်ပါ။";
            }catch(Exception e){
                if(step==0)report="BT-00: Waybill ပုံ မပြင်နိုင်ပါ။ Printer ဆီ မပို့သေးပါ။";
                else if(step==1)report="BT-01: M810 မချိတ်နိုင်ပါ"+(timedOut.get()?" (ချိတ်ချိန်ကုန်)":"")+
                    "။ OpenLabel ချိတ်ထားရင် Disconnect လုပ်ပါ။ ပုံ မပို့ရသေးပါ။";
                else report="BT-02: M810 ချိတ်ပြီး ပို့နေတုန်း ရပ်သွားပါတယ်။ စာရွက်ထွက်ပြီးသား ရှိမရှိ အရင်စစ်ပါ။";
            }finally{
                if(deadline!=null)deadline.cancel(false);
                scheduler.shutdownNow();close(s);
            }
            final String message=report;
            runOnUiThread(new Runnable(){ @Override public void run(){
                printing=false;
                if(isFinishing()||sequence!=serial){if(!isFinishing())print.setEnabled(ready());return;}
                state.setText(message);
            }});
        }},"m810-single-test-print").start();
    }
    private static void close(BluetoothSocket s){
        if(s!=null)try{s.close();}catch(java.io.IOException ignored){}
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
            if (!data.getBoolean("testOnly") || !data.getBoolean("ok")) throw new IllegalStateException();
            JSONObject order = data.getJSONObject("order");
            String collection=Handoff.collection(order.getString("id"),order.getString("status"),order.getString("payment"),order.getInt("total"));
            if (collection==null || !collection.equals(data.getString("collection"))) throw new IllegalStateException();
            return order;
        } finally { c.disconnect(); }
    }
}

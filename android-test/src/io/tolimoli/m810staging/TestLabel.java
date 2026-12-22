package io.tolimoli.m810staging;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import org.json.JSONObject;

// Draw only the fixed Test payload that was verified by the handoff.
final class TestLabel {
    static final int WIDTH=576;
    static Bitmap make(JSONObject order) throws Exception {
        String collection=Handoff.collection(order.getString("id"),order.getString("status"),order.getString("payment"),order.getInt("total"));
        if (collection==null) throw new IllegalArgumentException();
        int left=14,right=562,top=45,x=30,value=151,xEnd=546;
        int[] min={67,65,134,75,60,159,58};
        int[] size={27,26,25,26,20,20,19};
        String[] keys={"Name:","Contact:","Address:","Total:","Product:","Remark:","ID:"};
        String[] vals={order.getString("customer"),order.getString("phone"),order.getString("address"),
                collection,"Discreet Parcel","–",order.getString("id")};
        StaticLayout[] layouts=new StaticLayout[7];
        int[] heights=new int[7];
        int end=top+62+49;
        for(int i=0;i<vals.length;i++){
            int room=xEnd-value-(i==3?25:0);
            layouts[i]=lines(vals[i],room,size[i],i==0||i==2||i==3);
            heights[i]=Math.max(min[i],layouts[i].getHeight()+25);
            end+=heights[i];
        }
        if(end+22>1500)throw new IllegalArgumentException("Label too long");
        Bitmap b=Bitmap.createBitmap(WIDTH,end+22,Bitmap.Config.ARGB_8888);
        Canvas c=new Canvas(b);c.drawColor(Color.WHITE);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.SUBPIXEL_TEXT_FLAG);
        p.setColor(Color.BLACK);p.setStrokeWidth(3);p.setStyle(Paint.Style.STROKE);
        c.drawRect(left,top,right,end,p);
        p.setStyle(Paint.Style.FILL);p.setStrokeWidth(2);
        draw(c,p,"TEST ONLY | DO NOT SHIP",left,28,19,true);
        draw(c,p,"TOLIMOLI MYANMAR",x,top+37,27,true);
        c.drawRect(382,top+15,xEnd,top+47,p);p.setColor(Color.WHITE);
        draw(c,p,"100% DISCREET",405,top+35,15,true);p.setColor(Color.BLACK);
        int y=top+62;c.drawLine(left,y,right,y,p);
        for(int i=0;i<keys.length;i++){
            if(i==3){
                p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(3);
                c.drawRect(value,y+8,xEnd,y+heights[i]-9,p);
                p.setStyle(Paint.Style.FILL);p.setStrokeWidth(2);
            }
            draw(c,p,keys[i],x,y+32,19,false);
            c.save();c.translate(value+(i==3?13:0),y+11);layouts[i].draw(c);c.restore();
            y+=heights[i];if(i<keys.length-1)c.drawLine(left,y,right,y,p);
        }
        StaticLayout footer=lines("ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါတယ်",xEnd-x,19,false);
        c.save();c.translate(x,y+6);footer.draw(c);c.restore();
        return b;
    }
    private static StaticLayout lines(String v,int width,int px,boolean bold){
        TextPaint p=new TextPaint(Paint.ANTI_ALIAS_FLAG|Paint.SUBPIXEL_TEXT_FLAG);
        p.setColor(Color.BLACK);p.setTextSize(px);p.setTypeface(bold?Typeface.DEFAULT_BOLD:Typeface.DEFAULT);
        return StaticLayout.Builder.obtain(v,0,v.length(),p,width).setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setIncludePad(true).setLineSpacing(2,1).build();
    }
    private static void draw(Canvas c,Paint p,String text,int x,int y,int size,boolean bold){
        p.setTextSize(size);p.setTypeface(bold?Typeface.DEFAULT_BOLD:Typeface.DEFAULT);c.drawText(text,x,y,p);
    }
    private TestLabel(){}
}

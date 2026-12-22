package io.tolimoli.m810staging;

import java.io.ByteArrayOutputStream;

// Match the installed Admin build's basic raster profile: 96-row bands,
// 8 leading blank dots and 64 trailing dots. No cutter or persistent settings.
final class EscRaster {
    static byte[] encode(int[] pixels,int width,int height){
        if (width!=576||height<200||height>1500||pixels==null||pixels.length!=width*height)
            throw new IllegalArgumentException("Unexpected test raster");
        final int stride=width/8;
        int first=height,last=-1;
        byte[] mono=new byte[stride*height];
        for(int y=0;y<height;y++)for(int x=0;x<width;x++){
            int p=pixels[y*width+x];
            int l=299*((p>>>16)&255)+587*((p>>>8)&255)+114*(p&255);
            if((p>>>24)>127&&l<175000){
                mono[y*stride+(x>>>3)]|=(byte)(0x80>>>(x&7));
                first=Math.min(first,y);last=y;
            }
        }
        if(last<0)throw new IllegalArgumentException("Blank label");
        int rows=8+last-first+1+64;
        ByteArrayOutputStream out=new ByteArrayOutputStream(2+rows*stride+((rows+95)/96)*8);
        out.write(0x1b);out.write(0x40);
        byte[] blank=new byte[stride];
        for(int top=0;top<rows;top+=96){
            int h=Math.min(96,rows-top);
            out.write(0x1d);out.write(0x76);out.write(0x30);out.write(0);
            out.write(stride&255);out.write(stride>>>8);out.write(h&255);out.write(h>>>8);
            for(int y=top;y<top+h;y++){
                int src=first+y-8;
                if(y<8||src>last)out.write(blank,0,stride);
                else out.write(mono,src*stride,stride);
            }
        }
        return out.toByteArray();
    }
    private EscRaster(){}
}

package io.tolimoli.m810staging;
import java.util.Arrays;
public final class RasterSmoke{
 private static void check(boolean a){if(!a)throw new AssertionError();}
 public static void main(String[] args){
  int w=576,h=811;int[] pixels=new int[w*h];Arrays.fill(pixels,0xffffffff);
  for(int y=10;y<790;y++){pixels[y*w+14]=0xff000000;pixels[y*w+561]=0xff000000;}
  byte[] data=EscRaster.encode(pixels,w,h);
  check(data[0]==0x1b&&data[1]==0x40);
  int i=2,rows=0,chunks=0;
  while(i<data.length){
   check(data[i]==0x1d&&data[i+1]==0x76&&data[i+2]==0x30&&data[i+3]==0);
   check((data[i+4]&255)==72&&(data[i+5]&255)==0);
   int n=(data[i+6]&255)+256*(data[i+7]&255);check(n>0&&n<=96);i+=8;chunks++;
   for(int line=0;line<n;line++)for(int x=0;x<72;x++){
    boolean visible=rows+line>=8&&rows+line<788;
    int want=visible?(x==14/8?2:x==561/8?64:0):0;
    check((data[i++]&255)==want);
   }
   rows+=n;
  }
  check(rows==852&&chunks==9&&i==data.length);
  boolean rejected=false;try{EscRaster.encode(new int[w*h],w,h);}catch(IllegalArgumentException e){rejected=true;}
  check(rejected);
  System.out.println("PASS: 96-row bands, exact left/right margins, blank input rejected, one bounded frame.");
 }
}

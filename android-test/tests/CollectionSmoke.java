package io.tolimoli.m810staging;
public final class CollectionSmoke {
 public static void main(String[] args){
  String open="ORD-20261222-QACLOUD02",settled=Handoff.FIXTURE_ID,packed="ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး";
  if(!"COD: 15,000 MMK".equals(Handoff.collection(open,packed,"COD",15000)))throw new AssertionError();
  if(!"DO NOT COLLECT".equals(Handoff.collection(settled,"COD Settled","COD",15000)))throw new AssertionError();
  String[][] bad={{open,"COD Settled","COD"},{settled,packed,"COD"},{open,packed,"Wallet"},{"ORD-REAL",packed,"COD"}};
  for(String[] b:bad)if(Handoff.collection(b[0],b[1],b[2],15000)!=null)throw new AssertionError();
  if(Handoff.collection(open,packed,"COD",15001)!=null)throw new AssertionError();
  System.out.println("7/7 collection scenarios PASS");
 }
}

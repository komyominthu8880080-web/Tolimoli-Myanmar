package io.tolimoli.m810staging;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Check the entire inbound URI; it is never used as a network URL.
final class Handoff {
    static final String ENDPOINT = "https://qa-admin-owner.tolimoli-myanmar.pages.dev/qa-native-waybill";
    static final String FIXTURE_ID = "ORD-20261222-QACLOUD01";
    private static final Pattern LINK = Pattern.compile("\\Atolimoli-m810-qa://handoff/open/([a-f0-9]{48})\\z");
    static String ticket(String uri) {
        if (uri == null || uri.length() > 110) return null;
        Matcher match = LINK.matcher(uri);
        return match.matches() ? match.group(1) : null;
    }
    // Do not accept arbitrary orders or amounts, and never derive payment from the link.
    static String collection(String id,String status,String payment,int total) {
        if (!"COD".equals(payment)||total!=15000) return null;
        if (FIXTURE_ID.equals(id)&&"COD Settled".equals(status)) return "DO NOT COLLECT";
        if ("ORD-20261222-QACLOUD02".equals(id)&&"ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး".equals(status))
            return "COD: 15,000 MMK";
        return null;
    }
    private Handoff() {}
}

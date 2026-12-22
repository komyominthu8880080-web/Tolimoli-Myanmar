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
    private Handoff() {}
}

import {liveProviderPreflight} from '../../lib/tolimoli-preflight/live-provider-preflight.mjs';
export const onRequest=context=>liveProviderPreflight(context);

import {generalVariantTestHttp} from '../../../server/general-variant-test-http.mjs';
export const onRequest=context=>generalVariantTestHttp(context);

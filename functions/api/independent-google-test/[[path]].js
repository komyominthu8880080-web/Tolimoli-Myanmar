import {independentGoogleTestHttp} from '../../../server/independent-google-test-http.mjs';
export const onRequest=context=>independentGoogleTestHttp(context);

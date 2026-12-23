import {rehearsalHttp} from '../../../server/rehearsal-http.mjs';
export const onRequest = context => rehearsalHttp(context);

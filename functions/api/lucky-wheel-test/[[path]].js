import {luckyWheelTestHttp} from '../../../server/lucky-wheel-test-http.mjs';
export const onRequest = context => luckyWheelTestHttp(context);
